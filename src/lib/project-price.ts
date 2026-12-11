import {
  explainCabinetsPrice,
  generateCabinet,
  getCabinetType,
  repriceShelfPins,
  scaleCabinetResult,
  shelfPinSpots,
  type CabinetInstance,
} from '@/lib/cabinets'
import { isCombinationType, paramsWithSpanHinges } from '@/lib/cabinets/compose'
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
): { totalEur: number; depositEur: number; laborMinutes: number } | null {
  // Shelf pins at a spot an earlier cabinet already marked go quicker.
  const known = new Set<string>()
  const rows = cabinets.flatMap((cabinet) => {
    try {
      const result = repriceShelfPins(
        scaleCabinetResult(generateCabinet(cabinet.typeId, paramsWithSpanHinges(cabinet, cabinets), settings, cabinets), cabinet.quantity),
        known,
      )
      for (const key of shelfPinSpots(result)) known.add(key)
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
  return { totalEur: quote.totalEur, depositEur: quote.depositEur, laborMinutes: quote.laborMinutes }
}
