import { getCabinetType } from './catalog'
import { BOTTLE_CABINET_WIDTH_MM } from './kitchen-base'
import { DISHWASHER_TYPE_ID } from './dishwasher'
import { cabinetZones, evenDrawerFronts } from './resize'
import { DEFAULT_VANITY_PARAMS, mergeKneePartitions, vanityOpening } from './vanity'
import { EMPTY_ZONE_FITTINGS } from './zones'

/** A ready cabinet for the strip in „Проектиране“: dragged into the room, then resized. */
export type CabinetPreset = {
  id: string
  name: string
  group: string
  typeId: string
  params: Record<string, unknown>
  /** A column: this cabinet stands on the first one and moves with it. */
  above?: { typeId: string; params: Record<string, unknown> }
}

/** How the kitchen is made. `base` (with the legs) and `wallTop` are from the floor. */
export type KitchenHeights = { base: number; baseDepth: number; wallTop: number; wallHeight: number; wallDepth: number }

const LEGS_MM = 100
/** The column's lower cabinet is lower by one board: the bottom of the upper one evens it with the others. */
export const COLUMN_LOWER_BY_MM = 18
/** The openings built-in appliances are made for. */
const OVEN_NICHE_MM = 600
const MICROWAVE_NICHE_MM = 380
/** A standing washing machine is 850 high and 600 wide: with a little room around it. */
const WASHER_SPACE_MM = { height: 860, width: 640 }
const LEAST_CUPBOARD_MM = 150

function preset(id: string, name: string, group: string, typeId: string, own: Record<string, unknown>, drawers = 0): CabinetPreset {
  const params: Record<string, unknown> = { ...structuredClone(getCabinetType(typeId)!.defaultParams), ...(group === 'Кухня' ? { depthMode: 'without-door' } : {}), ...own }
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

/** A box with open places for appliances from the bottom up, and a cupboard with doors over them. */
function applianceBox(own: Record<string, unknown>, clear: number, places: number[], cupboard: Record<string, unknown>) {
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
  const top = cabinetZones('box', params).at(-1)
  if (top) params.zones = { [top]: { ...EMPTY_ZONE_FITTINGS, ...cupboard } }
  return params
}

/** A base cabinet with a shelf, and on it a box for the oven and the microwave up to the wall cabinets' top. */
function ovenColumn({ base, baseDepth: depth, wallTop }: KitchenHeights): CabinetPreset {
  const lower = base - COLUMN_LOWER_BY_MM
  const height = wallTop - lower
  return {
    ...preset('column-oven', 'Колона за фурна и микровълнова', 'Кухня', 'kitchen-base', { width: 600, depth, height: lower - LEGS_MM, doorCount: 1, shelfCount: 1 }),
    above: {
      typeId: 'box',
      params: applianceBox({ width: 600, depth, height }, height - 36, [OVEN_NICHE_MM, MICROWAVE_NICHE_MM], { doorCount: 1 }),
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
  return { id: 'column-washer', name: 'Колона с място за пералня', group: 'Кухня', typeId: 'box', params }
}

const made = new Map<string, CabinetPreset[]>()

/** Every one is an ordinary cabinet of its type, with a usual size and fronts. */
export function cabinetPresets(heights: KitchenHeights): CabinetPreset[] {
  const key = [heights.base, heights.baseDepth, heights.wallTop, heights.wallHeight, heights.wallDepth].join('|')
  const ready = made.get(key) ?? makePresets(heights)
  made.set(key, ready)
  return ready
}

function makePresets(heights: KitchenHeights): CabinetPreset[] {
  const height = heights.base - LEGS_MM
  const depth = heights.baseDepth
  const wall = { height: heights.wallHeight, depth: heights.wallDepth }
  return [
    preset('base-2d', 'Долен, 2 врати', 'Кухня', 'kitchen-base', { width: 800, height, depth, doorCount: 2, shelfCount: 1 }),
    preset('base-1d', 'Долен, 1 врата', 'Кухня', 'kitchen-base', { width: 400, height, depth, doorCount: 1, shelfCount: 1 }),
    preset('base-3dr', 'Долен, 3 чекмеджета', 'Кухня', 'kitchen-base', { width: 600, height, depth }, 3),
    preset('base-sink', 'Долен за мивка', 'Кухня', 'kitchen-base', { width: 800, height, depth, doorCount: 2, hasBack: false }),
    preset('base-bottles', 'Шкаф за бутилки', 'Кухня', 'kitchen-base', { width: BOTTLE_CABINET_WIDTH_MM, height, depth, doorCount: 1, bottlePullout: true }),
    preset('dishwasher', 'Миялна, невградена', 'Кухня', DISHWASHER_TYPE_ID, { height: heights.base, depth }),
    preset('dishwasher-in', 'Миялна за вграждане', 'Кухня', DISHWASHER_TYPE_ID, { height: heights.base, depth, builtIn: true }),
    ovenColumn(heights),
    washerColumn(heights),
    preset('wall-2d', 'Горен, 2 врати', 'Кухня', 'kitchen-wall', { ...wall, width: 800, doorCount: 2, shelfCount: 2 }),
    preset('wall-1d', 'Горен, 1 врата', 'Кухня', 'kitchen-wall', { ...wall, width: 400, doorCount: 1, shelfCount: 2 }),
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
