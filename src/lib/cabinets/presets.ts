import { getCabinetType } from './catalog'
import { BOTTLE_CABINET_WIDTH_MM } from './kitchen-base'
import type { MirrorHalo } from './mirror'
import { builtInHoodHole, DEFAULT_HOOD_HEIGHT_MM } from './kitchen-wall'
import { frontDoorOverhang } from './types'
import { DISHWASHER_TYPE_ID } from './dishwasher'
import { FRIDGE_TYPE_ID } from './fridge'
import type { ApplianceKind } from './appliances'
import { appliancePlace, cabinetError, cabinetZones, evenDrawerFronts, zoneDrawerFronts } from './resize'
import { DEFAULT_VANITY_PARAMS, mergeKneePartitions, vanityOpening } from './vanity'
import { EMPTY_ZONE_FITTINGS } from './zones'

/** The parts of the strip, in the order they are shown. */
export type PresetGroup = 'Долни' | 'Горни' | 'Горен и долен' | 'Спалня' | 'Гардероби и шкафове'
const KITCHEN_GROUPS: ReadonlySet<PresetGroup> = new Set(['Долни', 'Горни', 'Горен и долен'])

/** A ready cabinet for the strip in „Проектиране“: dragged into the room, then resized. */
export type CabinetPreset = {
  id: string
  name: string
  group: PresetGroup
  typeId: string
  params: Record<string, unknown>
  /** A column: this cabinet stands on the first one and moves with it. */
  above?: { typeId: string; params: Record<string, unknown> }
}

/** How the kitchen is made. `base` (with the legs) and `wallTop` are from the floor. `hoodDepth` and `led`: of the hood and the light already in the room. */
export type KitchenHeights = { base: number; baseDepth: number; wallTop: number; wallHeight: number; wallDepth: number; hoodDepth?: number; led?: MirrorHalo }

const LEGS_MM = 100
/** The column's lower cabinet is lower by one board: the bottom of the upper one evens it with the others. */
export const COLUMN_LOWER_BY_MM = 18
/** The openings built-in appliances are made for. */
const OVEN_NICHE_MM = 600
const MICROWAVE_NICHE_MM = 380
/** Under a worktop the oven's place is only as high as the oven. */
const OVEN_UNDER_WORKTOP_MM = 597
/** A standing washing machine is 850 high and 600 wide: with a little room around it. */
const WASHER_SPACE_MM = { height: 860, width: 640 }
const LEAST_CUPBOARD_MM = 150
/** The place of a fridge 178 high, the usual one for building in. */
const FRIDGE_NICHE_MM = 1785

function preset(id: string, name: string, group: PresetGroup, typeId: string, own: Record<string, unknown>, drawers = 0): CabinetPreset {
  const params: Record<string, unknown> = { ...structuredClone(getCabinetType(typeId)!.defaultParams), ...(KITCHEN_GROUPS.has(group) ? { depthMode: 'without-door' } : {}), ...own }
  if (drawers > 0) params.drawerFrontHeights = evenDrawerFronts(typeId, params, drawers)
  return { id, name, group, typeId, params }
}

/** The knee opening on the right and a pedestal with drawers on the left. */
function vanityWithDrawers(): CabinetPreset {
  const own = { ...DEFAULT_VANITY_PARAMS, width: 1200, knee: 'right' as const, kneeWidth: 700 }
  const made = preset('vanity', 'Тоалетка с чекмеджета', 'Спалня', 'vanity', {
    width: own.width,
    knee: own.knee,
    kneeWidth: own.kneeWidth,
    partitions: mergeKneePartitions([], vanityOpening(own)?.dividers ?? []),
    doorSpan: 'zones',
  })
  const fronts = evenDrawerFronts('vanity', made.params, 3)
  made.params.zones = { [cabinetZones('vanity', made.params)[0]!]: { ...EMPTY_ZONE_FITTINGS, drawerFrontHeights: fronts } }
  return made
}

/** Fixed shelves with this much clear height under each, from the bottom up. */
function shelvesOver(openings: number[], thickness: number) {
  let at = 0
  return openings.map((mm) => {
    const offsetMm = at + mm
    at = offsetMm + thickness
    return { from: 'bottom' as const, fromFace: 'top' as const, toFace: 'bottom' as const, offsetMm }
  })
}

/** A box with open places for appliances from the bottom up, and a cupboard with doors over them. `inside` stand in the places. */
function applianceBox(own: Record<string, unknown>, clear: number, places: number[], cupboard: Record<string, unknown>, inside: ApplianceKind[] = []) {
  const thickness = 18
  const used = [...places]
  // In a low room the upper places are left out, so a cupboard still fits.
  while (used.length > 0 && clear - used.reduce((sum, mm) => sum + mm + thickness, 0) < LEAST_CUPBOARD_MM) used.pop()
  const params: Record<string, unknown> = {
    ...structuredClone(getCabinetType('box')!.defaultParams),
    // The depth given is that of the base cabinets' sides: the doors stand in front of them.
    depthMode: 'without-door',
    pullPlace: 'side-upright',
    hasBack: false,
    doorSpan: 'zones',
    fixedShelves: shelvesOver(used, thickness),
    ...own,
  }
  const zones = cabinetZones('box', params)
  const top = zones.at(-1)
  if (top) params.zones = { [top]: { ...EMPTY_ZONE_FITTINGS, ...cupboard } }
  if (inside.length > 0) params.appliances = Object.fromEntries(inside.slice(0, used.length).map((kind, i) => [zones[i]!, kind]))
  return params
}

/** A base cabinet with a shelf, and on it a box for the oven and the microwave up to the wall cabinets' top. */
function ovenColumn({ base, baseDepth: depth, wallTop }: KitchenHeights): CabinetPreset {
  const lower = base - COLUMN_LOWER_BY_MM
  const height = wallTop - lower
  return {
    ...preset('column-oven', 'Колона за фурна и микровълнова', 'Горен и долен', 'kitchen-base', { width: 600, depth, height: lower - LEGS_MM, doorCount: 1, shelfCount: 1 }),
    above: {
      typeId: 'box',
      params: applianceBox({ width: 600, depth, height }, height - 36, [OVEN_NICHE_MM, MICROWAVE_NICHE_MM], { doorCount: 1 }, ['oven', 'microwave']),
    },
  }
}

/** The machine stands on the floor between the sides, so they go in one piece from the floor to the top. */
function washerColumn({ base, baseDepth: depth, wallTop }: KitchenHeights): CabinetPreset {
  const under = Math.max(base - COLUMN_LOWER_BY_MM, WASHER_SPACE_MM.height)
  const params = applianceBox(
    { width: WASHER_SPACE_MM.width, depth, height: wallTop, bottomRaise: under },
    wallTop - under - 36,
    [MICROWAVE_NICHE_MM],
    { doorCount: 2, shelfCount: 1 },
  )
  return { id: 'column-washer', name: 'Колона с място за пералня', group: 'Горен и долен', typeId: 'box', params }
}

/** An oven under the worktop: it stands on a shelf, and what is left under it is a low drawer. */
function ovenBase(height: number, depth: number): CabinetPreset {
  const own = preset('base-oven', 'Долен за фурна', 'Долни', 'kitchen-base', { width: 600, height, depth, hasBack: false, doorSpan: 'zones' })
  const clear = appliancePlace('kitchen-base', own.params)[0]?.h ?? 0
  const under = clear - OVEN_UNDER_WORKTOP_MM - 18
  if (under < 20) {
    own.params.appliances = { [cabinetZones('kitchen-base', own.params)[0]!]: 'oven' }
    return own
  }
  own.params.fixedShelves = shelvesOver([under], 18)
  const [low, high] = cabinetZones('kitchen-base', own.params)
  own.params.appliances = { [high!]: 'oven' }
  const drawer = { ...own.params, zones: { [low!]: { ...EMPTY_ZONE_FITTINGS, drawerFrontHeights: zoneDrawerFronts('kitchen-base', own.params, low!, 1) } } }
  if (!cabinetError('kitchen-base', drawer)) own.params = drawer
  return own
}

/** A cupboard from the floor up with a fridge behind its long door, and doors over it. Null in a low room. */
function fridgeColumn({ baseDepth: depth, wallTop }: KitchenHeights): CabinetPreset | null {
  const clear = wallTop - LEGS_MM - 36
  if (clear < FRIDGE_NICHE_MM + 18 + LEAST_CUPBOARD_MM) return null
  const params = applianceBox({ width: 600, depth, height: wallTop, bottomRaise: LEGS_MM }, clear, [FRIDGE_NICHE_MM], { doorCount: 1 }, ['fridge'])
  const low = cabinetZones('box', params)[0]!
  params.zones = { ...(params.zones as object), [low]: { ...EMPTY_ZONE_FITTINGS, doorCount: 1 } }
  return { id: 'column-fridge', name: 'Колона с вграден хладилник', group: 'Горен и долен', typeId: 'box', params }
}

const made = new Map<string, CabinetPreset[]>()

/** Every one is an ordinary cabinet of its type, with a usual size and fronts. */
export function cabinetPresets(heights: KitchenHeights): CabinetPreset[] {
  const key = [heights.base, heights.baseDepth, heights.wallTop, heights.wallHeight, heights.wallDepth, heights.hoodDepth, heights.led].join('|')
  const ready = made.get(key) ?? makePresets(heights)
  made.set(key, ready)
  return ready
}

function makePresets(heights: KitchenHeights): CabinetPreset[] {
  const height = heights.base - LEGS_MM
  const depth = heights.baseDepth
  // The hood says how deep the wall cabinets are: with one in the room all the new ones are like it.
  const wall = { height: heights.wallHeight, depth: heights.hoodDepth ? heights.hoodDepth - frontDoorOverhang(18) : heights.wallDepth, ...(heights.led ? { led: heights.led, ledPower: false } : {}) }
  const withFridge = fridgeColumn(heights)
  const underHood = { ...wall, height: Math.max(200, wall.height - DEFAULT_HOOD_HEIGHT_MM) }
  return [
    preset('base-2d', 'Долен, 2 врати', 'Долни', 'kitchen-base', { width: 800, height, depth, doorCount: 2, shelfCount: 1 }),
    preset('base-1d', 'Долен, 1 врата', 'Долни', 'kitchen-base', { width: 400, height, depth, doorCount: 1, shelfCount: 1 }),
    preset('base-3dr', 'Долен, 3 чекмеджета', 'Долни', 'kitchen-base', { width: 600, height, depth }, 3),
    preset('base-sink', 'Долен за мивка', 'Долни', 'kitchen-base', { width: 800, height, depth, doorCount: 2, hasBack: false }),
    preset('base-bottles', 'Шкаф за бутилки', 'Долни', 'kitchen-base', { width: BOTTLE_CABINET_WIDTH_MM, height, depth, doorCount: 1, bottlePullout: true }),
    ovenBase(height, depth),
    preset('dishwasher', 'Миялна, невградена', 'Долни', DISHWASHER_TYPE_ID, { height: heights.base, depth }),
    preset('dishwasher-in', 'Миялна за вграждане', 'Долни', DISHWASHER_TYPE_ID, { height: heights.base, depth, builtIn: true }),
    preset('fridge', 'Хладилник', 'Долни', FRIDGE_TYPE_ID, {}),
    preset('wall-2d', 'Горен, 2 врати', 'Горни', 'kitchen-wall', { ...wall, width: 800, doorCount: 2, shelfCount: 2 }),
    preset('wall-1d', 'Горен, 1 врата', 'Горни', 'kitchen-wall', { ...wall, width: 400, doorCount: 1, shelfCount: 2 }),
    // Shorter by the hood, so the hood ends level with the other wall cabinets.
    preset('wall-hood', 'Горен с абсорбатор', 'Горни', 'kitchen-wall', { ...underHood, width: 600, doorCount: 2, shelfCount: 2, hasHood: true }),
    preset('wall-hood-in', 'Горен с вграден абсорбатор', 'Горни', 'kitchen-wall', { ...wall, width: 600, doorCount: 2, shelfCount: 2, hasHood: true, hoodShape: 'rect', ...builtInHoodHole({ width: 600, depth: wall.depth, thickness: 18 }) }),
    ovenColumn(heights),
    washerColumn(heights),
    ...(withFridge ? [withFridge] : []),
    preset('night', 'Нощно шкафче', 'Спалня', 'nightstand', {}, 2),
    preset('chest', 'Скрин, 4 чекмеджета', 'Спалня', 'nightstand', { width: 800, height: 900, hasBack: true }, 4),
    vanityWithDrawers(),
    preset('bed', 'Легло', 'Спалня', 'bed', { headboard: true }),
    preset('wardrobe', 'Гардероб с плъзгащи врати', 'Гардероби и шкафове', 'wardrobe', {}),
    preset('section', 'Секция, 2 врати', 'Гардероби и шкафове', 'section', { height: 2000, doorCount: 2, shelfCount: 4, hasBack: true }),
    preset('shelves', 'Етажерка', 'Гардероби и шкафове', 'section', { height: 1800, depth: 300, shelfCount: 4, hasBack: true }),
    preset('box', 'Кутия', 'Гардероби и шкафове', 'box', {}),
  ]
}
