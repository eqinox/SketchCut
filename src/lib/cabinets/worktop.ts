import { DEFAULT_HARDWARE_SETTINGS, type HardwareSettings } from '@/lib/settings'
import { formatMm } from '../utils'
import { pricedLine } from './hardware'
import { KITCHEN_BASE_JOINERY } from './joinery'
import { emptyLabor, type CabinetGeneratorResult, type CabinetTypeDefinition } from './types'

/**
 * A kitchen worktop laid over the base cabinets. It is kept in the project like a cabinet, so it
 * stands in the room, in the price, the shopping list and the client's link. It is bought ready
 * and paid by the metre: no boards are cut and no edge is counted for it.
 */
export const WORKTOP_TYPE_ID = 'worktop'

export function isWorktopType(typeId: string): boolean {
  return typeId === WORKTOP_TYPE_ID
}

export const WORKTOP_COLORS = [
  { name: 'Дъб', color: '#b98a56' },
  { name: 'Орех', color: '#6f4a2f' },
  { name: 'Бял', color: '#f1efea' },
  { name: 'Светъл камък', color: '#cfc9bf' },
  { name: 'Бетон', color: '#9a9a96' },
  { name: 'Графит', color: '#4a4c4f' },
  { name: 'Черен', color: '#1f2022' },
] as const

export type WorktopParams = {
  /** Length along the cabinets. */
  width: number
  /** Front to back. */
  depth: number
  /** Thickness. */
  height: number
  color: string
  /** The room pieces it lies on. It follows them when they are moved or changed. */
  over: string[]
}

export const DEFAULT_WORKTOP_PARAMS: WorktopParams = {
  width: 2000,
  depth: 600,
  height: 38,
  color: WORKTOP_COLORS[0].color,
  over: [],
}

export function parseWorktopParams(raw: Record<string, unknown>): WorktopParams {
  const d = DEFAULT_WORKTOP_PARAMS
  const num = (key: 'width' | 'depth' | 'height') => {
    const value = raw[key]
    return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : d[key]
  }
  return {
    width: num('width'),
    depth: num('depth'),
    height: num('height'),
    color: typeof raw.color === 'string' && /^#[0-9a-f]{6}$/i.test(raw.color) ? raw.color : d.color,
    over: Array.isArray(raw.over) ? raw.over.filter((id): id is string => typeof id === 'string') : [],
  }
}

function generateWorktop(raw: Record<string, unknown>, settings?: unknown): CabinetGeneratorResult {
  const hardware = (settings as { hardware?: HardwareSettings } | undefined)?.hardware ?? DEFAULT_HARDWARE_SETTINGS
  const p = parseWorktopParams(raw)
  const perMeter = hardware.worktopEurPerM
  const size = `${formatMm(p.width)} × ${formatMm(p.depth)} × ${formatMm(p.height)}`
  const line = pricedLine(
    {
      id: `worktop-${Math.round(p.width)}x${Math.round(p.depth)}x${Math.round(p.height)}`,
      name: `Кухненски плот ${size} мм`,
      unitPriceEur: Math.round((p.width / 1000) * perMeter * 100) / 100,
    },
    1,
  )
  // No price yet: the lists say so, instead of counting it as free.
  if (!(perMeter > 0)) delete line.unitPriceEur
  return {
    joinery: KITCHEN_BASE_JOINERY,
    labor: { ...emptyLabor(), assemblyMinutes: 0, assemblySteps: [] },
    hardware: [line],
    notes: ['Плотът се купува готов на метър. Не влиза в разкроя.'],
    panels: [],
  }
}

export const worktopType: CabinetTypeDefinition = {
  id: WORKTOP_TYPE_ID,
  name: 'Кухненски плот',
  category: 'kitchen-base',
  description: 'Плот върху долните кухненски шкафове. Купува се готов, на метър.',
  defaultParams: { ...DEFAULT_WORKTOP_PARAMS },
  generate: generateWorktop,
}
