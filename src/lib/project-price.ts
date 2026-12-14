import {
  explainCabinetsPrice,
  generateCabinet,
  getCabinetType,
  repriceShelfPins,
  scaleCabinetResult,
  shelfPinSpots,
  type CabinetInstance,
} from '@/lib/cabinets'
import { isCombinationType, paramsWithSpanHinges, parseCombination } from '@/lib/cabinets/compose'
import type { AssemblyTimeSettings } from '@/lib/assembly-time'
import type { HardwareSettings } from '@/lib/settings'
import type { PackingResult, Sheet } from '@/types'

/** The whole project's price, the same total the cabinet list shows under "Обща цена". */
export function projectPriceEur(
  cabinets: CabinetInstance[],
  sheets: Sheet[],
  settings: { hardware: HardwareSettings; assemblyTime: AssemblyTimeSettings },
  dailyRateEur: number,
): number | null {
  return projectQuote(cabinets, sheets, settings, dailyRateEur)?.totalEur ?? null
}

/**
 * The price, the deposit (everything bought) and the minutes of work for the whole project, as the
 * cabinet list works them out. The cutting plans give the sheets to buy when they have been made.
 */
export function projectQuote(
  cabinets: CabinetInstance[],
  sheets: Sheet[],
  settings: { hardware: HardwareSettings; assemblyTime: AssemblyTimeSettings },
  dailyRateEur: number,
  plans?: { chipboard: PackingResult | null; hardboard: PackingResult | null },
): { totalEur: number; depositEur: number; laborMinutes: number; byCabinetEur: Map<string, number> } | null {
  // Shelf pins at a spot an earlier cabinet already marked go quicker.
  const known = new Set<string>()
  const ids: string[] = []
  const rows = cabinets.flatMap((cabinet) => {
    try {
      const result = repriceShelfPins(
        scaleCabinetResult(generateCabinet(cabinet.typeId, paramsWithSpanHinges(cabinet, cabinets), settings, cabinets), cabinet.quantity),
        known,
      )
      for (const key of shelfPinSpots(result)) known.add(key)
      ids.push(cabinet.id)
      return [
        {
          label: isCombinationType(cabinet.typeId) ? 'Общи врати' : getCabinetType(cabinet.typeId)?.name ?? cabinet.name,
          panels: result.panels,
          hardware: result.hardware,
          assemblyMinutes: result.labor.assemblyMinutes,
          assemblySteps: result.labor.assemblySteps,
        },
      ]
    } catch {
      return []
    }
  })
  if (rows.length === 0) return null
  const quote = explainCabinetsPrice(rows, dailyRateEur, sheets, settings.hardware, plans)
  // „По шкафове“: each cabinet's own share, all its copies together, in the order of the rows.
  const byCabinetEur = new Map<string, number>()
  const lines = quote.sections.find((section) => section.id === 'cabinets')?.lines ?? []
  ids.forEach((id, index) => {
    const amount = lines[index]?.amountEur
    if (typeof amount === 'number') byCabinetEur.set(id, amount)
  })
  return { totalEur: quote.totalEur, depositEur: quote.depositEur, laborMinutes: quote.laborMinutes, byCabinetEur }
}

/**
 * The price of one copy of each cabinet, with the final price shared out: its line under „По шкафове“
 * divided by how many copies it has, raised by the same part as all the lines are raised to reach
 * the final price (whole boards bought, edging rounded up). Together they give the final price.
 * A set of cabinets with shared doors (комбинация) gets its own doors and the cabinets in it, so the
 * number over it in the room is for the whole set.
 */
export function cabinetPricesEur(
  cabinets: CabinetInstance[],
  sheets: Sheet[],
  settings: { hardware: HardwareSettings; assemblyTime: AssemblyTimeSettings },
  dailyRateEur: number,
): Map<string, number> {
  const out = new Map<string, number>()
  const quote = projectQuote(cabinets, sheets, settings, dailyRateEur)
  if (!quote) return out
  const lines = [...quote.byCabinetEur.values()].reduce((sum, eur) => sum + eur, 0)
  if (!(lines > 0)) return out
  const toFinal = quote.totalEur / lines
  const one = (id: string) => {
    const cabinet = cabinets.find((row) => row.id === id)
    const all = quote.byCabinetEur.get(id)
    if (!cabinet || all == null) return null
    return (all * toFinal) / Math.max(1, Math.round(cabinet.quantity || 1))
  }
  for (const cabinet of cabinets) {
    let eur = one(cabinet.id)
    if (eur == null) continue
    if (isCombinationType(cabinet.typeId)) {
      const group = parseCombination(cabinet.params)
      for (const memberId of group ? [...new Set([group.hostId, ...group.members.map((member) => member.cabinetId)])] : []) {
        eur += one(memberId) ?? 0
      }
    }
    out.set(cabinet.id, eur)
  }
  return out
}
