import type { PackingResult, Sheet } from '@/types'
import type { HardwareSettings } from '@/lib/settings'
import { DEFAULT_HARDWARE_SETTINGS, omitsCuttingEdgingLabor } from '@/lib/settings'
import {
  CUTTING_MINUTES_PER_SHEET,
  HARDBOARD_CUTTING_MINUTES_PER_SHEET,
  EDGING_MINUTES_PER_SHEET,
  EDGE_PRICE_MM2_EUR,
  EDGE_PRICE_MM05_EUR,
  edgeBandingCostEur,
  billedSheetCount,
  plannedSheetCount,
  sheetsToBuy,
  referenceSheet,
  sheetAreaM2,
  sheetFraction,
  usedBoardCostEur,
} from './materials'
import {
  chipboardFinishIds,
  chipboardFraction,
  finishById,
  panelsOfFinish,
  sheetForFinish,
} from '@/lib/board-finishes'
import {
  FASTENERS,
  HANDLE_NORMAL,
  HINGE_NORMAL,
  HINGE_SOFT_CLOSE,
  SCREW_4X16,
  SCREW_4X20,
  SCREW_35X16,
  SCREW_5X60,
  SHELF_PIN,
} from './hardware'
import type { AssemblyStep } from '@/lib/assembly-time'
import { assemblyMinutesFromSteps, describeAssemblyCalc, rescaleProjectScopedStep } from '@/lib/assembly-time'
import { edgeSideThickness, grainLengthFirst, type GeneratedPanel, type HardwareItem } from './types'
import {
  formatArea,
  formatEur,
  formatMinutes,
  hourlyRateEur,
  laborCostEur,
  billedLaborFromPanels,
  laborMinutes,
  panelsAreaM2,
  panelEdgeMeters,
  groupBuyoutDoors,
  EDGE_RESERVE,
  edgePurchases,
} from './estimate'
import { formatMm } from '../utils'

export interface PriceBreakdownLine {
  label: string
  hint?: string
  amountEur: number | null
}

export interface PriceBreakdownSection {
  id: string
  title: string
  intro?: string
  lines: PriceBreakdownLine[]
  subtotalEur: number | null
  /** The work section: its minutes (cutting, edging, marking and assembly). */
  minutes?: number
}

export interface PriceBreakdown {
  sections: PriceBreakdownSection[]
  totalEur: number
  /** Deposit: everything that is bought (boards, edge, hardware), without the work. */
  depositEur: number
  /** Minutes of work on the whole lot: cutting, edging, marking and assembly. */
  laborMinutes: number
}

function panelAreaM2(panel: GeneratedPanel): number {
  return (panel.width * panel.height * panel.quantity) / 1_000_000
}

function panelKind(panel: GeneratedPanel): 'chipboard' | 'hardboard' {
  return panel.material === 'hardboard' ? 'hardboard' : 'chipboard'
}

function billablePanels(panels: GeneratedPanel[]): GeneratedPanel[] {
  return panels.filter((p) => !p.excludeFromCutting)
}

function mmSize(width: number, height: number): string {
  return `${formatMm(width)} × ${formatMm(height)} мм`
}

function formatM(meters: number): string {
  return `${meters.toFixed(2).replace('.', ',')} м`
}

function formatPct(fraction: number): string {
  return `${(fraction * 100).toFixed(1).replace('.', ',')}%`
}

function formatSheetQty(count: number): string {
  const rounded = Math.round(count * 1000) / 1000
  if (Number.isInteger(rounded)) return String(rounded)
  return rounded.toFixed(2).replace('.', ',')
}

function bgCount(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`
}

function edgePatternHint(
  panel: GeneratedPanel,
  totalM: number,
  unitEur: number,
  only?: 'mm2' | 'mm05',
): string {
  const longLen = Math.max(panel.width, panel.height)
  const equal = panel.width === panel.height
  let long = 0
  let short = 0
  const add = (on: boolean, len: number, side: 'top' | 'bottom' | 'left' | 'right') => {
    if (!on) return
    if (only && edgeSideThickness(panel.edges, side) !== only) return
    if (equal || len === longLen) long += 1
    else short += 1
  }
  add(panel.edges.top, panel.width, 'top')
  add(panel.edges.bottom, panel.width, 'bottom')
  add(panel.edges.left, panel.height, 'left')
  add(panel.edges.right, panel.height, 'right')
  const pattern = equal
    ? bgCount(long, 'страна', 'страни')
    : [long > 0 ? bgCount(long, 'дълга', 'дълги') : '', short > 0 ? bgCount(short, 'къса', 'къси') : '']
        .filter(Boolean)
        .join(' и ')
  return `${pattern} (${formatM(totalM)}) = ${formatM(totalM)} × ${formatEur(unitEur, 2)}/м`
}

function fastenerPackHint(id: string | undefined, settings: HardwareSettings): string | undefined {
  if (!id) return undefined
  if (id === SCREW_5X60.id) {
    const pack = settings.screw5x60_500PackEur
    const unit = pack / SCREW_5X60.packQty
    return `кутия ${SCREW_5X60.packQty} бр. = ${formatEur(pack)} → ${formatEur(unit, 3)}/бр.`
  }
  if (id === SCREW_4X16.id || id === SCREW_4X20.id || id === SCREW_35X16.id) {
    const pack = settings.smallScrew1000PackEur
    const unit = pack / (FASTENERS[id as keyof typeof FASTENERS]?.packQty ?? 1000)
    return `кутия 1000 бр. = ${formatEur(pack)} → ${formatEur(unit, 4)}/бр.`
  }
  return undefined
}

function boardSection(
  id: string,
  title: string,
  panels: GeneratedPanel[],
  sheet: { width: number; height: number; priceEur: number },
  billWholeSheets: boolean,
  skipCost: boolean,
  /** The whole project: whole sheets as they are bought (the cutting plan, or +15% for the cut). */
  toBuy?: { planned: number | null } | null,
): PriceBreakdownSection {
  const used = panelsAreaM2(panels, id === 'hardboard' ? 'hardboard' : 'chipboard')
  const full = sheetAreaM2(sheet.width, sheet.height)
  const frac = sheetFraction(used, sheet.width, sheet.height)
  const buying = billWholeSheets && !!toBuy
  const billed = buying
    ? sheetsToBuy(used, sheet.width, sheet.height, toBuy.planned)
    : billedSheetCount(used, sheet.width, sheet.height, billWholeSheets)
  const cost = skipCost
    ? 0
    : buying
      ? (sheet.priceEur > 0 ? billed * sheet.priceEur : 0)
      : usedBoardCostEur(used, sheet.width, sheet.height, sheet.priceEur, billWholeSheets)
  const howBought = !buying
    ? 'закръглено'
    : toBuy.planned != null && toBuy.planned > 0
      ? 'по разкроя'
      : '+15% за рязането, закръглено (пусни разкроя за точния брой)'
  const lines: PriceBreakdownLine[] = billablePanels(panels)
    .filter((p) => panelKind(p) === (id === 'hardboard' ? 'hardboard' : 'chipboard'))
    .map((p) => {
      const cut = grainLengthFirst(p)
      const area = panelAreaM2(p)
      const partCost = skipCost ? 0 : usedBoardCostEur(area, sheet.width, sheet.height, sheet.priceEur)
      return {
        label: `${p.name} · ${p.quantity} бр. · ${mmSize(cut.width, cut.height)}`,
        hint: formatArea(area),
        amountEur: sheet.priceEur > 0 ? partCost : 0,
      }
    })
  if (lines.length === 0) {
    return { id, title, lines: [{ label: 'Няма детайли', amountEur: 0 }], subtotalEur: 0 }
  }
  const usedHint =
    sheet.priceEur > 0
      ? `използвано ${formatArea(used)} от ${formatArea(full)} (${formatPct(frac)} = ${formatSheetQty(frac)} плочи)`
      : 'плочата няма зададена цена — материалът не влиза в сметката'
  lines.push({
    label: billWholeSheets
      ? `За закупуване ${formatSheetQty(billed)} плочи × ${formatEur(sheet.priceEur)}`
      : `Плоча ${mmSize(sheet.width, sheet.height)} · ${formatEur(sheet.priceEur)}`,
    hint: skipCost
      ? 'цената на плочите е изключена от сметката'
      : billWholeSheets
        ? `${usedHint} → ${howBought}: ${formatSheetQty(billed)} цели плочи`
        : usedHint,
    amountEur: cost,
  })
  return {
    id,
    title,
    intro: skipCost
      ? 'Цената на плочите е изключена от сметката.'
      : billWholeSheets
        ? `Цената е за цели закупени плочи (${mmSize(sheet.width, sheet.height)} = ${formatEur(sheet.priceEur)}/бр.). Използвано ${formatSheetQty(frac)} → ${formatSheetQty(billed)} бр.`
        : `Цената е дял от една плоча (${mmSize(sheet.width, sheet.height)} = ${formatArea(full)} на ${formatEur(sheet.priceEur)}).`,
    lines,
    subtotalEur: cost,
  }
}

function edgeSection(panels: GeneratedPanel[], settings: HardwareSettings, asBought = false): PriceBreakdownSection {
  const skipCost = settings.skipBoardAndEdgeCost
  const mm2Price = settings.edgeMm2Eur ?? EDGE_PRICE_MM2_EUR
  const mm05Price = settings.edgeMm05Eur ?? EDGE_PRICE_MM05_EUR
  const lines: PriceBreakdownLine[] = []
  let mm2 = 0
  let mm05 = 0
  for (const p of panels.filter((panel) => !panel.excludeFromCutting || panel.billEdges)) {
    const meters = panelEdgeMeters(p)
    const pushBand = (kind: 'mm2' | 'mm05', totalM: number) => {
      if (!(totalM > 0)) return
      const unit = kind === 'mm2' ? mm2Price : mm05Price
      if (kind === 'mm2') mm2 += totalM
      else mm05 += totalM
      lines.push({
        label: `${p.name} · кант ${kind === 'mm2' ? '2 мм' : '0.5 мм'} · ${p.quantity} бр.`,
        hint: skipCost ? 'кантът не влиза в сметката' : edgePatternHint(p, totalM, unit, kind),
        amountEur: skipCost ? 0 : totalM * unit,
      })
    }
    pushBand('mm2', meters.mm2)
    pushBand('mm05', meters.mm05)
  }
  if (asBought && !skipCost) {
    // The whole project: the edge as it is bought, the same as the shopping list. Each colour and
    // thickness is its own roll: 10% more for the ends, then up to whole tens.
    const bought = edgePurchases(panels)
    const buy = { mm2: 0, mm05: 0 }
    for (const row of bought) buy[row.kind] += row.buyMeters
    const unit = { mm2: mm2Price, mm05: mm05Price }
    for (const kind of ['mm2', 'mm05'] as const) {
      const onPieces = kind === 'mm2' ? mm2 : mm05
      if (!(onPieces > 0)) continue
      lines.push({
        label: `Кант ${kind === 'mm2' ? '2 мм' : '0.5 мм'} за купуване: ${formatM(buy[kind])} × ${formatEur(unit[kind], 2)}/м`,
        hint: `по детайлите ${formatM(onPieces)} · +10% за краищата и до цели 10 м за всеки цвят`,
        amountEur: buy[kind] * unit[kind],
      })
    }
    return {
      id: 'edge',
      title: 'Кант',
      intro: `Дебел кант (2 мм) ${formatEur(mm2Price, 2)}/м · обикновен (0.5 мм) ${formatEur(mm05Price, 2)}/м. Сметнат е колкото се купува, както в списъка за пазаруване.`,
      lines,
      subtotalEur: buy.mm2 * mm2Price + buy.mm05 * mm05Price,
    }
  }
  // One cabinet: the edge on its pieces and 10% more for trimming the ends, not rounded to rolls.
  const withEnds = { mm2: mm2 * (1 + EDGE_RESERVE), mm05: mm05 * (1 + EDGE_RESERVE) }
  const cost = skipCost ? 0 : edgeBandingCostEur(withEnds.mm2, withEnds.mm05, { mm2: mm2Price, mm05: mm05Price })
  if (mm2 > 0) {
    lines.push({
      label: `Общо кант 2 мм: ${formatM(withEnds.mm2)} × ${formatEur(mm2Price, 2)}/м`,
      hint: `по детайлите ${formatM(mm2)} · +10% за окрайчване`,
      amountEur: skipCost ? 0 : withEnds.mm2 * mm2Price,
    })
  }
  if (mm05 > 0) {
    lines.push({
      label: `Общо кант 0.5 мм: ${formatM(withEnds.mm05)} × ${formatEur(mm05Price, 2)}/м`,
      hint: `по детайлите ${formatM(mm05)} · +10% за окрайчване`,
      amountEur: skipCost ? 0 : withEnds.mm05 * mm05Price,
    })
  }
  if (lines.length === 0) {
    return { id: 'edge', title: 'Кант', lines: [], subtotalEur: 0 }
  }
  return {
    id: 'edge',
    title: 'Кант',
    intro: skipCost
      ? 'Цената на канта е изключена от сметката.'
      : `Дебел кант (2 мм) ${formatEur(mm2Price, 2)}/м · обикновен (0.5 мм) ${formatEur(mm05Price, 2)}/м.`,
    lines,
    subtotalEur: cost,
  }
}

function buyoutDoorsSection(panels: GeneratedPanel[]): PriceBreakdownSection | null {
  const groups = groupBuyoutDoors(panels)
  if (groups.length === 0) return null
  const totalQty = groups.reduce((s, g) => s + g.quantity, 0)
  return {
    id: 'buyout-doors',
    title: 'Външни врати и чела — поръчай отделно',
    intro: `${totalQty} бр. Не влизат в разкроя и засега нямат цена. Размерът е готовият (само фуги).`,
    lines: groups.map((g) => ({
      label: `${g.name} · ${g.quantity} бр. · ${mmSize(g.width, g.height)}`,
      hint: 'готов размер · само фуги · поръчай',
      amountEur: null,
    })),
    subtotalEur: 0,
  }
}

function isScrewItem(item: HardwareItem): boolean {
  return Boolean(item.id && item.id in FASTENERS)
}

function isHingeItem(item: HardwareItem): boolean {
  return item.id === HINGE_SOFT_CLOSE.id || item.id === HINGE_NORMAL.id
}

function isHandleItem(item: HardwareItem): boolean {
  return item.id === HANDLE_NORMAL.id || (item.id?.startsWith('handle-') ?? false)
}

function isShelfPinItem(item: HardwareItem): boolean {
  return item.id === SHELF_PIN.id
}

function screwSizeLabel(item: HardwareItem): string {
  return item.name.replace(/^Винтче\s+|^Винт\s+/u, '')
}

function screwLine(screws: HardwareItem[]): PriceBreakdownLine {
  const qty = screws.reduce((s, h) => s + h.quantity, 0)
  const total = screws.reduce((s, h) => s + (h.unitPriceEur ?? 0) * h.quantity, 0)
  const byType: { label: string; qty: number }[] = []
  for (const h of screws) {
    const label = screwSizeLabel(h)
    const prev = byType.find((t) => t.label === label)
    if (prev) prev.qty += h.quantity
    else byType.push({ label, qty: h.quantity })
  }
  const parts = byType.map((t) => `${t.qty} бр. ${t.label}`)
  return {
    label: 'Винтове',
    hint: `${parts.join(', ')} · ${qty} бр. общо`,
    amountEur: total,
  }
}

function mergeHardwareById(items: HardwareItem[]): HardwareItem[] {
  const order: string[] = []
  const map = new Map<string, HardwareItem>()
  for (const h of items) {
    const key = h.id ?? `name:${h.name}`
    const prev = map.get(key)
    if (!prev) {
      order.push(key)
      map.set(key, { ...h })
      continue
    }
    map.set(key, {
      ...prev,
      quantity: prev.quantity + h.quantity,
      note: (prev.note ?? '') === (h.note ?? '') ? prev.note : undefined,
    })
  }
  return order.map((key) => map.get(key)!)
}

function hardwareLine(h: HardwareItem, settings: HardwareSettings): PriceBreakdownLine {
  const pack = fastenerPackHint(h.id, settings)
  const unit = h.unitPriceEur
  const total = unit != null ? unit * h.quantity : null
  const unitHint =
    unit != null ? `${h.quantity} бр. × ${formatEur(unit, unit < 0.1 ? 3 : 2)}` : `${h.quantity} бр. · няма зададена цена`
  return {
    label: h.name,
    hint: [h.note, pack, unitHint].filter(Boolean).join(' · '),
    amountEur: total,
  }
}

function hardwareSection(hardware: HardwareItem[], settings: HardwareSettings): PriceBreakdownSection {
  const screws = hardware.filter(isScrewItem)
  const hinges = hardware.filter(isHingeItem)
  const pins = hardware.filter(isShelfPinItem)
  const handles = hardware.filter(isHandleItem)
  const rest = hardware.filter(
    (h) => !isScrewItem(h) && !isHingeItem(h) && !isShelfPinItem(h) && !isHandleItem(h),
  )
  const lines: PriceBreakdownLine[] = []
  if (screws.length > 0) lines.push(screwLine(screws))
  lines.push(...mergeHardwareById(hinges).map((h) => hardwareLine(h, settings)))
  lines.push(...mergeHardwareById(pins).map((h) => hardwareLine(h, settings)))
  lines.push(...mergeHardwareById(handles).map((h) => hardwareLine(h, settings)))
  lines.push(...rest.map((h) => hardwareLine(h, settings)))
  const subtotal = hardware.reduce((s, h) => s + (h.unitPriceEur ?? 0) * h.quantity, 0)
  if (lines.length === 0) {
    return { id: 'hardware', title: 'Фурнитура', lines: [{ label: 'Няма фурнитура', amountEur: 0 }], subtotalEur: 0 }
  }
  return {
    id: 'hardware',
    title: 'Фурнитура',
    intro:
      'Винтовете са сбор на всички размери. Панти, рафтоносачи и дръжки се събират, ако са от един тип.',
    lines,
    subtotalEur: subtotal,
  }
}

function minutesCostEur(minutes: number, hourly: number): number | null {
  if (!(hourly > 0)) return null
  if (!(minutes > 0)) return 0
  return (minutes / 60) * hourly
}

function mergeAssemblySteps(groups: AssemblyStep[][]): AssemblyStep[] {
  const order: string[] = []
  const map = new Map<string, AssemblyStep>()
  for (const step of groups.flat()) {
    const prev = map.get(step.id)
    if (!prev) {
      order.push(step.id)
      map.set(step.id, { ...step })
      continue
    }
    const minutes = Math.round((prev.minutes + step.minutes) * 10) / 10
    const quantity = (prev.quantity ?? 1) + (step.quantity ?? 1)
    if (prev.projectFirstExtra || step.projectFirstExtra) {
      const pe = prev.projectFirstExtra ?? step.projectFirstExtra!
      map.set(step.id, rescaleProjectScopedStep({ ...prev, projectFirstExtra: pe }, quantity))
      continue
    }
    const merged: AssemblyStep = {
      ...prev,
      minutes,
      quantity,
      kind: prev.kind === 'mark' || step.kind === 'mark' ? 'mark' : prev.kind,
    }
    if (prev.kind === 'mark' || step.kind === 'mark' || prev.id === 'shelf-pins') {
      merged.calc = `${formatMinutes(minutes)} (сбор по шкафове)`
      if (prev.kind === 'mark' || step.kind === 'mark') {
        merged.hint = prev.hint ?? step.hint
      } else {
        merged.hint = '4 рафтоносача на рафт'
      }
    }
    map.set(step.id, merged)
  }
  return order.map((id) => map.get(id)!)
}

function laborSection(
  panels: GeneratedPanel[],
  sheets: Sheet[],
  assemblyMinutes: number | null,
  assemblySteps: AssemblyStep[],
  dailyRateEur: number,
  settings: HardwareSettings,
): PriceBreakdownSection {
  const computed = billedLaborFromPanels(panels, sheets, assemblyMinutes, settings)
  const skipCutEdge = omitsCuttingEdgingLabor(settings)
  const hardboard = referenceSheet(sheets, 'hardboard')
  const hardArea = panelsAreaM2(panels, 'hardboard')
  const finishIds = chipboardFinishIds(panels)
  const chipFrac = chipboardFraction(panels, sheets, settings.boardFinishes)
  const chipCutHint =
    finishIds.length === 0
      ? `${formatPct(chipFrac)} × ${CUTTING_MINUTES_PER_SHEET} мин (ПДЧ) = ${formatMinutes(chipFrac * CUTTING_MINUTES_PER_SHEET)}`
      : finishIds
          .map((id) => {
            const name = finishById(settings.boardFinishes, id)?.name ?? 'ПДЧ'
            const area = panelsOfFinish(panels, id).reduce(
              (sum, panel) => sum + (panel.width * panel.height * panel.quantity) / 1_000_000,
              0,
            )
            const sheet = sheetForFinish(sheets, id, settings.boardFinishes)
            const frac = sheetFraction(area, sheet.width, sheet.height)
            return `${name} ${formatPct(frac)} × ${CUTTING_MINUTES_PER_SHEET} мин`
          })
          .join(' + ')
  const hardFrac = sheetFraction(hardArea, hardboard.width, hardboard.height)
  const hourly = hourlyRateEur(dailyRateEur)
  const minutes = laborMinutes(computed)
  const cost = laborCostEur(computed, dailyRateEur)
  const cutMin = computed.cuttingMinutes ?? 0
  const edgeMin = computed.edgingMinutes ?? 0
  const hardCut = skipCutEdge ? 0 : hardFrac * HARDBOARD_CUTTING_MINUTES_PER_SHEET
  const chipEdge = skipCutEdge ? 0 : chipFrac * EDGING_MINUTES_PER_SHEET
  const lines: PriceBreakdownLine[] = [
    {
      label: 'Рязане',
      hint: skipCutEdge
        ? 'трудът за рязане е изключен от сметката'
        : `${chipCutHint}` +
          ` + ${formatPct(hardFrac)} × ${HARDBOARD_CUTTING_MINUTES_PER_SHEET} мин (фазер) = ${formatMinutes(hardCut)}` +
          ` → ${formatMinutes(cutMin)}`,
      amountEur: minutesCostEur(cutMin, hourly),
    },
    {
      label: 'Кантиране на машина',
      hint: skipCutEdge
        ? 'трудът за кантиране е изключен от сметката'
        : `${formatPct(chipFrac)} ПДЧ × ${EDGING_MINUTES_PER_SHEET} мин/плоча = ${formatMinutes(chipEdge)}` +
          ` (фазерът не се кантира) → ${formatMinutes(edgeMin)}`,
      amountEur: minutesCostEur(edgeMin, hourly),
    },
  ]

  if (assemblySteps.length > 0) {
    const markSteps = assemblySteps.filter((step) => step.kind === 'mark')
    const assembleSteps = assemblySteps.filter((step) => step.kind !== 'mark')
    const markMinutes = assemblyMinutesFromSteps(markSteps)
    const assembleMinutes = assemblyMinutesFromSteps(assembleSteps)
    for (const step of markSteps) {
      lines.push({
        label: step.label,
        hint: describeAssemblyCalc(step),
        amountEur: minutesCostEur(step.minutes, hourly),
      })
    }
    if (markSteps.length > 0) {
      lines.push({
        label: 'Общо начертаване',
        hint: `сбор на начертаването по-горе = ${formatMinutes(markMinutes)}`,
        amountEur: null,
      })
    }
    for (const step of assembleSteps) {
      lines.push({
        label: step.label,
        hint: describeAssemblyCalc(step),
        amountEur: minutesCostEur(step.minutes, hourly),
      })
    }
    if (assembleSteps.length > 0) {
      lines.push({
        label: 'Общо сглобяване',
        hint:
          assemblyMinutes != null
            ? markSteps.length > 0
              ? `сбор на сглобяването по-горе = ${formatMinutes(assembleMinutes)}`
              : `сбор на операциите по-горе = ${formatMinutes(assemblyMinutes)}`
            : 'няма зададено време за сглобяване',
        amountEur: null,
      })
    }
    if (markSteps.length > 0 && assembleSteps.length > 0 && assemblyMinutes != null) {
      lines.push({
        label: 'Общо начертаване и сглобяване',
        hint: `${formatMinutes(markMinutes)} начертаване + ${formatMinutes(assembleMinutes)} сглобяване = ${formatMinutes(assemblyMinutes)}`,
        amountEur: null,
      })
    }
  } else {
    lines.push({
      label: 'Сглобяване',
      hint:
        assemblyMinutes != null && assemblyMinutes > 0
          ? formatMinutes(assemblyMinutes)
          : 'няма зададено време за сглобяване',
      amountEur: minutesCostEur(assemblyMinutes ?? 0, hourly),
    })
  }

  const laborMins = minutes ?? 0
  const laborTime = formatMinutes(laborMins)
  lines.push({
    label: 'Общо труд',
    hint: cost != null ? `${laborTime} · ${formatEur(cost)}` : laborTime,
    amountEur: cost,
  })

  return {
    id: 'labor',
    title: 'Труд',
    intro: skipCutEdge
      ? 'Рязането и машинното кантиране са изключени. Начертаването и сглобяването са по операциите от настройките (Настройки → време).'
      : 'Рязането и машинното кантиране са дял от една плоча. Начертаването и сглобяването са по операциите от настройките (Настройки → време).',
    lines,
    subtotalEur: cost,
    minutes: minutes ?? 0,
  }
}

export function explainCabinetPrice(input: {
  panels: GeneratedPanel[]
  hardware: HardwareItem[]
  assemblyMinutes: number | null
  assemblySteps?: AssemblyStep[]
  dailyRateEur: number
  sheets: Sheet[]
  settings?: HardwareSettings
  /** The edge as it is bought (the whole project), not just what goes on the pieces. */
  edgeAsBought?: boolean
  /**
   * The whole project: whole sheets as they are bought, the same as the shopping list. The cutting
   * plans give the count when they have been made.
   */
  asBought?: { chipboard: PackingResult | null; hardboard: PackingResult | null }
}): PriceBreakdown {
  const settings = input.settings ?? DEFAULT_HARDWARE_SETTINGS
  const chipboard = referenceSheet(input.sheets, 'chipboard')
  const hardboard = referenceSheet(input.sheets, 'hardboard')
  const billed = billablePanels(input.panels)
  const sections: PriceBreakdownSection[] = []
  const skipMats = settings.skipBoardAndEdgeCost
  const billWholeSheets = settings.billWholeSheets
  const billWholeHardboardSheets = settings.billWholeHardboardSheets
  if (billed.some((p) => panelKind(p) === 'chipboard')) {
    const finishIds = chipboardFinishIds(input.panels)
    if (finishIds.length === 0) {
      sections.push(
        boardSection('chipboard', 'ПДЧ', input.panels, chipboard, billWholeSheets, skipMats,
          input.asBought ? { planned: plannedSheetCount(input.asBought.chipboard, undefined) } : null),
      )
    } else {
      for (const id of finishIds) {
        const finish = finishById(settings.boardFinishes, id)
        sections.push(
          boardSection(
            `chipboard-${id}`,
            finish ? `ПДЧ · ${finish.name}` : 'ПДЧ',
            panelsOfFinish(input.panels, id),
            sheetForFinish(input.sheets, id, settings.boardFinishes),
            billWholeSheets,
            skipMats,
            input.asBought ? { planned: plannedSheetCount(input.asBought.chipboard, id) } : null,
          ),
        )
      }
    }
  }
  if (billed.some((p) => panelKind(p) === 'hardboard')) {
    sections.push(
      boardSection('hardboard', 'Фазер', input.panels, hardboard, billWholeHardboardSheets, skipMats,
        input.asBought ? { planned: plannedSheetCount(input.asBought.hardboard, null) } : null),
    )
  }
  const edge = edgeSection(input.panels, settings, input.edgeAsBought)
  if (edge.lines.length > 1 || (edge.subtotalEur ?? 0) > 0) {
    sections.push(edge)
  }
  const buyout = buyoutDoorsSection(input.panels)
  if (buyout) sections.push(buyout)
  if (input.hardware.length > 0) {
    sections.push(hardwareSection(input.hardware, settings))
  }
  sections.push(
    laborSection(
      input.panels,
      input.sheets,
      input.assemblyMinutes,
      input.assemblySteps ?? [],
      input.dailyRateEur,
      settings,
    ),
  )
  const totalEur = sections.reduce((s, sec) => s + (sec.subtotalEur ?? 0), 0)
  const laborEur = sections.find((sec) => sec.id === 'labor')?.subtotalEur ?? 0
  const laborMinutes = sections.find((sec) => sec.id === 'labor')?.minutes ?? 0
  return { sections, totalEur, depositEur: totalEur - laborEur, laborMinutes }
}

export function explainCabinetsPrice(
  rows: Array<{
    label: string
    panels: GeneratedPanel[]
    hardware: HardwareItem[]
    assemblyMinutes: number | null
    assemblySteps?: AssemblyStep[]
    /** The price shown for the cabinet (rounded up), in place of the exact one. */
    shownEur?: number
  }>,
  dailyRateEur: number,
  sheets: Sheet[],
  settings?: HardwareSettings,
  /** The cutting plans, when made: the sheets to buy come from them. */
  plans: { chipboard: PackingResult | null; hardboard: PackingResult | null } = { chipboard: null, hardboard: null },
): PriceBreakdown {
  const hw = settings ?? DEFAULT_HARDWARE_SETTINGS
  const each = rows.map((row) => ({
    label: row.label,
    shownEur: row.shownEur,
    explained: explainCabinetPrice({
      ...row,
      dailyRateEur,
      sheets,
      settings: { ...hw, billWholeSheets: false, billWholeHardboardSheets: false },
    }),
  }))
  const mergedSteps = mergeAssemblySteps(rows.map((r) => r.assemblySteps ?? []))
  const merged = explainCabinetPrice({
    panels: rows.flatMap((r) => r.panels),
    hardware: rows.flatMap((r) => r.hardware),
    assemblyMinutes: assemblyMinutesFromSteps(mergedSteps),
    assemblySteps: mergedSteps,
    dailyRateEur,
    sheets,
    settings: hw,
    edgeAsBought: true,
    asBought: plans,
  })
  return {
    sections: [
      {
        id: 'cabinets',
        title: 'По шкафове',
        intro: rows.some((row) => row.shownEur != null)
          ? 'Цената на всеки шкаф е закръглена нагоре до 5 € и не зависи от другите шкафове. Крайната цена се смята отделно, по цели закупени плочи и кант за всички шкафове заедно.'
          : hw.billWholeSheets
          ? 'По шкафове е делът от изразходваната плоча. ПДЧ и фазерът в общата цена са по цели закупени плочи за всички шкафове заедно.'
          : 'Крайната цена е сборът на всички шкафове по-долу, разбит по материали, кант, фурнитура и труд.',
        lines: each.map((row) => ({
          label: row.label,
          amountEur: row.shownEur ?? row.explained.totalEur,
        })),
        subtotalEur: each.reduce((s, row) => s + (row.shownEur ?? row.explained.totalEur), 0),
      },
      ...merged.sections,
    ],
    totalEur: merged.totalEur,
    depositEur: merged.depositEur,
    laborMinutes: merged.laborMinutes,
  }
}
