import type { Dispatch, SetStateAction } from 'react'
import { type DrawerMeasureLevel, parseDrawerMeasureLevel } from '@/lib/assembly-time'
import { parsePieceFinishes } from '@/lib/board-finishes'
import {
  type CabinetInstance, type CabinetPartColors, type CabinetTopStyle, DEFAULT_KITCHEN_BASE_PARAMS,
  DEFAULT_KITCHEN_WALL_PARAMS, DEFAULT_NIGHTSTAND_PARAMS, DEFAULT_PART_COLORS, type DoorCount, type DoorSpan,
  type DoorStyle, type HoodShape, kitchenBaseDoorTopGap, parseBoxParams, parseBoxTopStyle, parseDimFontScale,
  parseDoorStyle, parseKitchenBaseParams, parseKitchenTopStyle, parseKitchenWallParams, parseNightstandParams,
  parseSectionParams, parseSlideKind, parseSlidingEdges, parseWardrobeParams, shelfFrontInsetMm, type SlideKind,
  type SlidingDoorEdges, threeDoorSlidingEdges,
} from '@/lib/cabinets'
import { parseAppliances } from '@/lib/cabinets/appliances'
import { DEFAULT_BED_PARAMS, parseBedParams } from '@/lib/cabinets/bed'
import { type DoorHinges, parseDoorHinges } from '@/lib/cabinets/door-hinges'
import type { Duct } from '@/lib/cabinets/duct'
import { isPlinthBoxType } from '@/lib/cabinets/interior'
import { type MirrorHalo, type MirrorSpec, parseMirrorSpec } from '@/lib/cabinets/mirror'
import { parsePullPlace, type PullPlace, type PullSku } from '@/lib/cabinets/pulls'
import { parseShelfPinColor, type ShelfPinColorId } from '@/lib/cabinets/shelf-pins'
import { DEFAULT_VANITY_PARAMS, parseVanityParams, type VanityKnee, type VanityLegSide } from '@/lib/cabinets/vanity'
import type { SlidingTrackColor } from '@/lib/sliding-hardware'
import { fixedShelfToUi, type FixedShelfUi } from '@/components/cabinet-dialog/logic/fixed-shelves'
import { type MovableShelfUi, movableToUi } from '@/components/cabinet-dialog/logic/movable-shelves'
import { partitionToUi, type PartitionUi } from '@/components/cabinet-dialog/logic/partitions'
import { type ClothesRailUi, newClothesRail, railToUi } from '@/components/cabinet-dialog/logic/rails'
import { type ZoneUi, zoneUiFromFittings } from '@/components/cabinet-dialog/logic/zones'

/**
 * Everything that can be typed or chosen for a cabinet in the dialog. Sizes are kept as typed (text),
 * `cabinetParams` turns them into the cabinet's settings.
 *
 * A new option needs: a line here, one in `initialFields`, one in `build-params.ts` and its control
 * in a section. Its setter is ready by itself: `width` → `setWidth`.
 */
export type CabinetFields = {
  typeId: string
  quantity: string

  width: string
  height: string
  depth: string
  depthMode: 'without-door' | 'with-door' | 'no-doors'
  thickness: string

  // What stands under it.
  legHeight: number
  useLegs: boolean
  plinthCount: 1 | 2
  plinthHeight: string

  // The top, the back and the shelves.
  topStyle: CabinetTopStyle
  hasBack: boolean
  nailBack: boolean
  shelfCount: number
  movableShelves: MovableShelfUi[]
  shelfFrontInset: string
  shelfPinColorId: ShelfPinColorId
  clothesRails: ClothesRailUi[]

  // How it is divided, and what is in each opening.
  fixedShelves: FixedShelfUi[]
  partitions: PartitionUi[]
  zoneUi: Record<string, ZoneUi>

  // Doors.
  doorCount: DoorCount
  doorSpan: DoorSpan
  doorStyle: DoorStyle
  externalDoors: boolean
  innerDoors: boolean
  doorMirror: MirrorSpec
  doorHinges: DoorHinges
  /** This cabinet's own hinges; empty keeps the choice in Настройки. */
  hingeKind: '' | 'soft' | 'normal'
  includeHandles: boolean
  handleSku: PullSku
  pullPlace: PullPlace | undefined
  handleOverrides: Record<string, PullSku>

  // Sliding doors.
  slidingDoorCount: 2 | 3
  slidingBayMode: 'equal' | 'custom'
  slidingEdges: SlidingDoorEdges[]
  slidingUpperTrackColor: SlidingTrackColor
  slidingLowerTrackColor: SlidingTrackColor
  slidingHandleSkuId: string
  slidingCapSkuId: string
  slidingSoftCloseLeft: string
  slidingSoftCloseRight: string

  // Drawers.
  drawerFrontHeights: string[]
  innerDrawerFronts: boolean
  /** Empty: the app decides (35 mm behind doors when the drawers have handles). */
  innerDrawerSetback: string
  cutFromOneBoard: boolean
  /**
   * Fronts the person fixed (by typing a height, or with the lock): „Разпредели поравно“ and adding or
   * removing a drawer keep them and share the rest of the opening among the others. Rows, by 'full' or
   * the opening's id. Only while the dialog is open.
   */
  drawerLocks: Record<string, number[]>
  slideKind: SlideKind
  slideLength: number
  /** How hard it is to measure where the drawer fronts come: sets the time for marking the slides. */
  drawerMeasureLevel: DrawerMeasureLevel

  appliances: ReturnType<typeof parseAppliances>

  // Долен кухненски шкаф.
  bottlePullout: boolean
  doorTopGap: number

  // Горен кухненски шкаф.
  hasHood: boolean
  hoodShape: HoodShape
  hoodDiameter: string
  hoodRectW: string
  hoodRectD: string
  hoodHeight: string
  hoodMotors: 1 | 2
  led: MirrorHalo | null
  ledPower: boolean
  /** A hood's pipe is laid from the room: kept here as it is, or dropped together with its own hood. */
  laidDuct: { duct: Duct | null; own: boolean }

  // Тоалетка.
  knee: VanityKnee
  kneeWidth: string
  legSide: VanityLegSide
  backRailHeight: string
  boardMirror: MirrorSpec

  // Кутия.
  /** No plinth and no legs, the bottom on the floor. */
  noBase: boolean
  topOver: boolean
  bottomOver: boolean
  bottomRaise: string
  hangers: boolean

  // Легло.
  bedMattressLength: string
  bedMattressWidth: string
  bedSideHeight: string
  bedLift: boolean
  bedLiftDampers: boolean
  bedHeadboard: boolean
  bedHeadboardHeight: string

  // Colours, and the size of the numbers on the drawing.
  colors: CabinetPartColors
  pieceFinishes: Record<string, string>
  carcassFinishId: string
  frontFinishId: string
  dimFontScale: number
}

/** `setWidth`, `setDoorCount`…: one for each field, used like the setter of `useState`. */
export type FieldSetters = {
  [K in keyof CabinetFields as `set${Capitalize<K>}`]: Dispatch<SetStateAction<CabinetFields[K]>>
}

export function fieldSetters(change: Dispatch<SetStateAction<CabinetFields>>): FieldSetters {
  const setter = (key: string) => (next: unknown) =>
    change((all) => {
      const was = (all as Record<string, unknown>)[key]
      const value = typeof next === 'function' ? (next as (was: unknown) => unknown)(was) : next
      return Object.is(was, value) ? all : { ...all, [key]: value }
    })
  return Object.fromEntries(
    Object.keys(initialFields(null)).map((key) => [`set${key[0]!.toUpperCase()}${key.slice(1)}`, setter(key)]),
  ) as FieldSetters
}

/** The fields of the cabinet that is open, or of a new one. */
export function initialFields(editing: CabinetInstance | null | undefined): CabinetFields {
  const typeId = editing?.typeId
  const saved = editing?.params

  const kitchen =
    editing && typeId === 'kitchen-base'
      ? parseKitchenBaseParams(editing.params)
      : editing && typeId === 'kitchen-wall'
        ? parseKitchenWallParams(editing.params)
        : DEFAULT_KITCHEN_BASE_PARAMS
  const box =
    editing && typeId === 'vanity'
      ? parseVanityParams(editing.params)
      : editing && typeId === 'wardrobe'
        ? parseWardrobeParams(editing.params)
        : editing && typeId === 'section'
          ? parseSectionParams(editing.params)
          : editing && typeId === 'box'
            ? parseBoxParams(editing.params)
            : editing && typeId === 'nightstand'
              ? parseNightstandParams(editing.params)
              : DEFAULT_NIGHTSTAND_PARAMS
  const isBox = isPlinthBoxType(typeId)
  const fittings = isBox ? box : kitchen
  const vanity = editing && typeId === 'vanity' ? parseVanityParams(editing.params) : DEFAULT_VANITY_PARAMS
  const wall = editing && typeId === 'kitchen-wall' ? parseKitchenWallParams(editing.params) : DEFAULT_KITCHEN_WALL_PARAMS
  const bed = editing && typeId === 'bed' ? parseBedParams(editing.params) : DEFAULT_BED_PARAMS

  const rails = (fittings.clothesRails ?? []).map(railToUi)
  const slidingDoorCount =
    (fittings as { slidingDoorCount?: number }).slidingDoorCount === 3 ||
    (Array.isArray((fittings as { slidingEdges?: unknown }).slidingEdges) &&
      ((fittings as { slidingEdges?: unknown[] }).slidingEdges?.length ?? 0) >= 3)
      ? 3
      : 2

  return {
    typeId: typeId ?? 'kitchen-base',
    quantity: String(editing?.quantity ?? 1),

    width: String(saved?.width ?? DEFAULT_KITCHEN_BASE_PARAMS.width),
    height: String(saved?.height ?? DEFAULT_KITCHEN_BASE_PARAMS.height),
    depth: String(saved?.depth ?? DEFAULT_KITCHEN_BASE_PARAMS.depth),
    depthMode: initialDepthMode(saved, typeId),
    thickness: String(saved?.thickness ?? DEFAULT_KITCHEN_BASE_PARAMS.thickness),

    legHeight: 'legHeight' in kitchen && kitchen.legHeight === 150 ? 150 : 100,
    useLegs: box.useLegs,
    plinthCount: box.plinthCount,
    plinthHeight: String(box.plinthHeight),

    topStyle:
      typeId === 'kitchen-base' ? parseKitchenTopStyle(saved?.topStyle) : isBox ? parseBoxTopStyle(saved?.topStyle) : 'rails',
    hasBack: fittings.hasBack,
    nailBack: fittings.nailBack === true,
    shelfCount: fittings.shelfCount,
    movableShelves: (fittings.movableShelves ?? []).map(movableToUi),
    shelfFrontInset: String(shelfFrontInsetMm(fittings)),
    shelfPinColorId: parseShelfPinColor(saved?.shelfPinColor),
    clothesRails: rails.length > 0 ? rails : fittings.hasClothesRail ? [newClothesRail(0, 0)] : [],

    fixedShelves: (fittings.fixedShelves ?? []).map(fixedShelfToUi),
    partitions: (fittings.partitions ?? []).map(partitionToUi),
    zoneUi: zoneUiFromFittings(fittings.zones),

    doorCount: fittings.doorCount,
    doorSpan: fittings.doorSpan === 'zones' ? 'zones' : 'full',
    doorStyle: typeId === 'wardrobe' ? 'sliding' : parseDoorStyle(fittings.doorStyle),
    externalDoors: fittings.externalDoors === true,
    innerDoors: fittings.innerDoors === true,
    doorMirror: parseMirrorSpec(saved?.doorMirror),
    doorHinges: parseDoorHinges(saved?.doorHinges),
    hingeKind: saved?.hingeKind === 'soft' || saved?.hingeKind === 'normal' ? saved.hingeKind : '',
    includeHandles: fittings.includeHandles !== false,
    handleSku: fittings.handleSku ?? 'normal',
    pullPlace: parsePullPlace(saved?.pullPlace),
    handleOverrides: fittings.handleOverrides ?? {},

    slidingDoorCount,
    slidingBayMode: (fittings.partitions ?? []).length > 0 ? 'custom' : 'equal',
    slidingEdges:
      slidingDoorCount === 3
        ? threeDoorSlidingEdges()
        : parseSlidingEdges((fittings as { slidingEdges?: unknown }).slidingEdges, 2),
    slidingUpperTrackColor: (fittings.slidingUpperTrackColor as SlidingTrackColor | undefined) ?? 'black',
    slidingLowerTrackColor: (fittings.slidingLowerTrackColor as SlidingTrackColor | undefined) ?? 'black',
    slidingHandleSkuId: typeof fittings.slidingHandleSkuId === 'string' ? fittings.slidingHandleSkuId : '',
    slidingCapSkuId: typeof fittings.slidingCapSkuId === 'string' ? fittings.slidingCapSkuId : '',
    slidingSoftCloseLeft: String(fittings.slidingSoftCloseLeft ?? 1),
    slidingSoftCloseRight: String(fittings.slidingSoftCloseRight ?? 1),

    drawerFrontHeights: fittings.drawerFrontHeights.map(String),
    innerDrawerFronts: fittings.innerDrawerFronts === true,
    innerDrawerSetback: typeof fittings.innerDrawerSetback === 'number' ? String(fittings.innerDrawerSetback) : '',
    cutFromOneBoard: fittings.cutFromOneBoard,
    drawerLocks: {},
    slideKind: parseSlideKind(fittings.slideKind),
    slideLength: fittings.slideLength,
    drawerMeasureLevel: parseDrawerMeasureLevel(saved?.drawerMeasureLevel),

    appliances: parseAppliances(saved?.appliances),

    bottlePullout: typeId === 'kitchen-base' && saved?.bottlePullout === true,
    doorTopGap: kitchenBaseDoorTopGap(typeId === 'kitchen-base' ? saved?.doorTopGap : undefined),

    hasHood: wall.hasHood,
    hoodShape: wall.hoodShape,
    hoodDiameter: String(wall.hoodDiameter),
    hoodRectW: String(wall.hoodRectW),
    hoodRectD: String(wall.hoodRectD),
    hoodHeight: String(wall.hoodHeight),
    hoodMotors: wall.hoodMotors,
    led: wall.led,
    ledPower: wall.ledPower,
    laidDuct: { duct: wall.duct, own: wall.hasHood },

    knee: vanity.knee,
    kneeWidth: String(vanity.kneeWidth),
    legSide: vanity.legSide,
    backRailHeight: String(vanity.backRailHeight),
    boardMirror: parseMirrorSpec(saved?.boardMirror),

    noBase: editing ? box.noBase === true : true,
    topOver: typeId === 'box' && saved?.topOver === true,
    bottomOver: box.bottomOver === true,
    bottomRaise: String(box.bottomRaise ?? 0),
    hangers: box.hangers === true,

    bedMattressLength: String(bed.mattressLength),
    bedMattressWidth: String(bed.mattressWidth),
    bedSideHeight: String(bed.sideHeight),
    bedLift: bed.liftMechanism,
    bedLiftDampers: bed.liftDampers,
    bedHeadboard: bed.headboard,
    bedHeadboardHeight: String(bed.headboardHeight),

    colors: { ...DEFAULT_PART_COLORS, ...(saved?.colors as CabinetPartColors | undefined) },
    pieceFinishes: parsePieceFinishes(saved?.pieceFinishes),
    carcassFinishId: typeof saved?.carcassFinishId === 'string' ? saved.carcassFinishId : '',
    frontFinishId: typeof saved?.frontFinishId === 'string' ? saved.frontFinishId : '',
    dimFontScale: parseDimFontScale(fittings.dimFontScale),
  }
}

function initialDepthMode(params: Record<string, unknown> | undefined, typeId?: string): 'without-door' | 'with-door' | 'no-doors' {
  const saved = params?.depthMode
  if (saved === 'with-door' || saved === 'without-door' || saved === 'no-doors') return saved
  // A kitchen cabinet that does not say is made with sides as deep as typed: saving must not shorten them.
  if (typeId === 'kitchen-base' || typeId === 'kitchen-wall') return 'without-door'
  const hingedOverlay =
    params?.doorStyle !== 'sliding' &&
    params?.innerDoors !== true &&
    (params?.doorCount === 1 ||
      params?.doorCount === 2 ||
      params?.doorCount === 3 ||
      params?.doorCount === 4)
  return hingedOverlay ? 'with-door' : 'without-door'
}
