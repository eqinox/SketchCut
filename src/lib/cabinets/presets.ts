import { getCabinetType } from './catalog'
import { cabinetZones, evenDrawerFronts } from './resize'
import { DEFAULT_VANITY_PARAMS, mergeKneePartitions, vanityOpening } from './vanity'
import { EMPTY_ZONE_FITTINGS } from './zones'

/** A ready cabinet for the strip in „Проектиране“: dragged into the room, then resized. */
export type CabinetPreset = { id: string; name: string; group: string; typeId: string; params: Record<string, unknown> }

function preset(id: string, name: string, group: string, typeId: string, own: Record<string, unknown>, drawers = 0): CabinetPreset {
  const params: Record<string, unknown> = { ...structuredClone(getCabinetType(typeId)!.defaultParams), ...own }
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

let made: CabinetPreset[] | null = null

/** Every one is an ordinary cabinet of its type, with a usual size and fronts. */
export function cabinetPresets(): CabinetPreset[] {
  made ??= [
    preset('base-2d', 'Долен, 2 врати', 'Кухня', 'kitchen-base', { width: 800, doorCount: 2, shelfCount: 1 }),
    preset('base-1d', 'Долен, 1 врата', 'Кухня', 'kitchen-base', { width: 400, doorCount: 1, shelfCount: 1 }),
    preset('base-3dr', 'Долен, 3 чекмеджета', 'Кухня', 'kitchen-base', { width: 600 }, 3),
    preset('base-sink', 'Долен за мивка', 'Кухня', 'kitchen-base', { width: 800, doorCount: 2, hasBack: false }),
    preset('wall-2d', 'Горен, 2 врати', 'Кухня', 'kitchen-wall', { width: 800, doorCount: 2, shelfCount: 2 }),
    preset('wall-1d', 'Горен, 1 врата', 'Кухня', 'kitchen-wall', { width: 400, doorCount: 1, shelfCount: 2 }),
    preset('night', 'Нощно шкафче', 'Спалня', 'nightstand', {}, 2),
    preset('chest', 'Скрин, 4 чекмеджета', 'Спалня', 'nightstand', { width: 800, height: 900, hasBack: true }, 4),
    vanityWithDrawers(),
    preset('bed', 'Легло', 'Спалня', 'bed', { headboard: true }),
    preset('wardrobe', 'Гардероб с плъзгащи врати', 'Гардероби и шкафове', 'wardrobe', {}),
    preset('section', 'Секция, 2 врати', 'Гардероби и шкафове', 'section', { height: 2000, doorCount: 2, shelfCount: 4, hasBack: true }),
    preset('shelves', 'Етажерка', 'Гардероби и шкафове', 'section', { height: 1800, depth: 300, shelfCount: 4, hasBack: true }),
    preset('box', 'Кутия', 'Гардероби и шкафове', 'box', {}),
  ]
  return made
}
