import { useEdits } from '@/components/settings/use-edits'
import { type AssemblyTimeSettings, DEFAULT_ASSEMBLY_TIME_SETTINGS, normalizeAxisLimits } from '@/lib/assembly-time'

const AXES = ['width', 'height', 'depth'] as const
export type Axis = (typeof AXES)[number]

export function useTimes(settings: AssemblyTimeSettings) {
  const edits = useEdits(settings, (_name, standard) => standard, DEFAULT_ASSEMBLY_TIME_SETTINGS)
  /** With „среден“ always over „малък“. */
  const sizeLimits = Object.assign(
    {},
    ...AXES.map((axis) => {
      const { smallMaxMm, mediumMaxMm } = normalizeAxisLimits(edits.number(`${axis}SmallMaxMm`), edits.number(`${axis}MediumMaxMm`))
      return { [`${axis}SmallMaxMm`]: smallMaxMm, [`${axis}MediumMaxMm`]: mediumMaxMm }
    }),
  ) as Partial<AssemblyTimeSettings>
  return { ...edits, sizeLimits, result: (): AssemblyTimeSettings => ({ ...edits.result(), ...sizeLimits }) }
}
export type Times = ReturnType<typeof useTimes>
