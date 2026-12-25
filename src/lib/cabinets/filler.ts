import { DEFAULT_ASSEMBLY_TIME_SETTINGS, type AssemblyStep, type AssemblyTimeSettings } from '@/lib/assembly-time'
import { formatMm } from '../utils'
import { KITCHEN_BASE_JOINERY } from './joinery'
import { DEFAULT_PANEL_THICKNESS, edges, emptyLabor, type CabinetGeneratorResult, type CabinetTypeDefinition } from './types'

/**
 * A standing board between a cabinet and the wall, level with the doors: it keeps the cabinet away
 * from the wall, so its doors open past a window sill. Made in the room, for one side of a cabinet.
 */
export const FILLER_TYPE_ID = 'filler'

export function isFillerType(typeId: string): boolean {
  return typeId === FILLER_TYPE_ID
}

export const FILLER_WIDTHS_MM = [100, 110, 120] as const
export const FILLER_LIMITS_MM = { min: 30, max: 400 }
/** From the door beside it to the board. */
const GAP_MM = 2
const EDGE_MM = 2

export type FillerSide = 'left' | 'right'

export type FillerParams = {
  /** From the cabinet to the wall. */
  width: number
  height: number
  /** As deep as the cabinet: nothing else can stand behind the board. */
  depth: number
  thickness: number
  /** The room piece it belongs to: the lowest one of a column. */
  by: string
  side: FillerSide
}

export const DEFAULT_FILLER_PARAMS: FillerParams = { width: FILLER_WIDTHS_MM[0], height: 720, depth: 560, thickness: DEFAULT_PANEL_THICKNESS, by: '', side: 'left' }

export function parseFillerParams(raw: Record<string, unknown>): FillerParams {
  const d = DEFAULT_FILLER_PARAMS
  const num = (key: 'width' | 'height' | 'depth' | 'thickness') => {
    const value = raw[key]
    return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : d[key]
  }
  return {
    width: num('width'),
    height: num('height'),
    depth: num('depth'),
    thickness: num('thickness'),
    by: typeof raw.by === 'string' ? raw.by : '',
    side: raw.side === 'right' ? 'right' : 'left',
  }
}

/** The finished board. */
export function fillerBoard(p: FillerParams): { width: number; height: number } {
  return { width: p.width - GAP_MM, height: p.height }
}

function generateFiller(raw: Record<string, unknown>, settings?: unknown): CabinetGeneratorResult {
  const time = (settings as { assemblyTime?: AssemblyTimeSettings } | undefined)?.assemblyTime ?? DEFAULT_ASSEMBLY_TIME_SETTINGS
  const p = parseFillerParams(raw)
  const board = fillerBoard(p)
  const minutes = time.installFillerMinutes ?? DEFAULT_ASSEMBLY_TIME_SETTINGS.installFillerMinutes
  const steps: AssemblyStep[] =
    minutes > 0
      ? [{ id: 'filler', label: 'Слагане на парчето до стената', minutes, quantity: 1, unitOne: 'парче', unitMany: 'парчета', hint: 'нагласява се по стената и се хваща за страницата на шкафа' }]
      : []
  return {
    joinery: KITCHEN_BASE_JOINERY,
    labor: { ...emptyLabor(), assemblyMinutes: minutes, assemblySteps: steps },
    hardware: [],
    notes: [`Парче до стената: ${formatMm(board.width)} × ${formatMm(board.height)} мм готово. Наравно с вратите, в техния цвят.`],
    panels: [
      {
        role: 'side',
        name: 'Парче до стената',
        width: board.width - EDGE_MM,
        height: board.height - 2 * EDGE_MM,
        quantity: 1,
        canRotate: false,
        // The long side at the wall is cut to it on the spot.
        edges: edges({ top: true, bottom: true, [p.side === 'left' ? 'right' : 'left']: true }, 'mm2'),
        note: 'Кант 2 мм: горна, долна и страната към шкафа. Към стената е без кант, за да се нагласи по нея. Размерът е за рязане (без канта).',
        pieceKeys: ['filler'],
      },
    ],
  }
}

export const fillerType: CabinetTypeDefinition = {
  id: FILLER_TYPE_ID,
  name: 'Парче до стената',
  category: 'kitchen-base',
  description: 'Изправено парче между шкафа и стената, наравно с вратите.',
  defaultParams: { ...DEFAULT_FILLER_PARAMS },
  generate: generateFiller,
}
