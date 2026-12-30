import type { Part, PartEdgeBanding, Sheet } from '@/types'
import { calculateEdgeBandingTotals } from '@/lib/edge-banding'
import type { HardwareSettings } from '@/lib/settings'
import { DEFAULT_HARDWARE_SETTINGS, omitsCuttingEdgingLabor } from '@/lib/settings'
import { hardwareCostEur } from './hardware'
import { chipboardCostEur, chipboardFraction } from '@/lib/board-finishes'
import type { BoardFinish } from '@/lib/board-finishes'
import {
  CUTTING_MINUTES_PER_SHEET,
  HARDBOARD_CUTTING_MINUTES_PER_SHEET,
  EDGING_MINUTES_PER_SHEET,
  EDGE_PRICE_MM2_EUR,
  EDGE_PRICE_MM05_EUR,
  edgeBandingCostEur,
  referenceSheet,
  sheetFraction,
  usedBoardCostEur,
} from './materials'
import { WORK_HOURS_PER_DAY, edgeSideThickness, grainLengthFirst, type GeneratedPanel, type HardwareItem, type LaborEstimate } from './types'
import { exactMm } from '../utils'
import type { RuleBlock } from './rule-text'

export { hardwareCostEur } from './hardware'

export interface MaterialEstimate {
  areaM2: number
  chipboardAreaM2: number
  hardboardAreaM2: number
  edgeMm2: number
  edgeMm05: number
  partCount: number
}

export function estimateFromPanels(panels: GeneratedPanel[]): MaterialEstimate {
  const edge = panelsEdgeMeters(panels)
  const chipboardAreaM2 = panelsAreaM2(panels, 'chipboard')
  const hardboardAreaM2 = panelsAreaM2(panels, 'hardboard')
  return {
    areaM2: chipboardAreaM2 + hardboardAreaM2,
    chipboardAreaM2,
    hardboardAreaM2,
    edgeMm2: edge.mm2,
    edgeMm05: edge.mm05,
    partCount: panels.reduce((s, p) => s + p.quantity, 0),
  }
}

export function estimateFromParts(parts: Part[], edgeBanding: PartEdgeBanding[]): MaterialEstimate {
  const totals = calculateEdgeBandingTotals(parts, edgeBanding)
  const chipboardAreaM2 = parts.reduce(
    (s, p) => s + (p.kind === 'hardboard' ? 0 : (p.width * p.height * p.quantity) / 1_000_000),
    0,
  )
  const hardboardAreaM2 = parts.reduce(
    (s, p) => s + (p.kind === 'hardboard' ? (p.width * p.height * p.quantity) / 1_000_000 : 0),
    0,
  )
  return {
    areaM2: chipboardAreaM2 + hardboardAreaM2,
    chipboardAreaM2,
    hardboardAreaM2,
    edgeMm2: totals.mm2,
    edgeMm05: totals.mm05,
    partCount: parts.reduce((s, p) => s + p.quantity, 0),
  }
}

export function panelsAreaM2(panels: GeneratedPanel[], material?: GeneratedPanel['material']): number {
  return panels.reduce((sum, p) => {
    if (p.excludeFromCutting) return sum
    const kind = p.material === 'hardboard' ? 'hardboard' : 'chipboard'
    if (material && kind !== material) return sum
    return sum + (p.width * p.height * p.quantity) / 1_000_000
  }, 0)
}

export function panelsEdgeMeters(panels: GeneratedPanel[]): { mm2: number; mm05: number } {
  let mm2 = 0
  let mm05 = 0
  for (const p of panels) {
    if (p.excludeFromCutting && !p.billEdges) continue
    const meters = panelEdgeMeters(p)
    mm2 += meters.mm2
    mm05 += meters.mm05
  }
  return { mm2, mm05 }
}

/** Edge length in metres, split when one panel mixes 2 mm and 0.5 mm. */
export function panelEdgeMeters(panel: GeneratedPanel): { mm2: number; mm05: number } {
  let mm2 = 0
  let mm05 = 0
  const add = (on: boolean, len: number, side: 'top' | 'bottom' | 'left' | 'right') => {
    if (!on) return
    if (edgeSideThickness(panel.edges, side) === 'mm2') mm2 += len
    else mm05 += len
  }
  add(panel.edges.top, panel.width, 'top')
  add(panel.edges.bottom, panel.width, 'bottom')
  add(panel.edges.left, panel.height, 'left')
  add(panel.edges.right, panel.height, 'right')
  const q = panel.quantity
  return { mm2: (mm2 * q) / 1000, mm05: (mm05 * q) / 1000 }
}

/** Extra edge for trimming the ends: every piece needs a little more than its length. */
export const EDGE_RESERVE = 0.1

/**
 * Edge to buy for this many metres on the pieces: 10% more for the ends, then up to whole tens
 * (24 m → 30 m), as the workshop buys it.
 */
export function edgeToBuyMeters(meters: number): number {
  if (!(meters > 0)) return 0
  return Math.ceil((meters * (1 + EDGE_RESERVE) - 1e-9) / 10) * 10
}

/**
 * The edge to buy for these pieces, by thickness and by the decor of the pieces it goes on: each
 * colour is a roll of its own.
 */
export function edgePurchases(
  panels: GeneratedPanel[],
): { kind: 'mm2' | 'mm05'; finishId: string | undefined; meters: number; buyMeters: number }[] {
  const out = new Map<string, { kind: 'mm2' | 'mm05'; finishId: string | undefined; meters: number; buyMeters: number }>()
  for (const panel of panels.filter((p) => (!p.excludeFromCutting || p.billEdges) && p.material !== 'hardboard')) {
    const run = panelEdgeMeters(panel)
    for (const kind of ['mm2', 'mm05'] as const) {
      if (!(run[kind] > 0)) continue
      const key = `${kind}|${panel.finishId ?? ''}`
      const prev = out.get(key)
      if (prev) prev.meters += run[kind]
      else out.set(key, { kind, finishId: panel.finishId, meters: run[kind], buyMeters: 0 })
    }
  }
  return [...out.values()].map((row) => ({ ...row, buyMeters: edgeToBuyMeters(row.meters) }))
}

export function hourlyRateEur(dailyRateEur: number): number {
  if (!dailyRateEur || dailyRateEur <= 0) return 0
  return dailyRateEur / WORK_HOURS_PER_DAY
}

export function laborMinutes(labor: LaborEstimate): number | null {
  const values = [labor.cuttingMinutes, labor.edgingMinutes, labor.assemblyMinutes]
  if (values.every((v) => v == null)) return null
  return values.reduce<number>((s, v) => s + (v ?? 0), 0)
}

export function laborCostEur(labor: LaborEstimate, dailyRateEur: number): number | null {
  const minutes = laborMinutes(labor)
  if (minutes == null) return null
  if (!dailyRateEur || dailyRateEur <= 0) return null
  return (minutes / 60) * hourlyRateEur(dailyRateEur)
}

export function laborFromPanels(
  panels: GeneratedPanel[],
  sheets: Sheet[],
  assemblyMinutes: number | null = null,
  finishes: BoardFinish[] = [],
): LaborEstimate {
  const hardboard = referenceSheet(sheets, 'hardboard')
  const chipFrac = chipboardFraction(panels, sheets, finishes)
  const hardFrac = sheetFraction(
    panelsAreaM2(panels, 'hardboard'),
    hardboard.width,
    hardboard.height,
  )
  return {
    cuttingMinutes:
      CUTTING_MINUTES_PER_SHEET * chipFrac + HARDBOARD_CUTTING_MINUTES_PER_SHEET * hardFrac,
    edgingMinutes: EDGING_MINUTES_PER_SHEET * chipFrac,
    assemblyMinutes,
  }
}

export function formatMinutes(value: number): string {
  return appendSpokenHours(`${minuteAmount(value)} мин`, value)
}

/** Keeps the minutes text and, from 60 up, adds „час и … мин“. */
export function appendSpokenHours(text: string, minutes: number): string {
  const rounded = Math.round(Math.max(0, minutes) * 10) / 10
  if (rounded < 60) return text
  return `${text} · ${formatHoursFromMinutes(rounded)}`
}

function minuteAmount(value: number): string {
  const rounded = Math.round(value * 10) / 10
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1).replace('.', ',')
}

/** 1 → „час“, 2 → „2 часа“, 21 → „21 час“, 11 → „11 часа“. */
function hourPhrase(hours: number): string {
  const mod100 = hours % 100
  const mod10 = hours % 10
  if (mod10 === 1 && mod100 !== 11) return hours === 1 ? 'час' : `${hours} час`
  return `${hours} часа`
}

/** 102,6 мин → „час и 42,6 мин“. Под час остават само минутите. */
export function formatHoursFromMinutes(minutes: number): string {
  const total = Math.round(Math.max(0, minutes) * 10) / 10
  const hours = Math.floor(total / 60 + 1e-9)
  const rest = Math.round((total - hours * 60) * 10) / 10
  if (hours <= 0) return `${minuteAmount(total)} мин`
  if (rest <= 0) return hourPhrase(hours)
  return `${hourPhrase(hours)} и ${minuteAmount(rest)} мин`
}

export interface CabinetPrice {
  hardwareEur: number
  chipboardEur: number
  hardboardEur: number
  edgeEur: number
  /** Boards + edge + fittings (everything except labor). */
  materialEur: number
  cuttingMinutes: number
  edgingMinutes: number
  laborMinutes: number
  laborEur: number | null
  totalEur: number
}

export function isBuyoutDoorPanel(panel: GeneratedPanel): boolean {
  return (
    !!panel.excludeFromCutting &&
    (panel.role === 'door' || panel.role === 'sliding-door' || panel.role === 'drawer-front') &&
    panel.highlightColor === 'order'
  )
}

export interface BuyoutDoorGroup {
  name: string
  width: number
  height: number
  quantity: number
}

export interface BuyoutDoorOrderRow extends BuyoutDoorGroup {
  cabinets: string[]
}

/** Same size and name, summed — for the order list, not the nest. */
export function groupBuyoutDoors(panels: GeneratedPanel[]): BuyoutDoorGroup[] {
  const map = new Map<string, BuyoutDoorGroup>()
  for (const p of panels) {
    if (!isBuyoutDoorPanel(p)) continue
    const cut = grainLengthFirst(p)
    const width = exactMm(cut.width)
    const height = exactMm(cut.height)
    const key = `${p.name}|${width}|${height}`
    const prev = map.get(key)
    if (prev) prev.quantity += p.quantity
    else map.set(key, { name: p.name, width, height, quantity: p.quantity })
  }
  return [...map.values()]
}

/** Project-wide buyout doors, grouped by size, with cabinet labels. */
export function collectBuyoutDoorOrderList(
  cabinets: Array<{ label: string; panels: GeneratedPanel[] }>,
): BuyoutDoorOrderRow[] {
  const map = new Map<string, BuyoutDoorOrderRow>()
  for (const cab of cabinets) {
    for (const g of groupBuyoutDoors(cab.panels)) {
      const key = `${g.name}|${g.width}|${g.height}`
      const prev = map.get(key)
      if (prev) {
        prev.quantity += g.quantity
        if (!prev.cabinets.includes(cab.label)) prev.cabinets.push(cab.label)
      } else {
        map.set(key, { ...g, cabinets: [cab.label] })
      }
    }
  }
  return [...map.values()]
}

export function billedLaborFromPanels(
  panels: GeneratedPanel[],
  sheets: Sheet[],
  assemblyMinutes: number | null,
  settings: HardwareSettings,
): LaborEstimate {
  const computed = laborFromPanels(panels, sheets, assemblyMinutes, settings.boardFinishes)
  if (!omitsCuttingEdgingLabor(settings)) return computed
  return { ...computed, cuttingMinutes: 0, edgingMinutes: 0 }
}

export function cabinetPrice(
  hardware: HardwareItem[],
  labor: LaborEstimate,
  dailyRateEur: number,
  panels: GeneratedPanel[],
  sheets: Sheet[],
  settings: HardwareSettings = DEFAULT_HARDWARE_SETTINGS,
): CabinetPrice {
  const computed = billedLaborFromPanels(panels, sheets, labor.assemblyMinutes, settings)
  const hardwareEur = hardwareCostEur(hardware)
  const laborEur = laborCostEur(computed, dailyRateEur)
  const skipMats = settings.skipBoardAndEdgeCost
  const hardboard = referenceSheet(sheets, 'hardboard')
  const chipboardEur = skipMats
    ? 0
    : chipboardCostEur(panels, sheets, settings.boardFinishes, settings.billWholeSheets)
  const hardboardEur = skipMats
    ? 0
    : usedBoardCostEur(
        panelsAreaM2(panels, 'hardboard'),
        hardboard.width,
        hardboard.height,
        hardboard.priceEur,
        settings.billWholeHardboardSheets,
      )
  const edge = panelsEdgeMeters(panels)
  const edgeEur = skipMats
    ? 0
    : // With the 10% for trimming the ends, as the edge is bought for the whole project.
      edgeBandingCostEur(edge.mm2 * (1 + EDGE_RESERVE), edge.mm05 * (1 + EDGE_RESERVE), {
        mm2: settings.edgeMm2Eur ?? EDGE_PRICE_MM2_EUR,
        mm05: settings.edgeMm05Eur ?? EDGE_PRICE_MM05_EUR,
      })
  const minutes = laborMinutes(computed) ?? 0
  const materialEur = hardwareEur + chipboardEur + hardboardEur + edgeEur
  return {
    hardwareEur,
    chipboardEur,
    hardboardEur,
    edgeEur,
    materialEur,
    cuttingMinutes: computed.cuttingMinutes ?? 0,
    edgingMinutes: computed.edgingMinutes ?? 0,
    laborMinutes: minutes,
    laborEur,
    totalEur: materialEur + (laborEur ?? 0),
  }
}

/** Cabinet prices go up to the next whole 5 € (65.30 → 70). */
export const CABINET_PRICE_STEP_EUR = 5

/**
 * The price shown for a cabinet: each copy up to the next whole 5 €. The extra goes towards the
 * whole boards bought; the project's final price is worked out on its own and does not change.
 */
export function shownCabinetPriceEur(exactEur: number, quantity = 1): number {
  const copies = Math.max(1, Math.round(quantity || 1))
  const cents = Math.round((exactEur / copies) * 100)
  return Math.ceil(cents / (CABINET_PRICE_STEP_EUR * 100)) * CABINET_PRICE_STEP_EUR * copies
}

/** The final price the client sees goes up to the next whole 10 € (1504.80 → 1510). */
export const CLIENT_TOTAL_STEP_EUR = 10

export function clientTotalEur(exactEur: number): number {
  return Math.ceil(Math.round(exactEur * 100) / (CLIENT_TOTAL_STEP_EUR * 100)) * CLIENT_TOTAL_STEP_EUR
}

export function formatEur(value: number, fractionDigits = 2): string {
  return new Intl.NumberFormat('bg-BG', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(value)
}

export function laborHourRuleBlock(): RuleBlock {
  const day = 100
  return {
    title: 'Час',
    lines: [
      `Часовата ставка е дневната ставка / ${WORK_HOURS_PER_DAY} работни часа. При ${day} € на ден това е ${formatEur(hourlyRateEur(day))} на час.`,
    ],
  }
}

export function formatArea(m2: number): string {
  return `${m2.toFixed(3)} м²`
}
