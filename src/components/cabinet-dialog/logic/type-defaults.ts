import {
  DEFAULT_BOX_PARAMS, DEFAULT_HOOD_DIAMETER_MM, DEFAULT_HOOD_HEIGHT_MM, DEFAULT_HOOD_RECT_D_MM,
  DEFAULT_HOOD_RECT_W_MM, DEFAULT_KITCHEN_BASE_PARAMS, DEFAULT_KITCHEN_WALL_PARAMS, DEFAULT_NIGHTSTAND_PARAMS,
  DEFAULT_SECTION_PARAMS, DEFAULT_WARDROBE_PARAMS, defaultShelfFrontInset, defaultSlidingEdges,
} from '@/lib/cabinets'
import { DEFAULT_BED_PARAMS } from '@/lib/cabinets/bed'
import { DEFAULT_VANITY_PARAMS, vanityOpening } from '@/lib/cabinets/vanity'
import type { CabinetFields } from '@/components/cabinet-dialog/logic/fields'
import { partitionToUi } from '@/components/cabinet-dialog/logic/partitions'
import { emptyZoneUi } from '@/components/cabinet-dialog/logic/zones'

/** What the dialog starts from when another type is chosen. What a type does not name stays as it was. */
export function fieldsForType(typeId: string, now: CabinetFields): Partial<CabinetFields> {
  return { typeId, shelfFrontInset: String(defaultShelfFrontInset(typeId)), ...ownFields(typeId, now) }
}

function ownFields(typeId: string, now: CabinetFields): Partial<CabinetFields> {
  switch (typeId) {
    case 'kitchen-base':
      return { ...size(DEFAULT_KITCHEN_BASE_PARAMS), ...undivided(), hasBack: DEFAULT_KITCHEN_BASE_PARAMS.hasBack, topStyle: 'rails' }
    case 'kitchen-wall':
      return {
        ...size(DEFAULT_KITCHEN_WALL_PARAMS),
        ...empty(),
        hasBack: DEFAULT_KITCHEN_WALL_PARAMS.hasBack,
        hasHood: false,
        hoodShape: 'round',
        hoodDiameter: String(DEFAULT_HOOD_DIAMETER_MM),
        hoodRectW: String(DEFAULT_HOOD_RECT_W_MM),
        hoodRectD: String(DEFAULT_HOOD_RECT_D_MM),
        hoodHeight: String(DEFAULT_HOOD_HEIGHT_MM),
        hoodMotors: 1,
      }
    case 'nightstand':
      return { ...onPlinth(DEFAULT_NIGHTSTAND_PARAMS), legHeight: DEFAULT_NIGHTSTAND_PARAMS.legHeight }
    case 'section':
      return { ...onPlinth(DEFAULT_SECTION_PARAMS), partitions: [] }
    case 'wardrobe':
      return {
        ...onPlinth(DEFAULT_WARDROBE_PARAMS),
        partitions: [],
        doorCount: 2,
        doorStyle: 'sliding',
        depthMode: now.depthMode === 'no-doors' ? 'without-door' : now.depthMode,
      }
    case 'box':
      return {
        ...onPlinth(DEFAULT_BOX_PARAMS),
        legHeight: DEFAULT_BOX_PARAMS.legHeight,
        partitions: [],
        noBase: true,
        topOver: false,
        bottomOver: false,
        bottomRaise: '0',
        hangers: false,
      }
    case 'vanity': {
      const d = DEFAULT_VANITY_PARAMS
      return {
        ...onPlinth(d),
        legHeight: d.legHeight,
        hasBack: true,
        nailBack: d.nailBack,
        knee: d.knee,
        kneeWidth: String(d.kneeWidth),
        legSide: 'none',
        backRailHeight: String(d.backRailHeight),
        partitions: vanityOpening(d)?.dividers.map(partitionToUi) ?? [],
      }
    }
    case 'bed': {
      const d = DEFAULT_BED_PARAMS
      return {
        thickness: String(d.thickness),
        bedMattressLength: String(d.mattressLength),
        bedMattressWidth: String(d.mattressWidth),
        bedSideHeight: String(d.sideHeight),
        bedLift: false,
        bedLiftDampers: true,
        bedHeadboard: false,
        bedHeadboardHeight: String(d.headboardHeight),
        hasBack: false,
        shelfCount: 0,
        doorCount: 0,
        drawerFrontHeights: [],
      }
    }
    default:
      return {}
  }
}

function size(d: { width: number; height: number; depth: number; thickness: number }): Partial<CabinetFields> {
  return { width: String(d.width), height: String(d.height), depth: String(d.depth), thickness: String(d.thickness) }
}

/** No fixed shelves and rails, hinged doors with handles. */
function undivided(): Partial<CabinetFields> {
  return {
    fixedShelves: [],
    zoneUi: { bottom: emptyZoneUi(), middle: emptyZoneUi(), top: emptyZoneUi() },
    clothesRails: [],
    doorSpan: 'full',
    doorStyle: 'hinged',
    slidingEdges: defaultSlidingEdges(2),
    includeHandles: true,
  }
}

/** Also without movable shelves, doors and drawers. */
function empty(): Partial<CabinetFields> {
  return { ...undivided(), shelfCount: 0, movableShelves: [], doorCount: 0, drawerFrontHeights: [], cutFromOneBoard: false }
}

function onPlinth(
  d: Parameters<typeof size>[0] & { plinthCount: 1 | 2; plinthHeight: number },
): Partial<CabinetFields> {
  return {
    ...size(d),
    ...empty(),
    useLegs: false,
    plinthCount: d.plinthCount,
    plinthHeight: String(d.plinthHeight),
    topStyle: 'panel',
    hasBack: false,
  }
}
