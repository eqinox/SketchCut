import { DEFAULT_HARDWARE_SETTINGS, type HardwareSettings } from '@/lib/settings'
import { formatMm } from '../utils'
import { pricedLine } from './hardware'
import { KITCHEN_BASE_JOINERY } from './joinery'
import { itemName, itemSize, parseWorktopItems, type WorktopItem } from './worktop-items'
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

/** Until a colour is chosen: oak. */
export const DEFAULT_WORKTOP_COLOR = '#b98a56'

/** The splashback: a ready board on the wall, standing on the worktop. */
export const SPLASH_THICKNESS_MM = 10

/** Cut out of the splashback for a window or a socket: from its left end and up from the worktop. */
export type SplashCut = { x: number; up: number; w: number; h: number }

export type WorktopParams = {
  /** Length along the cabinets. */
  width: number
  /** Front to back. */
  depth: number
  /** Thickness. */
  height: number
  color: string
  /**
   * The colour's id, when it is one of the boards'. Worktops have decors of their own: for now they
   * borrow the boards', until the real ones are entered.
   */
  finishId: string
  /** Hobs and sinks. */
  items: WorktopItem[]
  /** A splashback behind it, up to the wall cabinets. */
  splash: boolean
  splashHeight: number
  /** Its own colour; '' is like the worktop. */
  splashFinishId: string
  splashColor: string
  /** How far it goes past the worktop's ends, in a corner. */
  splashLeft: number
  splashRight: number
  splashCuts: SplashCut[]
  /** The room pieces it lies on. It follows them when they are moved or changed. */
  over: string[]
}

export const DEFAULT_WORKTOP_PARAMS: WorktopParams = {
  width: 2000,
  depth: 635,
  height: 38,
  color: DEFAULT_WORKTOP_COLOR,
  finishId: '',
  items: [],
  splash: false,
  splashHeight: 600,
  splashFinishId: '',
  splashColor: '',
  splashLeft: 0,
  splashRight: 0,
  splashCuts: [],
  over: [],
}

export function parseWorktopParams(raw: Record<string, unknown>): WorktopParams {
  const d = DEFAULT_WORKTOP_PARAMS
  const num = (key: 'width' | 'depth' | 'height') => {
    const value = raw[key]
    return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : d[key]
  }
  const past = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0)
  return {
    width: num('width'),
    depth: num('depth'),
    height: num('height'),
    color: typeof raw.color === 'string' && /^#[0-9a-f]{6}$/i.test(raw.color) ? raw.color : d.color,
    finishId: typeof raw.finishId === 'string' ? raw.finishId : '',
    items: parseWorktopItems(raw.items),
    splash: raw.splash === true,
    splashHeight: typeof raw.splashHeight === 'number' && raw.splashHeight > 0 ? raw.splashHeight : d.splashHeight,
    splashFinishId: typeof raw.splashFinishId === 'string' ? raw.splashFinishId : '',
    splashColor: typeof raw.splashColor === 'string' && /^#[0-9a-f]{6}$/i.test(raw.splashColor) ? raw.splashColor : '',
    splashLeft: past(raw.splashLeft),
    splashRight: past(raw.splashRight),
    splashCuts: Array.isArray(raw.splashCuts)
      ? raw.splashCuts.flatMap((cut: unknown): SplashCut[] => {
          const src = (cut ?? {}) as Record<string, unknown>
          return [src.x, src.up, src.w, src.h].every((v) => typeof v === 'number' && Number.isFinite(v))
            ? [{ x: src.x as number, up: src.up as number, w: src.w as number, h: src.h as number }]
            : []
        })
      : [],
    over: Array.isArray(raw.over) ? raw.over.filter((id): id is string => typeof id === 'string') : [],
  }
}

/** The splashback's whole length, with what goes into the corners. */
export function splashLength(p: WorktopParams): number {
  return p.width + p.splashLeft + p.splashRight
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
  const lines = [line]
  if (p.splash) {
    const long = splashLength(p)
    const splash = pricedLine(
      {
        id: `splash-${Math.round(long)}x${Math.round(p.splashHeight)}`,
        name: `Гръб за кухня ${formatMm(long)} × ${formatMm(p.splashHeight)} × ${SPLASH_THICKNESS_MM} мм`,
        unitPriceEur: Math.round((long / 1000) * hardware.splashEurPerM * 100) / 100,
      },
      1,
    )
    if (!(hardware.splashEurPerM > 0)) delete splash.unitPriceEur
    lines.push(splash)
  }
  return {
    joinery: KITCHEN_BASE_JOINERY,
    labor: { ...emptyLabor(), assemblyMinutes: 0, assemblySteps: [] },
    hardware: lines,
    notes: [
      'Плотът се купува готов на метър. Не влиза в разкроя.',
      ...(p.splash ? ['Гърбът се купува готов на метър. Не влиза в разкроя.'] : []),
      ...(p.splash
        ? p.splashCuts.map((cut) => `Изрез в гърба: ${formatMm(cut.w)} × ${formatMm(cut.h)} мм, на ${formatMm(cut.x)} мм от левия му край и ${formatMm(cut.up)} мм над плота.`)
        : []),
      ...p.items.map((item) => {
        const size = itemSize(item)
        return `${itemName(item)}: ${formatMm(size.w)} × ${formatMm(size.d)} мм, средата е на ${formatMm(item.at)} мм от левия край. Не е в цената.`
      }),
    ],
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
