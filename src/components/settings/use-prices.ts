import { useEdits } from '@/components/settings/use-edits'
import { DEFAULT_HARDWARE_SETTINGS, type HardwareSettings } from '@/lib/settings'

/** 0 is a price too: „още не съм я написал“ or „не я смятай“. The others go back to the standard price. */
const MAY_BE_ZERO: ReadonlySet<string> = new Set<keyof HardwareSettings>([
  'worktopEurPerM', 'splashEurPerM', 'bedSlatFrameEur', 'bedLiftMechanismEur', 'bottlePulloutEur',
  'mirrorEurPerM2', 'mirrorEdgeEurPerM', 'mirrorSiliconeEur', 'ledStripEurPerM', 'ledProfileEurPerM', 'ledDriverEur', 'ledSwitchEur',
])

const whenEmpty = (name: string, standard: number, saved: number) => {
  if (MAY_BE_ZERO.has(name)) return 0
  // The profiles are a list of their own: an empty price stays what it was.
  return name.includes('Skus.') ? saved : standard
}

export const usePrices = (settings: HardwareSettings) => useEdits(settings, whenEmpty, DEFAULT_HARDWARE_SETTINGS)
export type Prices = ReturnType<typeof usePrices>
