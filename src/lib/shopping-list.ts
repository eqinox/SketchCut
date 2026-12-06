import { generateCabinet, getCabinetType, scaleCabinetResult, type CabinetInstance } from '@/lib/cabinets'
import { isCombinationType } from '@/lib/cabinets/compose'
import { groupBuyoutDoors, panelEdgeMeters } from '@/lib/cabinets/estimate'
import { EDGE_PRICE_MM05_EUR, EDGE_PRICE_MM2_EUR, referenceSheet } from '@/lib/cabinets/materials'
import { formatEur } from '@/lib/cabinets/estimate'
import { FASTENERS } from '@/lib/cabinets/hardware'
import type { GeneratedPanel, HardwareItem } from '@/lib/cabinets/types'
import { finishById, sheetForFinish, type BoardFinish } from '@/lib/board-finishes'
import { finishLabel } from '@/lib/kronospan-color'
import type { AssemblyTimeSettings } from '@/lib/assembly-time'
import type { HardwareSettings } from '@/lib/settings'
import type { PackingResult, Sheet } from '@/types'
import { formatMm } from '@/lib/utils'

export interface ShoppingRow {
  name: string
  qty: string
  note?: string
  /** What it costs to buy: whole sheets, edge with the spare. Null when the price is not known. */
  priceEur?: number | null
}

export interface ShoppingSection {
  title: string
  rows: ShoppingRow[]
}

export interface ShoppingList {
  cabinets: string[]
  sections: ShoppingSection[]
  /** Sum of the known prices. */
  totalEur: number
  /** Some rows have no price, so the sum is short of them. */
  missingPrices: boolean
}

/** Extra edge for trimming the ends: every piece needs a little more than its length. */
const EDGE_RESERVE = 0.1

function meters(value: number): string {
  return `${value.toFixed(1).replace('.', ',')} м`
}

function finishName(id: string | undefined, finishes: BoardFinish[]): string {
  if (!id) return 'ПДЧ'
  const finish = finishById(finishes, id)
  return finish ? finishLabel(finish) : id
}

function isScrew(item: HardwareItem): boolean {
  return Boolean(item.id && item.id in FASTENERS) || /^Винт/u.test(item.name)
}

/** Hinges, slides and handles first, the small things after, the screws at the end. */
function hardwareRank(item: HardwareItem): number {
  const name = item.name.toLowerCase()
  if (name.includes('панта')) return 0
  if (name.includes('водач')) return 1
  if (name.includes('дръжка')) return 2
  if (name.includes('лост') || name.includes('конзол')) return 3
  if (name.includes('огледало') || name.includes('силикон')) return 4
  if (name.includes('крач')) return 5
  if (isScrew(item)) return 9
  return 6
}

/** The list is for the shop: the prices in the notes only get in the way. */
function withoutPrices(note: string | undefined): string | undefined {
  if (!note) return undefined
  const kept = note
    .split(/(?<=\.)\s+|\s+·\s+/u)
    .filter((part) => !part.includes('€'))
    .join(' · ')
    .replace(/\.$/u, '')
    .trim()
  return kept || undefined
}

function mergeHardware(items: HardwareItem[]): ShoppingRow[] {
  const order: string[] = []
  const merged = new Map<string, { item: HardwareItem; qty: number; notes: string[]; eur: number; priced: boolean }>()
  for (const item of items) {
    if (!(item.quantity > 0)) continue
    const key = item.id ? `${item.id}|${item.name}` : item.name
    const prev = merged.get(key)
    const note = withoutPrices(item.note)
    const eur = item.unitPriceEur != null ? item.unitPriceEur * item.quantity : 0
    if (prev) {
      prev.qty += item.quantity
      prev.eur += eur
      prev.priced = prev.priced || item.unitPriceEur != null
      if (note && !prev.notes.includes(note)) prev.notes.push(note)
    } else {
      order.push(key)
      merged.set(key, { item, qty: item.quantity, notes: note ? [note] : [], eur, priced: item.unitPriceEur != null })
    }
  }
  return order
    .map((key) => merged.get(key)!)
    .sort((a, b) => hardwareRank(a.item) - hardwareRank(b.item))
    .map(({ item, qty, notes, eur, priced }) => ({
      name: item.name,
      qty: `${qty} бр.`,
      priceEur: priced ? eur : null,
      // Screws come from every joint: the reasons would fill the page.
      note: isScrew(item) || notes.length > 3 ? undefined : notes.join('; '),
    }))
}

function sheetCount(
  result: PackingResult | null,
  matches: (sheet: PackingResult['sheets'][number]) => boolean,
): number | null {
  if (!result || result.sheets.length === 0) return null
  return result.sheets.filter(matches).length
}

function estimateSheets(areaM2: number, width: number, height: number): number {
  const sheetM2 = (width * height) / 1_000_000
  if (!(sheetM2 > 0) || !(areaM2 > 0)) return 0
  // The cut wastes some board; without a cutting plan count a little over the bare area.
  return Math.max(1, Math.ceil((areaM2 * 1.15) / sheetM2))
}

function areaM2(panels: GeneratedPanel[]): number {
  return panels.reduce((sum, panel) => sum + (panel.width * panel.height * panel.quantity) / 1_000_000, 0)
}

function cabinetLine(cabinet: CabinetInstance, index: number): string | null {
  if (isCombinationType(cabinet.typeId)) return null
  const p = cabinet.params
  const size = [p.width, p.height, p.depth].every((v) => typeof v === 'number')
    ? ` · ${formatMm(p.width as number)} × ${formatMm(p.height as number)} × ${formatMm(p.depth as number)} мм`
    : ''
  const type = getCabinetType(cabinet.typeId)?.name ?? ''
  const name = cabinet.name || type
  return `Ш${index + 1} · ${name}${size} · ${cabinet.quantity} бр.`
}

/**
 * Everything to buy for the project: boards by decor, фазер, edge by thickness and decor, the
 * fronts to order and all the hardware, added up over the cabinets. The sheet counts come from the
 * cutting plan when there is one; otherwise they are worked out from the area.
 */
export function buildShoppingList(input: {
  cabinets: CabinetInstance[]
  sheets: Sheet[]
  finishes: BoardFinish[]
  settings: { hardware: HardwareSettings; assemblyTime: AssemblyTimeSettings }
  chipboard: PackingResult | null
  hardboard: PackingResult | null
}): ShoppingList {
  const { cabinets, sheets, finishes } = input
  const panels: GeneratedPanel[] = []
  const hardware: HardwareItem[] = []
  for (const cabinet of cabinets) {
    try {
      const result = scaleCabinetResult(
        generateCabinet(cabinet.typeId, cabinet.params, input.settings, cabinets),
        cabinet.quantity,
      )
      panels.push(...result.panels)
      hardware.push(...result.hardware)
    } catch {
      // A cabinet that cannot be built has nothing to buy.
    }
  }

  const sections: ShoppingSection[] = []
  const cut = panels.filter((panel) => !panel.excludeFromCutting)

  // Boards.
  const chip = cut.filter((panel) => panel.material !== 'hardboard')
  const finishIds: (string | undefined)[] = []
  for (const panel of chip) if (!finishIds.includes(panel.finishId)) finishIds.push(panel.finishId)
  const boardRows: ShoppingRow[] = []
  for (const id of finishIds) {
    const own = chip.filter((panel) => panel.finishId === id)
    const sheet = id ? sheetForFinish(sheets, id, finishes) : referenceSheet(sheets, 'chipboard')
    const planned = sheetCount(input.chipboard, (packed) => (packed.finishId ?? undefined) === id)
    const count = planned != null && planned > 0 ? planned : estimateSheets(areaM2(own), sheet.width, sheet.height)
    boardRows.push({
      name: `ПДЧ ${finishName(id, finishes)}`,
      qty: `${count} бр.`,
      priceEur: sheet.priceEur > 0 ? count * sheet.priceEur : null,
      note: `плоча ${formatMm(sheet.width)} × ${formatMm(sheet.height)} мм${planned != null && planned > 0 ? ' · по разкроя' : ' · приблизително, пусни разкроя за точния брой'}`,
    })
  }
  const back = cut.filter((panel) => panel.material === 'hardboard')
  if (back.length > 0) {
    const sheet = referenceSheet(sheets, 'hardboard')
    const planned = sheetCount(input.hardboard, () => true)
    const count = planned != null && planned > 0 ? planned : estimateSheets(areaM2(back), sheet.width, sheet.height)
    boardRows.push({
      name: 'Фазер 3 мм',
      qty: `${count} бр.`,
      priceEur: sheet.priceEur > 0 ? count * sheet.priceEur : null,
      note: `плоча ${formatMm(sheet.width)} × ${formatMm(sheet.height)} мм${planned != null && planned > 0 ? ' · по разкроя' : ' · приблизително'}`,
    })
  }
  if (boardRows.length > 0) sections.push({ title: 'Плочи', rows: boardRows })

  // Edge, by thickness and by the decor of the pieces it goes on.
  const edge = new Map<string, { label: string; m: number; unitEur: number }>()
  const edgeUnit = {
    mm2: input.settings.hardware.edgeMm2Eur ?? EDGE_PRICE_MM2_EUR,
    mm05: input.settings.hardware.edgeMm05Eur ?? EDGE_PRICE_MM05_EUR,
  }
  for (const panel of panels.filter((p) => (!p.excludeFromCutting || p.billEdges) && p.material !== 'hardboard')) {
    const run = panelEdgeMeters(panel)
    const decor = finishName(panel.finishId, finishes)
    for (const [kind, value, unitEur] of [
      ['2 мм', run.mm2, edgeUnit.mm2],
      ['0,5 мм', run.mm05, edgeUnit.mm05],
    ] as const) {
      if (!(value > 0)) continue
      const key = `${kind}|${decor}`
      const prev = edge.get(key)
      if (prev) prev.m += value
      else edge.set(key, { label: `Кант ${kind} · ${decor}`, m: value, unitEur })
    }
  }
  const edgeRows = [...edge.values()]
    .sort((a, b) => a.label.localeCompare(b.label, 'bg'))
    .map((row) => ({
      name: row.label,
      qty: `${Math.ceil(row.m * (1 + EDGE_RESERVE))} м`,
      priceEur: row.unitEur > 0 ? Math.ceil(row.m * (1 + EDGE_RESERVE)) * row.unitEur : null,
      note: `по детайлите ${meters(row.m)} + 10% за краищата`,
    }))
  if (edgeRows.length > 0) sections.push({ title: 'Кант', rows: edgeRows })

  // Fronts made elsewhere.
  const bought = groupBuyoutDoors(panels)
  if (bought.length > 0) {
    sections.push({
      title: 'Врати и чела за поръчка',
      rows: bought.map((door) => ({
        name: door.name,
        qty: `${door.quantity} бр.`,
        note: `${formatMm(door.width)} × ${formatMm(door.height)} мм, готов размер`,
        priceEur: null,
      })),
    })
  }

  const hardwareRows = mergeHardware(hardware)
  if (hardwareRows.length > 0) sections.push({ title: 'Фурнитура', rows: hardwareRows })

  const rows = sections.flatMap((section) => section.rows)
  return {
    cabinets: cabinets.map(cabinetLine).filter((line): line is string => line != null),
    sections,
    totalEur: rows.reduce((sum, row) => sum + (row.priceEur ?? 0), 0),
    missingPrices: rows.some((row) => row.priceEur == null),
  }
}

function escapeHtml(text: string): string {
  return text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)
}

/** Opens the list on an A4 page, ready to print, with a box to tick for each thing. */
export function printShoppingList(list: ShoppingList, options: { withPrices: boolean } = { withPrices: false }): void {
  const priced = options.withPrices
  const price = (row: ShoppingRow) =>
    priced ? `<td class="price">${row.priceEur != null ? escapeHtml(formatEur(row.priceEur)) : '—'}</td>` : ''
  const win = window.open('', '_blank')
  if (!win) return
  const date = new Date().toLocaleDateString('bg-BG')
  const sections = list.sections
    .map(
      (section) => `
      <h2>${escapeHtml(section.title)}</h2>
      <table>
        <tbody>
          ${section.rows
            .map(
              (row) => `<tr>
                <td class="box">☐</td>
                <td class="name">${escapeHtml(row.name)}${row.note ? `<div class="note">${escapeHtml(row.note)}</div>` : ''}</td>
                <td class="qty">${escapeHtml(row.qty)}</td>
                ${price(row)}
              </tr>`,
            )
            .join('')}
        </tbody>
      </table>`,
    )
    .join('')
  const sectionSum = (section: ShoppingSection) => section.rows.reduce((sum, row) => sum + (row.priceEur ?? 0), 0)
  const total = priced
    ? `<div class="total">
        ${list.sections
          .filter((section) => sectionSum(section) > 0)
          .map((section) => `<div><span>${escapeHtml(section.title)}</span><span>${escapeHtml(formatEur(sectionSum(section)))}</span></div>`)
          .join('')}
        <div class="sum"><span>Общо</span><span>${escapeHtml(formatEur(list.totalEur))}</span></div>
        <p class="note">Цените са за това, което купуваш: цели плочи и кант с резерв. Затова са повече от „Обща цена“ при шкафовете, където се смята само изразходваното.${list.missingPrices ? ' Редовете с „—“ нямат цена и не влизат в сбора.' : ''}</p>
      </div>`
    : ''
  win.document.write(`<!DOCTYPE html>
<html lang="bg">
<head>
  <meta charset="UTF-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1"/>
  <title>SketchCut — Списък за пазаруване</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: system-ui, sans-serif; color: #111; background: #fff; padding: 12px; font-size: 13px; }
    h1 { font-size: 18px; }
    .date { color: #555; font-size: 12px; margin: 2px 0 8px; }
    .cabinets { font-size: 12px; color: #333; margin-bottom: 6px; }
    .cabinets div { padding: 1px 0; }
    h2 { font-size: 14px; margin: 12px 0 4px; border-bottom: 2px solid #111; padding-bottom: 2px; }
    table { width: 100%; border-collapse: collapse; }
    tr { break-inside: avoid; }
    td { border-bottom: 1px solid #ccc; padding: 4px 4px; vertical-align: top; }
    td.box { width: 22px; font-size: 16px; line-height: 1; }
    td.qty { width: 70px; text-align: right; font-weight: 700; white-space: nowrap; }
    td.price { width: 84px; text-align: right; white-space: nowrap; }
    .total { margin-top: 14px; border-top: 2px solid #111; padding-top: 6px; break-inside: avoid; }
    .total div { display: flex; justify-content: space-between; padding: 2px 4px; }
    .total .sum { font-size: 15px; font-weight: 700; border-top: 1px solid #ccc; margin-top: 4px; padding-top: 4px; }
    .total .note { margin-top: 6px; }
    .note { color: #555; font-size: 11px; margin-top: 1px; }
    @media print {
      @page { size: A4 portrait; margin: 12mm; }
      body { padding: 0; }
    }
  </style>
</head>
<body>
  <h1>Списък за пазаруване</h1>
  <div class="date">${escapeHtml(date)}</div>
  <div class="cabinets">${list.cabinets.map((line) => `<div>${escapeHtml(line)}</div>`).join('')}</div>
  ${sections}
  ${total}
</body>
</html>`)
  win.document.close()
  win.onload = () => {
    win.focus()
    win.print()
  }
}
