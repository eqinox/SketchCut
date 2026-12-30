import {
  fastenerLine,
  pricedLine,
  CLOTHES_RAIL,
  SCREW_4X16,
  SCREW_4X20,
  SCREW_4X30,
  SCREW_35X16,
  SCREW_35X20,
  SHELF_PIN,
  SHELF_PINS_PER_SHELF,
  HINGE_SOFT_CLOSE,
  HINGE_NORMAL,
  hingesForDoorHeight,
  SCREWS_4X16_PER_HINGE,
  SCREWS_4X20_PER_HINGE,
  SLIDE_LENGTHS,
  SCREWS_35X20_PER_DRAWER_NORMAL,
  SCREWS_4X16_PER_DRAWER_SOFT,
  SCREWS_35X16_PER_DRAWER_SOFT,
  isSoftCloseSlide,
  parseSlideKind,
  parseSlideLength,
  slideId,
  slideName,
  slideUnitPriceEur,
  confirmatCount,
  SCREW_5X60,
  type SlideKind,
} from './hardware'
import { evenShelfBottoms, evenShelfGap } from './joinery'
import { EMPTY_MIRROR, mirrorCoversDoor, parseMirrorSpec, type MirrorSpec } from './mirror'
import {
  DRAWER_FILLER_FRONT_SETBACK_MM,
  doorRowHingeLines,
  drawerFillersFor,
  mirrorLeavesNoPull,
  parseDoorHinges,
  parseHingeLines,
  type DoorHinges,
} from './door-hinges'
import type { CabinetGeneratorResult } from './types'
import {
  parsePullOverrides,
  parsePullPlace,
  parsePullSku,
  pullHardwareId,
  pullPriceEur,
  pullDetail,
  pullName,
  type PullPlace,
  type PullSku,
} from './pulls'
import {
  doorCutSize,
  doorCutRuleNote,
  doorLeafWord,
  doorLeafCount,
  drawerFrontCutSize,
  doorWithDrawersCutSize,
  parseDoorCount,
  parseDrawerFrontHeights,
  parseShelfCount,
  drawerBoxRails,
  canCombineFronts,
  combinedFrontCutHeight,
  COMBINED_FRONT_SAW_BUFFER,
  SOFT_SLIDE_OUTER_RAIL_SHORTEN,
  DRAWER_RAIL_BELOW_FRONT,
  SOFT_INNER_RAIL_HEIGHT_DROP,
  DEFAULT_HARDBOARD_THICKNESS,
  hardboardCutSize,
  BACK_EDGE_GAP_MM,
  planHardboardBack,
  MAX_SHELVES,
  type DoorCount,
} from './materials'
import { DEFAULT_PANEL_THICKNESS, DEFAULT_SHELF_FRONT_INSET, FASCIA_SETBACK_MM, KITCHEN_WALL_SHELF_FRONT_INSET, edges, panelHoleFits, panelHoleNote, parseDepthMode, type DepthMode, type GeneratedPanel, type HardwareItem, type PanelHole } from './types'
import type { HardwareSettings } from '@/lib/settings'
import { exactMm, formatMm } from '../utils'
import type { RuleSection } from './rule-text'
import {
  appendSlidingDoors,
  parseDoorStyle,
  parseSlidingDoorCount,
  parseSlidingEdges,
  threeDoorSlidingEdges,
  SLIDING_PARTITION_SETBACK_MM,
  SLIDING_SHELF_FROM_PARTITION_MM,
  type DoorStyle,
  type SlidingDoorEdges,
} from './sliding-doors'
import {
  parseSlidingSkuId,
  parseSlidingTrackColor,
  parseSoftCloseCount,
  type SlidingTrackColor,
} from '@/lib/sliding-hardware'
import {
  MAX_FIXED_SHELVES, MAX_PARTITIONS, MIN_ZONE_CLEAR_MM, layoutInterior, layoutCounts, parseDoorSpan,
  parseFixedShelves, parseMovableShelves, parsePartitions, parseClothesRails, parseZoneMap, fixedShelfMeasureLabel,
  movableShelfMeasureLabel, partitionMeasureLabel, consecutiveZoneFrontRuns, fixedShelfBoards, canCombineZoneFrontRun,
  zoneFrontStackKind, frontStackOpeningHeight, zoneStackOpeningHeight, slidingFrontSpan, type CabinetZoneId,
  type DoorSpan, type FixedShelfSpec, type OverlayFrontCovers, type LaidOutZone, type MovableShelfSpec,
  type ClothesRailSpec, type PartitionSpec, type ZoneFittings, type InteriorLayout, withoutHingedDoors, frontsInOneLine,
  zoneInsetFrontHeight,
} from './zones'

export interface InteriorFittings {
  shelfCount: number
  /** Pin shelves at given offsets; empty + shelfCount → even gaps (legacy). */
  movableShelves: MovableShelfSpec[]
  /** 3 mm hardboard back. */
  hasBack: boolean
  /** Nail the back: every 12 cm, and both sides of a joint between two backs. */
  nailBack: boolean
  doorCount: DoorCount
  /** Overlay hinged doors, or sliding doors that run in front of the partitions. */
  doorStyle: DoorStyle
  /** Per sliding leaf: D1L handle vs D2 cap on each vertical edge. */
  slidingEdges: SlidingDoorEdges[]
  /** 3 = two rear doors and one front door, all the same width. */
  slidingDoorCount: 2 | 3
  slidingUpperTrackColor: SlidingTrackColor
  slidingLowerTrackColor: SlidingTrackColor
  /** Empty = shortest bar that covers the cut height. */
  slidingHandleSkuId: string
  slidingCapSkuId: string
  slidingSoftCloseLeft: number
  slidingSoftCloseRight: number
  drawerFrontHeights: number[]
  cutFromOneBoard: boolean
  /** When true (default), 1 handle per door and per drawer is added to the price. */
  includeHandles: boolean
  /** Handle used where a front has no choice of its own. */
  handleSku: PullSku
  /** Where the handle stands on a kitchen door. Missing: at the edge, upright. */
  pullPlace?: PullPlace
  /** One front, one handle. The key is the door or the drawer. */
  handleOverrides: Record<string, PullSku>
  /** Clothes hanging rail between the sides. */
  hasClothesRail: boolean
  clothesRails: ClothesRailSpec[]
  slideKind: SlideKind
  slideLength: number
  /** Up to 2 shelves screwed through the sides with 5×60. */
  fixedShelves: FixedShelfSpec[]
  /** Vertical dividers that split the carcass into columns. */
  partitions: PartitionSpec[]
  /** Full-height doors vs doors only on some compartments. */
  doorSpan: DoorSpan
  /** Fittings per compartment when the carcass is split by a shelf or divider. */
  zones: Partial<Record<CabinetZoneId, ZoneFittings>>
  /**
   * Bought overlay doors and drawer fronts (not made in the workshop): gaps only,
   * not nested, no cut/edge labor. Combined with the project-wide `hardware.externalDoors` flag.
   */
  externalDoors: boolean
  /**
   * Inner drawer fronts sit between the sides (3+3 mm side gaps).
   * Outer (default) overlay the side edge banding (1.5+1.5 mm).
   */
  innerDrawerFronts: boolean
  /**
   * Inner doors sit between the sides (3+3 mm side gaps).
   * Outer (default) overlay the side edge banding (1.5+1.5 mm).
   */
  innerDoors: boolean
  /** Scale for millimetre labels on the cabinet drawing. 1 = current default size. */
  dimFontScale: number
  /**
   * `with-door`: the typed depth includes an overlay door.
   * `without-door`: the typed depth is the carcass.
   * `no-doors`: the cabinet has no doors.
   * Missing on older cabinets: an overlay front still shortens a hinged carcass.
   */
  depthMode?: DepthMode
  /**
   * How many mm shallower a shelf is than the side it sits against.
   * Missing: 50 mm on a normal carcass, 10 mm behind a sliding partition.
   */
  shelfFrontInset?: number
  /** Bought 3 mm glass on the doors. Missing or disabled leaves the doors bare. */
  doorMirror?: MirrorSpec
  /** Bought 3 mm glass on the vanity mirror board. */
  boardMirror?: MirrorSpec
  /** The hinge side chosen for a door, by door key. Doors not listed keep the usual side. */
  doorHinges?: DoorHinges
  /**
   * Where the hinges of doors over this and a joined cabinet sit, from this cabinet's outer left
   * edge. Set by the dialog; inner drawers beside them get a filler.
   */
  spanDoorHingeLines?: number[]
  /**
   * How far behind the front edge of the sides the inner drawer fronts sit, mm. Missing: 35 mm when
   * the drawers have handles behind doors (the handle must not hit the closed door), else 0.
   */
  innerDrawerSetback?: number
}

export const DEFAULT_DIM_FONT_SCALE = 1
export const DIM_FONT_SCALE_MIN = 0.5
export const DIM_FONT_SCALE_MAX = 2

/** Millimetres a shelf is set back from the side (or sliding partition) in front of it. */
export function shelfFrontInsetMm(raw: object | null | undefined): number {
  const rec = raw as { shelfFrontInset?: unknown; doorStyle?: unknown } | null | undefined
  const fallback = rec?.doorStyle === 'sliding' ? SLIDING_SHELF_FROM_PARTITION_MM : DEFAULT_SHELF_FRONT_INSET
  const value = rec?.shelfFrontInset
  const n = typeof value === 'number' ? value : typeof value === 'string' && value.trim() !== '' ? Number(value) : NaN
  if (!Number.isFinite(n) || n < 0) return fallback
  return Math.round(n)
}

/** The usual shelf setback for a cabinet type, before anyone changes it. */
export function defaultShelfFrontInset(typeId: string, doorStyle?: string): number {
  if (typeId === 'kitchen-wall') return KITCHEN_WALL_SHELF_FRONT_INSET
  return shelfFrontInsetMm({ doorStyle: typeId === 'wardrobe' ? 'sliding' : doorStyle })
}

export function shelfPanelDepth(referenceD: number, thickness: number, inset: number): number {
  return Math.max(thickness, referenceD - Math.max(0, inset))
}

export function parseDimFontScale(raw: unknown): number {
  const n = typeof raw === 'number' ? raw : Number(raw)
  if (!Number.isFinite(n)) return DEFAULT_DIM_FONT_SCALE
  const clamped = Math.min(DIM_FONT_SCALE_MAX, Math.max(DIM_FONT_SCALE_MIN, n))
  return Math.round(clamped * 100) / 100
}

export const EMPTY_INTERIOR_FITTINGS: InteriorFittings = {
  shelfCount: 0,
  movableShelves: [],
  hasBack: false,
  nailBack: false,
  doorCount: 0,
  doorStyle: 'hinged',
  slidingEdges: [],
  slidingDoorCount: 2,
  slidingUpperTrackColor: 'black',
  slidingLowerTrackColor: 'black',
  slidingHandleSkuId: '',
  slidingCapSkuId: '',
  slidingSoftCloseLeft: 1,
  slidingSoftCloseRight: 1,
  drawerFrontHeights: [],
  cutFromOneBoard: false,
  includeHandles: true,
  handleSku: 'normal',
  handleOverrides: {},
  hasClothesRail: false,
  clothesRails: [],
  slideKind: 'roller',
  slideLength: 300,
  fixedShelves: [],
  partitions: [],
  doorSpan: 'full',
  zones: {},
  externalDoors: false,
  innerDrawerFronts: false,
  innerDoors: false,
  dimFontScale: DEFAULT_DIM_FONT_SCALE,
  doorMirror: EMPTY_MIRROR,
  boardMirror: EMPTY_MIRROR,
}

export function parseInteriorFittings(raw: Record<string, unknown>, slideDepth: number): InteriorFittings {
  const slideKind = parseSlideKind(raw.slideKind)
  const doorCount = parseDoorCount(raw.doorCount)
  const movableShelves = parseMovableShelves(raw.movableShelves)
  const clothesRails = parseClothesRails(raw.clothesRails, raw.hasClothesRail === true)
  const slidingDoorCount = doorCount === 2 ? parseSlidingDoorCount(raw.slidingDoorCount) : 2
  return frontsInOneLine({
    shelfCount: movableShelves.length > 0 ? movableShelves.length : parseShelfCount(raw.shelfCount),
    movableShelves,
    hasBack: raw.hasBack === true,
    nailBack: raw.nailBack === true,
    doorCount,
    doorStyle: parseDoorStyle(raw.doorStyle),
    slidingDoorCount,
    slidingEdges:
      doorCount === 2 && slidingDoorCount === 3
        ? threeDoorSlidingEdges()
        : parseSlidingEdges(raw.slidingEdges, doorCount === 2 ? 2 : 0),
    slidingUpperTrackColor: parseSlidingTrackColor(raw.slidingUpperTrackColor),
    slidingLowerTrackColor: parseSlidingTrackColor(raw.slidingLowerTrackColor),
    slidingHandleSkuId: parseSlidingSkuId(raw.slidingHandleSkuId),
    slidingCapSkuId: parseSlidingSkuId(raw.slidingCapSkuId),
    slidingSoftCloseLeft: parseSoftCloseCount(raw.slidingSoftCloseLeft),
    slidingSoftCloseRight: parseSoftCloseCount(raw.slidingSoftCloseRight),
    drawerFrontHeights: parseDrawerFrontHeights(raw.drawerFrontHeights, raw.drawerFrontHeight),
    cutFromOneBoard: typeof raw.cutFromOneBoard === 'boolean' ? raw.cutFromOneBoard : false,
    includeHandles: raw.includeHandles !== false,
    handleSku: parsePullSku(raw.handleSku),
    handleOverrides: parsePullOverrides(raw.handleOverrides),
    ...(parsePullPlace(raw.pullPlace) ? { pullPlace: parsePullPlace(raw.pullPlace) } : {}),
    clothesRails,
    hasClothesRail: clothesRails.length > 0,
    slideKind,
    slideLength: parseSlideLength(raw.slideLength, slideDepth, slideKind),
    fixedShelves: parseFixedShelves(raw.fixedShelves),
    partitions: parsePartitions(raw.partitions),
    doorSpan: parseDoorSpan(raw.doorSpan),
    zones: parseZoneMap(raw.zones),
    externalDoors: raw.externalDoors === true,
    innerDrawerFronts: raw.innerDrawerFronts === true,
    innerDoors: raw.innerDoors === true,
    dimFontScale: parseDimFontScale(raw.dimFontScale),
    depthMode: parseDepthMode(raw.depthMode),
    shelfFrontInset: shelfFrontInsetMm({
      shelfFrontInset: raw.shelfFrontInset,
      doorStyle: parseDoorStyle(raw.doorStyle),
    }),
    doorMirror: parseMirrorSpec(raw.doorMirror),
    boardMirror: parseMirrorSpec(raw.boardMirror),
    ...withDoorHinges(raw.doorHinges),
    ...withSpanHingeLines(raw.spanDoorHingeLines),
    ...(typeof raw.innerDrawerSetback === 'number' && Number.isFinite(raw.innerDrawerSetback) && raw.innerDrawerSetback >= 0
      ? { innerDrawerSetback: Math.min(200, Math.round(raw.innerDrawerSetback)) }
      : {}),
  })
}

/** A handle stands up to 28 mm off the front; with a few mm to spare it misses the closed door. */
export const INNER_DRAWER_HANDLE_SETBACK_MM = 35
/** Room left behind the drawer box, mm. */
export const INNER_DRAWER_REAR_CLEARANCE_MM = 10

/**
 * Where inner drawers sit and which slide they get. Behind doors, a drawer with a handle starts
 * `INNER_DRAWER_HANDLE_SETBACK_MM` back (unless a setback is typed in), measured from the back of a
 * door that itself goes between the sides. A door under them is not in their way. The slide is the
 * longest one that still fits behind the front, no longer than the one chosen.
 */
export function innerDrawerFit(
  f: Pick<InteriorFittings, 'slideLength' | 'slideKind'> &
    Partial<Pick<InteriorFittings, 'innerDoors' | 'innerDrawerFronts' | 'innerDrawerSetback' | 'spanDoorHingeLines' | 'handleSku' | 'includeHandles' | 'doorStyle'>>,
  layout: Pick<InteriorLayout, 'fullDoorCount' | 'fullDrawerFrontHeights'>,
  sideD: number,
  thickness: number,
): { setback: number; slideLength: number; auto: boolean } {
  if (!f.innerDrawerFronts || f.doorStyle === 'sliding') return { setback: 0, slideLength: f.slideLength, auto: true }
  const typed = typeof f.innerDrawerSetback === 'number'
  const doorsOver = layout.fullDoorCount > 0 && layout.fullDrawerFrontHeights.length === 0
  const doorsInFront = doorsOver || (f.spanDoorHingeLines?.length ?? 0) > 0
  const handle = f.includeHandles !== false && f.handleSku !== 'none'
  const setback = typed ? f.innerDrawerSetback! : doorsInFront && handle ? INNER_DRAWER_HANDLE_SETBACK_MM + (doorsOver && f.innerDoors ? thickness : 0) : 0
  const room = sideD - setback - thickness - INNER_DRAWER_REAR_CLEARANCE_MM
  const fits = SLIDE_LENGTHS[f.slideKind].filter((len) => len <= Math.min(f.slideLength, room))
  const slideLength = fits.length > 0 ? fits[fits.length - 1]! : SLIDE_LENGTHS[f.slideKind][0]!
  return { setback, slideLength, auto: !typed }
}

function withSpanHingeLines(raw: unknown): { spanDoorHingeLines?: number[] } {
  const lines = parseHingeLines(raw)
  return lines.length > 0 ? { spanDoorHingeLines: lines } : {}
}

/** The chosen hinge sides, left out when there are none. */
function withDoorHinges(raw: unknown): { doorHinges?: DoorHinges } {
  const doorHinges = parseDoorHinges(raw)
  return Object.keys(doorHinges).length > 0 ? { doorHinges } : {}
}

export type BackNailGeometry = {
  /** Full-height divider centers, mm from the outer left edge. */
  dividerCentersMm: number[]
  /** Nail run along each page that stops at a shelf. */
  partialLengthsMm: number[]
  /** Nail run along each fixed shelf. */
  shelfLengthsMm: number[]
}

export function backNailGeometry(
  layout: { partitions: { xLeft: number; xRight: number; riseMm?: number }[]; partialPartitions: { height: number }[]; columns: { x0: number; x1: number }[]; shelves: Parameters<typeof fixedShelfBoards>[0][] },
  thickness: number,
): BackNailGeometry {
  const T = thickness
  const dividerCentersMm = layout.partitions
    .filter((part) => part.riseMm == null)
    .map((part) => T + (part.xLeft + part.xRight) / 2)
  const partialLengthsMm = layout.partialPartitions.map((part) => part.height)
  const shelfLengthsMm = layout.shelves.flatMap((shelf) => fixedShelfBoards(shelf, layout.columns)).map((board) => board.x1 - board.x0)
  return { dividerCentersMm, partialLengthsMm, shelfLengthsMm }
}

/** What stays open under the back: it ends with the bottom, never lower. */
export type BackOpenBelow = 'plinth' | 'legs' | 'raised'

export function backBelowText(open: number, kind: BackOpenBelow = 'plinth'): string {
  if (!(open > 0)) return 'покрива целия гръб'
  if (kind === 'legs') return `стига до долния край на дъното, крачетата ${formatMm(open)} мм не се покриват`
  if (kind === 'raised') return `стига до долния край на дъното, под него остават ${formatMm(open)} мм`
  return `цокълът ${formatMm(open)} мм не се покрива`
}

export function appendHardboard(
  input: {
    width: number
    height: number
    /** From the floor to the underside of the bottom: the plinth, the legs or the raised bottom. */
    openBelow?: number
    openKind?: BackOpenBelow
    dividerCentersMm?: number[]
  },
  panels: GeneratedPanel[],
  notes: string[],
): void {
  const open = Math.max(0, input.openBelow ?? 0)
  const cut = hardboardCutSize(input.width, input.height, open)
  const plan = planHardboardBack({
    width: cut.width,
    height: cut.height,
    dividerCentersMm: input.dividerCentersMm,
  })
  const sizes = plan.pieces.map((piece) => `${formatMm(piece.width)} × ${formatMm(piece.height)} мм`).join(', ')
  const split = plan.pieces.length > 1
  const nailed = `Кове се върху страниците, плота и дъното, на ${BACK_EDGE_GAP_MM} мм от всеки край${split ? ' и от средата на разделителната' : ''}.`
  notes.push(
    `Фазер ${DEFAULT_HARDBOARD_THICKNESS} мм на гърба: ${sizes} — ${backBelowText(open, input.openKind)}.${split ? ' Над 1 м се дели на разделителната страница.' : ''} ${nailed}`,
  )
  const bySize = new Map<string, { width: number; height: number; quantity: number }>()
  for (const piece of plan.pieces) {
    const key = `${piece.width}×${piece.height}`
    const row = bySize.get(key)
    if (row) row.quantity += 1
    else bySize.set(key, { width: piece.width, height: piece.height, quantity: 1 })
  }
  for (const piece of bySize.values()) {
    panels.push({
      role: 'back',
      name: split ? 'Фазер (част)' : 'Фазер',
      width: piece.width,
      height: piece.height,
      quantity: piece.quantity,
      canRotate: true,
      edges: edges({}),
      material: 'hardboard',
      note:
        open > 0
          ? `Фазер ${DEFAULT_HARDBOARD_THICKNESS} мм. Без кант. ${input.openKind === 'legs' ? 'Стига до дъното, крачетата не се покриват.' : input.openKind === 'raised' ? 'Стига до дъното.' : 'Цокълът не се запълва.'} Разкроява се отделно от ПДЧ.`
          : `Фазер ${DEFAULT_HARDBOARD_THICKNESS} мм. Без кант. Покрива целия гръб. Разкроява се отделно от ПДЧ.`,
    })
  }
}

/** Inner span of a clothes rail between the sides. */
export function clothesRailLengthMm(width: number, thickness: number): number {
  return Math.max(0, width - 2 * thickness)
}

export function appendClothesRail(
  input: { width: number; thickness: number; zoneLabel?: string; innerLengthMm?: number },
  hardware: HardwareItem[],
  notes: string[],
  hardwareSettings: HardwareSettings,
): void {
  const lengthMm = input.innerLengthMm ?? clothesRailLengthMm(input.width, input.thickness)
  if (!(lengthMm > 0)) return
  const metres = exactMm(lengthMm / 1000)
  const price = metres * hardwareSettings.clothesRailEurPerM
  const where = input.zoneLabel ? `${input.zoneLabel}: ` : ''
  notes.push(`${where}Лост за дрехи ${formatMm(lengthMm)} мм (${metres} м) · ${hardwareSettings.clothesRailEurPerM} €/м.`)
  hardware.push(
    pricedLine(
      { id: CLOTHES_RAIL.id, name: CLOTHES_RAIL.name, unitPriceEur: price },
      1,
      `${input.zoneLabel ? `${input.zoneLabel} · ` : ''}${formatMm(lengthMm)} мм · ${hardwareSettings.clothesRailEurPerM} €/м`,
    ),
  )
}

export function appendShelves(
  input: {
    shelfCount: number
    innerW: number
    innerH: number
    sideD: number
    thickness: number
    zoneLabel?: string
    hole?: PanelHole
    shelfDepth?: number
    depthNote?: string
    placements?: MovableShelfSpec[]
    pieceKeys?: string[]
  },
  panels: GeneratedPanel[],
  hardware: HardwareItem[],
  notes: string[],
  hardwareSettings: HardwareSettings,
): void {
  const placements = (input.placements ?? []).filter((s) => s.offsetMm > 0)
  const count = placements.length > 0 ? placements.length : input.shelfCount
  if (count <= 0) return
  const bottoms = evenShelfBottoms(input.innerH, count, input.thickness)
  const gap = bottoms[0] ?? 0
  const shelfDepth = input.shelfDepth ?? Math.max(input.thickness, input.sideD - DEFAULT_SHELF_FRONT_INSET)
  const frontInset = Math.max(0, Math.round(input.sideD - shelfDepth))
  const hole = input.hole && panelHoleFits(input.innerW, shelfDepth, input.hole) ? input.hole : undefined
  const where = input.zoneLabel ? `${input.zoneLabel}: ` : ''
  const name = input.zoneLabel ? `Рафт (${input.zoneLabel})` : 'Рафт'
  notes.push(
    placements.length > 0
      ? `${where}${count} ${count === 1 ? 'рафт' : 'рафта'}: ${placements.map((s) => movableShelfMeasureLabel(s)).join('; ')}.`
      : `${where}${count} ${count === 1 ? 'рафт' : 'рафта'} с еднакви празнини по ${formatMm(gap)} мм.`,
  )
  notes.push(
    input.depthNote ??
      (frontInset > 0
        ? `Рафтът е с ${frontInset} мм по-къс от страницата (${shelfDepth} мм) — започва на ${frontInset} мм отпред и стига дозад.`
        : `Рафтът е ${shelfDepth} мм — наравно със страницата.`),
  )
  if (hole) {
    notes.push(`${where}${panelHoleNote(hole)}`)
  }
  notes.push(
    `Рафтоносачи: ${count * SHELF_PINS_PER_SHELF} бр. (по ${SHELF_PINS_PER_SHELF} на рафт, 5 цента/бр.).`,
  )
  hardware.push(
    pricedLine(
      { ...SHELF_PIN, unitPriceEur: hardwareSettings.shelfPinEur },
      count * SHELF_PINS_PER_SHELF,
      `по ${SHELF_PINS_PER_SHELF} на рафт${input.zoneLabel ? ` · ${input.zoneLabel}` : ''}`,
    ),
  )
  panels.push({
    role: 'shelf',
    name,
    width: input.innerW,
    height: shelfDepth,
      quantity: count,
      canRotate: true,
      edges: edges({ top: true }, 'mm05'),
      note: hole
      ? `Кант 0.5 мм: предната видима страна. Дълбочина ${shelfDepth} мм${frontInset > 0 ? ` (страницата минус ${frontInset} мм отпред)` : ''}. ${panelHoleNote(hole)}`
      : `Кант 0.5 мм: предната видима страна. Дълбочина ${shelfDepth} мм${frontInset > 0 ? ` (страницата минус ${frontInset} мм отпред)` : ''}.`,
    hole,
    ...(input.pieceKeys && input.pieceKeys.length > 0 ? { pieceKeys: input.pieceKeys } : {}),
    // Where each shelf sits: the same text means its pins go exactly where they went before.
    pinRows: Array.from({ length: count }, (_, i) =>
      [
        input.zoneLabel ?? '',
        input.innerH,
        input.sideD,
        placements[i] ? JSON.stringify(placements[i]) : `even ${count}/${i}`,
      ].join('|'),
    ),
  })
}

export function appendFixedShelves(
  input: {
    count: number
    innerW: number
    sideD: number
    thickness: number
    positionsNote?: string
    /** Clear widths of each bay when vertical dividers split the shelf. */
    columnInnerWs?: number[]
    /** Per-spec bay: `null` = every column, otherwise that column only. */
    shelfColumns?: (number | null)[]
    /** The boards of each shelf, when they are known. Otherwise it is as wide as its column. */
    shelfWidths?: number[][]
    hole?: PanelHole
    depthNote?: string
    shelfKeys?: string[]
  },
  panels: GeneratedPanel[],
  hardware: HardwareItem[],
  notes: string[],
  hardwareSettings: HardwareSettings,
): void {
  if (input.count <= 0) return
  const allBays = (input.columnInnerWs?.filter((w) => w > 0) ?? []).length > 1
    ? input.columnInnerWs!.filter((w) => w > 0)
    : [input.innerW]
  // With one opening, only a shelf cut around a page is in parts: the one over it is whole.
  const pieces: { w: number; key?: string; part: boolean }[] = []
  const pushPiece = (w: number | undefined, key?: string, part = allBays.length > 1) => {
    if (typeof w === 'number' && w > 0) pieces.push({ w, key, part })
  }
  if (input.shelfColumns && input.shelfColumns.length > 0) {
    input.shelfColumns.forEach((col, index) => {
      const key = input.shelfKeys?.[index]
      const widths = input.shelfWidths?.[index]
      if (widths) {
        for (const w of widths) pushPiece(w, key, allBays.length > 1 || widths.length > 1)
        return
      }
      if (col == null) {
        for (const w of allBays) pushPiece(w, key)
      } else {
        const w = input.columnInnerWs?.[col]
        pushPiece(typeof w === 'number' && w > 0 ? w : allBays.length === 1 ? allBays[0] : undefined, key)
      }
    })
  } else {
    for (let i = 0; i < input.count; i++) {
      for (const w of allBays) pushPiece(w, input.shelfKeys?.[i])
    }
  }
  if (pieces.length === 0) return
  const perSide = confirmatCount(input.sideD)
  const screws = perSide * 2 * pieces.length
  const splitNote = pieces.length > input.count ? ' Отделен рафт във всяка избрана част.' : ''
  notes.push(
    input.count === 1
      ? `1 фиксиран рафт — хванат с винтове 5×60 през страниците, не с рафтоносачи.${input.positionsNote ? ` ${input.positionsNote}` : ''}${splitNote}`
      : `${input.count} фиксирани рафта — хванати с винтове 5×60 през страниците.${input.positionsNote ? ` ${input.positionsNote}` : ''}${splitNote}`,
  )
  notes.push(
    `Винтове 5×60: ${screws} бр. (${perSide} на страница × 2 страници${pieces.length > 1 ? ` × ${pieces.length} рафта` : ''}). ${
      input.depthNote ?? 'Пълна дълбочина, без отстъп отпред.'
    }`,
  )
  hardware.push(
    fastenerLine(
      { ...SCREW_5X60, packPriceEur: hardwareSettings.screw5x60_500PackEur },
      screws,
      `Фиксиран рафт — ${perSide} на страница`,
    ),
  )
  const byWidth = new Map<number, { keys: string[]; part: boolean }>()
  for (const piece of pieces) {
    const same = byWidth.get(piece.w) ?? { keys: [], part: piece.part }
    same.keys.push(piece.key ?? '')
    byWidth.set(piece.w, same)
  }
  for (const [w, { keys, part }] of byWidth) {
      const hole = input.hole && panelHoleFits(w, input.sideD, input.hole) ? input.hole : undefined
      panels.push({
      role: 'shelf',
      name: part ? 'Фиксиран рафт (част)' : 'Фиксиран рафт',
      width: w,
      height: input.sideD,
      quantity: keys.length,
      ...(keys.some(Boolean) ? { pieceKeys: keys } : {}),
      canRotate: true,
      edges: edges({ top: true }, 'mm05'),
      note: hole
        ? `Кант 0.5 мм: предната видима страна. Хваща се с 5×60 през страниците. Дълбочина ${input.sideD} мм. ${panelHoleNote(hole)}`
        : `Кант 0.5 мм: предната видима страна. Хваща се с 5×60 през страниците. Дълбочина ${input.sideD} мм.`,
      hole,
    })
  }
}

export function appendPartitions(
  input: {
    count: number
    sideD: number
    sideH: number
    positionsNote?: string
    coveringBottom?: boolean
    innerTop?: boolean
    /** The page stops at a fixed shelf. Screws go through that shelf as well. */
    stopsAtShelf?: boolean
    /** The page stands on a fixed shelf and fills only the part above it. */
    aboveShelf?: boolean
    pieceKeys?: string[]
  },
  panels: GeneratedPanel[],
  hardware: HardwareItem[],
  notes: string[],
  hardwareSettings: HardwareSettings,
): void {
  if (input.count <= 0) return
  const perEnd = confirmatCount(input.sideD)
  let screws = 0
  let joinNote = ''
  if (input.aboveShelf) {
    screws = perEnd * input.count
    joinNote = `${perEnd} през рафта нагоре в страницата`
    if (input.innerTop) {
      screws += perEnd * input.count
      joinNote += ` и ${perEnd} през плота надолу`
    }
  } else {
    screws = perEnd * input.count
    joinNote = input.coveringBottom
      ? `${perEnd} през дъното отдолу`
      : `${perEnd} през страницата в дъното`
    if (input.innerTop) {
      screws += perEnd * input.count
      joinNote += ` и ${perEnd} през страницата в плота`
    }
    if (input.stopsAtShelf) {
      screws += perEnd * input.count
      joinNote += ` и ${perEnd} през рафта надолу в страницата`
    }
  }
  notes.push(
    input.aboveShelf
      ? `${input.count === 1 ? '1 разделителна страница' : `${input.count} разделителни страници`} ${formatMm(input.sideH)} × ${formatMm(input.sideD)} мм — в горната част, от фиксирания рафт нагоре. Рафтът остава цял.${input.positionsNote ? ` ${input.positionsNote}` : ''}`
      : input.stopsAtShelf
      ? `${input.count === 1 ? '1 разделителна страница' : `${input.count} разделителни страници`} ${formatMm(input.sideH)} × ${formatMm(input.sideD)} мм — отдолу, до фиксирания рафт. Не продължава до горе на шкафа.${input.positionsNote ? ` ${input.positionsNote}` : ''}`
      : input.count === 1
        ? `1 разделителна страница ${formatMm(input.sideH)} × ${formatMm(input.sideD)} мм — вътрешна страница, сяда на дъното и разделя шкафа.${input.positionsNote ? ` ${input.positionsNote}` : ''}`
        : `${input.count} разделителни страници ${formatMm(input.sideH)} × ${formatMm(input.sideD)} мм — сядат на дъното и разделят шкафа на ${input.count + 1} части.${input.positionsNote ? ` ${input.positionsNote}` : ''}`,
  )
  notes.push(`Винтове 5×60: ${screws} бр. (${joinNote} × ${input.count === 1 ? '1 страница' : `${input.count} страници`}).`)
  hardware.push(
    fastenerLine(
      { ...SCREW_5X60, packPriceEur: hardwareSettings.screw5x60_500PackEur },
      screws,
      'Разделителна страница — 5×60',
    ),
  )
  panels.push({
    role: 'side',
    name: input.count === 1 ? 'Разделителна страница' : 'Разделителна страница',
    width: input.sideD,
    height: input.sideH,
    quantity: input.count,
    canRotate: false,
    edges: edges({ top: true, left: true }, 'mm05'),
    note: input.aboveShelf
      ? 'Кант 0.5 мм: предна и горна. Стъпва на фиксирания рафт и не продължава под него.'
      : input.stopsAtShelf
        ? 'Кант 0.5 мм: предна и горна. Сяда на дъното и стига до долната страна на фиксирания рафт.'
        : 'Кант 0.5 мм: предна и горна. Сяда на дъното като вътрешна страница.',
    ...(input.pieceKeys && input.pieceKeys.length > 0 ? { pieceKeys: input.pieceKeys } : {}),
  })
}

export function appendDoorsAndDrawers(
  input: {
    width: number
    frontHeight: number
    thickness: number
    doorCount: DoorCount
    drawerFrontHeights: number[]
    cutFromOneBoard: boolean
    includeHandles?: boolean
    slideKind: SlideKind
    slideLength: number
    zoneLabel?: string
    groupKey?: string
    /** Fronts already first-cut as one board with neighbouring parts. */
    externalCombined?: { groupId: string }
    /** Bought overlay door or drawer front: finished size (gaps only), not nested, no banding. */
    externalDoors?: boolean
    /** Inner drawer fronts sit between the sides (3+3 mm gaps). Outer overlay the sides. */
    innerDrawerFronts?: boolean
    /** Outer drawer fronts behind sliding doors: `width` already stops before the outer sides. */
    behindSlidingDoors?: boolean
    /** Inner doors sit between the sides (3+3 mm gaps). Outer overlay the sides. */
    innerDoors?: boolean
    /** Clear width between the boards that bound this opening (for inner fronts). */
    innerWidth?: number
    /** Clear height of the cavity (underside of the top / shelf above). */
    innerHeight?: number
    /** Drawing id stem: `full` or a zone id. Doors and drawer fronts use it. */
    pieceStem?: string
    /** Фуга above the top front, for the notes, when it is not the usual 3 mm. */
    topGap?: number
    /** The door is the front of a bottle rack: it slides out with it and has no hinges. */
    bottlePullout?: boolean
  },
  panels: GeneratedPanel[],
  hardware: HardwareItem[],
  notes: string[],
  hardwareSettings: HardwareSettings,
): { doorCount: number; drawerCount: number } {
  const drawerHeights = input.drawerFrontHeights
  const hasDrawers = drawerHeights.length > 0
  const doorCount = input.doorCount > 0 ? input.doorCount : 0
  const hasDoors = doorCount !== 0
  const boughtFronts = input.externalDoors === true
  const boughtDoors = hasDoors && boughtFronts
  const insetDrawers = input.innerDrawerFronts === true
  const insetDoors = input.innerDoors === true
  const innerOpeningW =
    input.innerWidth != null && input.innerWidth > 0
      ? input.innerWidth
      : Math.max(0, input.width - 2 * input.thickness)
  const openingH = frontStackOpeningHeight(input.frontHeight, input.innerHeight ?? input.frontHeight, {
    insetDrawers,
    insetDoors,
    hasDrawers,
    hasDoors,
  })
  const drawerOpeningW = insetDrawers ? innerOpeningW : input.width
  const doorOpeningW = insetDoors ? innerOpeningW : input.width
  const drawerOpts = {
    ...(boughtFronts ? { subtractEdge: false as const } : {}),
    ...(insetDrawers ? { inset: true as const } : {}),
  }
  const doorOpts = {
    ...(boughtDoors ? { subtractEdge: false as const } : {}),
    ...(insetDoors ? { inset: true as const } : {}),
  }
  const includeDoorInCombine = doorCount === 1 && !boughtFronts && insetDrawers === insetDoors
  const fromExternal = !!input.externalCombined
  const combineBoard =
    !fromExternal &&
    !boughtFronts &&
    input.cutFromOneBoard &&
    canCombineFronts(drawerHeights.length, includeDoorInCombine ? 1 : 0)
  const softClose = isSoftCloseSlide(input.slideKind)
  let combinedGroupId: string | undefined = input.externalCombined?.groupId
  let doorFromCombined = fromExternal && hasDoors && !boughtDoors

  const leaves = doorLeafCount(doorCount)
  const door = leaves
    ? hasDrawers
      ? doorWithDrawersCutSize(doorOpeningW, openingH, drawerHeights, leaves, doorOpts)
      : doorCutSize(doorOpeningW, openingH, leaves, doorOpts)
    : null
  const where = input.zoneLabel ? `${input.zoneLabel}: ` : ''
  const zoneInName = input.zoneLabel ? ` (${input.zoneLabel})` : ''

  if (hasDrawers) {
    const heightCounts = countByHeight(drawerHeights)
    const n = drawerHeights.length
    // Bought, counted and priced by the pair: one pair (left and right) per drawer.
    const slidePairs = n
    const slidePairPrice = slideUnitPriceEur(input.slideKind, input.slideLength, hardwareSettings)
    
    const screws35x20 = softClose ? 0 : n * SCREWS_35X20_PER_DRAWER_NORMAL
    const screws4x16 = softClose ? n * SCREWS_4X16_PER_DRAWER_SOFT : 0
    const screws35x16 = softClose ? n * SCREWS_35X16_PER_DRAWER_SOFT : 0

    const heightsLabel = drawerHeights.map((h) => `${formatMm(h)}`).join(' + ')
    notes.push(
      n === 1
        ? `${where}Чекмедже отгоре ${formatMm(drawerHeights[0])} мм.`
        : `${where}${n} чекмеджета отгоре надолу: ${heightsLabel} мм. Фуга 3 мм между челата.`,
    )

    if (combineBoard) {
      const drawerCuts = drawerHeights.map((h) => drawerFrontCutSize(drawerOpeningW, h, drawerOpts))
      const pieces = includeDoorInCombine && door ? [...drawerCuts, door] : drawerCuts
      const combinedHeight = combinedFrontCutHeight(pieces.map((c) => c.height))
      const width = drawerCuts[0]?.width ?? pieces[0]?.width ?? 0
      combinedGroupId = input.groupKey ?? `combined-${input.zoneLabel ?? 'front'}`
      doorFromCombined = includeDoorInCombine && !!door

      const partsLabel = pieces.map((c) => formatMm(c.height)).join(' + ')
      const bufferNote =
        pieces.length > 1
          ? ` + ${COMBINED_FRONT_SAW_BUFFER * (pieces.length - 1)} мм буфер`
          : ''
      const combinedName = doorFromCombined
        ? drawerHeights.length === 1
          ? `🔴 Чело+Врата (комбинирано)${zoneInName}`
          : `🔴 Чела+Врата (комбинирано)${zoneInName}`
        : `🔴 Чела (комбинирано)${zoneInName}`
      const afterSplit = [
        ...drawerHeights.map((_, i) =>
          drawerHeights.length === 1
            ? `чело ${formatMm(drawerCuts[i].height)} мм`
            : `чело ${i + 1} ${formatMm(drawerCuts[i].height)} мм`,
        ),
        ...(doorFromCombined && door ? [`врата ${formatMm(door.height)} мм`] : []),
      ].join(', ')

      notes.push(
        `${doorFromCombined ? 'Чела и врата' : 'Чела'} от една плоча: Първо рязане ${formatMm(combinedHeight)} × ${formatMm(width)} мм (${partsLabel}${bufferNote}).`,
      )
      notes.push(`След кантиране се разрязва на ${afterSplit}.`)

      panels.push({
        role: 'drawer-front',
        name: combinedName,
        width,
        height: combinedHeight,
        quantity: 1,
        canRotate: false,
        edges: edges({ top: true, bottom: true, left: true, right: true }),
        note: `ПЪРВО РЯЗАНЕ от една плоча за продължена фладера. След кантиране се разрязва на ${pieces.length} парчета.`,
        groupId: combinedGroupId,
        highlightColor: 'red',
      })

      drawerHeights.forEach((frontH, i) => {
        const cut = drawerCuts[i]
        panels.push({
          role: 'drawer-front',
          name:
            drawerHeights.length === 1
              ? '  ↳ Чело (след разрязване)'
              : `  ↳ Чело ${i + 1} (${formatMm(frontH)} мм)`,
          width: cut.width,
          height: cut.height,
          quantity: 1,
          canRotate: false,
          edges: edges({}),
          note: '⚠️ НЕ СЕ РЕЖЕ ОТДЕЛНО - произлиза от комбинираното парче след разрязване.',
          groupId: combinedGroupId,
          excludeFromCutting: true,
          highlightColor: 'red',
        })
      })

      if (doorFromCombined && door) {
        panels.push({
          role: 'door',
          name: '  ↳ Врата (след разрязване)',
          width: door.width,
          height: door.height,
          quantity: 1,
          canRotate: false,
          edges: edges({}),
          note: '⚠️ НЕ СЕ РЕЖЕ ОТДЕЛНО - произлиза от комбинираното парче след разрязване.',
          groupId: combinedGroupId,
          excludeFromCutting: true,
          highlightColor: 'red',
        })
      }
    } else if (fromExternal && combinedGroupId) {
      drawerHeights.forEach((frontH, i) => {
        const cut = drawerFrontCutSize(drawerOpeningW, frontH, drawerOpts)
        const name =
          (n === 1 ? '  ↳ Чело (след разрязване)' : `  ↳ Чело ${i + 1} (${formatMm(frontH)} мм)`) +
          zoneInName
        notes.push(
          `${where}${n === 1 ? 'Чело' : `Чело ${i + 1}`}: рязане ${formatMm(cut.height)} × ${formatMm(cut.width)} мм — от комбинираната плоча.`,
        )
        panels.push({
          role: 'drawer-front',
          name,
          width: cut.width,
          height: cut.height,
          quantity: 1,
          canRotate: false,
          edges: edges({}),
          note: '⚠️ НЕ СЕ РЕЖЕ ОТДЕЛНО - произлиза от комбинираното парче след разрязване.',
          groupId: combinedGroupId,
          excludeFromCutting: true,
          highlightColor: 'red',
        })
      })
    } else {
      drawerHeights.forEach((frontH, i) => {
        const drawerFront = drawerFrontCutSize(drawerOpeningW, frontH, drawerOpts)
        const name =
          (n === 1 ? 'Чело на чекмедже' : `Чело ${i + 1}`) + zoneInName
        const fitNote = doorCutRuleNote({
          subtractEdge: boughtFronts ? false : undefined,
          insetFront: insetDrawers,
          topGap: insetDrawers ? undefined : input.topGap,
        })
        if (boughtFronts) {
          notes.push(
            `${name}: поръчай ${formatMm(drawerFront.height)} × ${formatMm(drawerFront.width)} мм (${fitNote}). Поръчва се отделно — не влиза в разкроя.`,
          )
          panels.push({
            role: 'drawer-front',
            name: n === 1 ? `Поръчай: Чело${zoneInName}` : `Поръчай: Чело ${i + 1}${zoneInName}`,
            width: drawerFront.width,
            height: drawerFront.height,
            quantity: 1,
            canRotate: false,
            edges: edges({}),
            excludeFromCutting: true,
            highlightColor: 'order',
            note: insetDrawers
              ? 'Вътрешно чело (между страниците). Готов размер (фуга 3+3 мм). Не се реже и не се кантира при нас. Поръчай отделно.'
              : 'Външно чело (покрива канта на страниците). Готов размер (само фуги). Не се реже и не се кантира при нас. Поръчай отделно.',
          })
        } else {
          notes.push(
            `${name}: рязане ${formatMm(drawerFront.height)} × ${formatMm(drawerFront.width)} мм (${fitNote}).`,
          )
          panels.push({
            role: 'drawer-front',
            name,
            width: drawerFront.width,
            height: drawerFront.height,
            quantity: 1,
            canRotate: false,
            edges: edges({ top: true, bottom: true, left: true, right: true }),
            ...(input.pieceStem ? { pieceKeys: [`drawer-front-${input.pieceStem}-${i}`] } : {}),
            note: insetDrawers
              ? 'Вътрешно чело — влиза между страниците. Фуга 3 мм отляво и 3 мм отдясно. Кант 2 мм от 4 страни. Размерът е за рязане (без канта).'
              : input.behindSlidingDoors
                ? 'Външно чело зад плъзгащи врати — покрива канта на разделителите, а до външната страница спира на 3 мм. Кант 2 мм от 4 страни. Размерът е за рязане (без канта).'
                : 'Външно чело — покрива канта на страниците. Кант 2 мм от 4 страни. Размерът е за рязане (без канта).',
          })
        }
      })
    }

    const screwsNote = softClose
      ? `винтчета 4×16: ${screws4x16} бр. и 3.5×16: ${screws35x16} бр. (по ${SCREWS_4X16_PER_DRAWER_SOFT}+${SCREWS_35X16_PER_DRAWER_SOFT} на чекмедже)`
      : `винтчета 3.5×20: ${screws35x20} бр. (по ${SCREWS_35X20_PER_DRAWER_NORMAL} на чекмедже)`
    
    notes.push(
      `Водачи: ${slidePairs} бр. ${slideName(input.slideKind, input.slideLength)}, 1 бр. = чифт (по 1 чифт на чекмедже) · ${screwsNote}.`,
    )

    let wroteBoxIntro = false
    for (const [frontH, qty] of heightCounts) {
      const box = drawerBoxRails(
        input.width,
        input.thickness,
        frontH,
        input.slideLength,
        softClose,
        innerOpeningW,
      )
      if (!box) continue
      if (!wroteBoxIntro) {
        const gapTotal = box.sideGapEach * 2
        notes.push(
          `Чекмедже: вътрешна ширина ${formatMm(box.innerCarcassW)} мм − ${gapTotal} мм луфт (${box.sideGapEach} мм от страна) = ${formatMm(box.drawerOuterW)} мм общо.`,
        )
        wroteBoxIntro = true
      }
      const manySizes = heightCounts.length > 1
      notes.push(
        `Царги${manySizes ? ` за чело ${formatMm(frontH)} мм` : ''}: вътрешни ${formatMm(box.inner.width)} × ${formatMm(box.inner.height)} мм (${2 * qty} бр.), външни ${formatMm(box.outer.width)} × ${formatMm(box.outer.height)} мм (${2 * qty} бр.${softClose ? `, водачът минус ${SOFT_SLIDE_OUTER_RAIL_SHORTEN} мм, вътрешните с ${SOFT_INNER_RAIL_HEIGHT_DROP} мм по-ниски` : ', колкото водача'}). Височината на външните е челото минус ${DRAWER_RAIL_BELOW_FRONT} мм, закръглена на 10 мм.`,
      )
      panels.push({
        role: 'drawer-back',
        name: manySizes ? `Царга вътрешна (${formatMm(frontH)} мм)` : 'Царга вътрешна',
        width: box.inner.width,
        height: box.inner.height,
        quantity: 2 * qty,
        canRotate: true,
        edges: edges({ top: true }, 'mm05'),
        note: softClose
          ? `Предна и задна на кутията. ${formatMm(box.drawerOuterW)} − 2×${input.thickness} = ${formatMm(box.inner.width)} мм. С ${SOFT_INNER_RAIL_HEIGHT_DROP} мм по-ниски от външните заради канала за гърба. Кант 0.5 мм: горната дълга страна.`
          : `Предна и задна на кутията. ${formatMm(box.drawerOuterW)} − 2×${input.thickness} = ${formatMm(box.inner.width)} мм. Кант 0.5 мм: горната дълга страна.`,
      })
      panels.push({
        role: 'drawer-side',
        name: manySizes ? `Царга външна (${formatMm(frontH)} мм)` : 'Царга външна',
        width: box.outer.width,
        height: box.outer.height,
        quantity: 2 * qty,
        canRotate: true,
        edges: edges({ top: true }, 'mm05'),
        note: softClose
          ? `Страници на кутията. Дължина = водач ${input.slideLength} − ${SOFT_SLIDE_OUTER_RAIL_SHORTEN} мм. Кант 0.5 мм: горната дълга страна. Канал за водача с плавно прибиране на по-високата царга.`
          : `Страници на кутията. Дължина = водач ${input.slideLength} мм. Кант 0.5 мм: горната дълга страна.`,
      })
    }

    hardware.push(
      pricedLine(
        {
          id: slideId(input.slideKind, input.slideLength),
          name: `${slideName(input.slideKind, input.slideLength)} (чифт)`,
          unitPriceEur: slidePairPrice,
        },
        slidePairs,
        'по 1 чифт на чекмедже',
      ),
    )
    if (softClose) {
      hardware.push(
        fastenerLine(
          { ...SCREW_4X16, packPriceEur: hardwareSettings.smallScrew1000PackEur },
          screws4x16,
          `по ${SCREWS_4X16_PER_DRAWER_SOFT} на чекмедже`,
        ),
      )
      hardware.push(
        fastenerLine(
          { ...SCREW_35X16, packPriceEur: hardwareSettings.smallScrew1000PackEur },
          screws35x16,
          `по ${SCREWS_35X16_PER_DRAWER_SOFT} на чекмедже`,
        ),
      )
    } else {
      hardware.push(
        fastenerLine(
          { ...SCREW_35X20, packPriceEur: hardwareSettings.smallScrew1000PackEur },
          screws35x20,
          `по ${SCREWS_35X20_PER_DRAWER_NORMAL} на чекмедже`,
        ),
      )
    }
  }

  if (hasDoors && door) {
    const doorWord = doorLeafWord(doorCount)
    const doorTitle = doorWord.charAt(0).toUpperCase() + doorWord.slice(1)
    const perDoor = hingesForDoorHeight(door.height)
    const totalHinges = doorCount * perDoor
    const hinge4x16 = totalHinges * SCREWS_4X16_PER_HINGE
    const hinge4x20 = totalHinges * SCREWS_4X20_PER_HINGE
    const hingePrice = hardwareSettings.useNormalHinge ? hardwareSettings.hingeNormalEur : hardwareSettings.hingeSoftCloseEur
    const hingeName = hardwareSettings.useNormalHinge ? 'Панта нормално прибиране' : 'Панта плавно прибиране'

    notes.push(
      boughtDoors
        ? `${where}${doorTitle}: готов размер ${formatMm(door.height)} × ${formatMm(door.width)} мм (${doorCutRuleNote({ withDrawerGaps: hasDrawers, subtractEdge: false, insetFront: insetDoors, topGap: insetDoors ? undefined : input.topGap })}). Поръчва се отделно — не влиза в разкроя.`
        : `${where}${doorTitle}: рязане ${formatMm(door.height)} × ${formatMm(door.width)} мм (${doorCutRuleNote({ withDrawerGaps: hasDrawers, insetFront: insetDoors, topGap: insetDoors ? undefined : input.topGap })}).`,
    )
    if (input.bottlePullout) {
      notes.push('Вратата е чело на механизма за бутилки: хваща се за него и излиза напред заедно с него. Без панти.')
      hardware.push(
        pricedLine(
          { id: 'bottle-pullout', name: 'Механизъм за бутилки', unitPriceEur: hardwareSettings.bottlePulloutEur },
          1,
          hardwareSettings.bottlePulloutEur > 0 ? 'За шкаф 160 мм. Цената е от Настройки.' : 'За шкаф 160 мм. Още е без цена: слага се в Настройки.',
        ),
      )
    } else {
      notes.push(
        `Панти: ${totalHinges} бр. (по ${perDoor} на врата ${formatMm(door.height)} мм) · винтчета 4×16: ${hinge4x16} бр. и 4×20: ${hinge4x20} бр. (по ${SCREWS_4X16_PER_HINGE}+${SCREWS_4X20_PER_HINGE} на панта).`,
      )

      hardware.push(
        pricedLine(
          { id: hardwareSettings.useNormalHinge ? HINGE_NORMAL.id : HINGE_SOFT_CLOSE.id, name: hingeName, unitPriceEur: hingePrice },
          totalHinges,
          `по ${perDoor} на врата`,
        ),
      )
      hardware.push(
        fastenerLine(
          { ...SCREW_4X16, packPriceEur: hardwareSettings.smallScrew1000PackEur },
          hinge4x16,
          `по ${SCREWS_4X16_PER_HINGE} на панта`,
        ),
      )
      hardware.push(
        fastenerLine(
          { ...SCREW_4X20, packPriceEur: hardwareSettings.smallScrew1000PackEur },
          hinge4x20,
          `по ${SCREWS_4X20_PER_HINGE} на панта`,
        ),
      )
    }

    const doorKeys = input.pieceStem
      ? doorCount <= 1
        ? [`door-${input.pieceStem}`]
        : Array.from({ length: doorCount }, (_, i) => `door-${input.pieceStem}-${i}`)
      : undefined
    if (boughtDoors) {
      panels.push({
        role: 'door',
        name: input.zoneLabel ? `Поръчай: Врата (${input.zoneLabel})` : 'Поръчай: Врата',
        width: door.width,
        height: door.height,
        quantity: doorCount,
        canRotate: false,
        edges: edges({}),
        ...(doorKeys ? { pieceKeys: doorKeys } : {}),
        excludeFromCutting: true,
        highlightColor: 'order',
        note: insetDoors
          ? 'Вътрешна врата (между страниците). Готов размер (фуга 3+3 мм). Не се реже и не се кантира при нас. Поръчай отделно.'
          : 'Външна врата (покрива канта на страниците). Готов размер (само фуги). Не се реже и не се кантира при нас. Поръчай отделно.',
      })
    } else if (!doorFromCombined) {
      panels.push({
        role: 'door',
        name: input.zoneLabel ? `Врата (${input.zoneLabel})` : 'Врата',
        width: door.width,
        height: door.height,
        quantity: doorCount,
        canRotate: false,
        edges: edges({ top: true, bottom: true, left: true, right: true }),
        ...(doorKeys ? { pieceKeys: doorKeys } : {}),
        note: insetDoors
          ? `Вътрешна врата — влиза между страниците. Фуга 3 мм отляво и 3 мм отдясно. Кант 2 мм от 4 страни. ${doorWord}. Размерът е за рязане (без канта).`
          : `Външна врата — покрива канта на страниците. Кант 2 мм от 4 страни. ${doorWord}. Размерът е за рязане (без канта).`,
      })
    } else if (fromExternal && combinedGroupId && !combineBoard) {
      panels.push({
        role: 'door',
        name: `  ↳ Врата (след разрязване)${zoneInName}`,
        width: door.width,
        height: door.height,
        quantity: doorCount,
        canRotate: false,
        edges: edges({}),
        note: '⚠️ НЕ СЕ РЕЖЕ ОТДЕЛНО - произлиза от комбинираното парче след разрязване.',
        groupId: combinedGroupId,
        excludeFromCutting: true,
        highlightColor: 'red',
      })
    }
  }

  return { doorCount, drawerCount: drawerHeights.length }
}

type CombinedFrontPiece = {
  width: number
  height: number
  role: 'door' | 'drawer-front'
  label: string
}

function zoneFullWidthFrontCuts(
  z: LaidOutZone,
  overlayWidth: number,
  opts?: { insetDrawers?: boolean; insetDoors?: boolean },
): CombinedFrontPiece[] {
  const drawers = z.drawerFrontHeights.filter((h) => h > 0)
  const out: CombinedFrontPiece[] = []
  const innerW = z.innerW > 0 ? z.innerW : overlayWidth
  const insetDrawers = opts?.insetDrawers === true
  const insetDoors = opts?.insetDoors === true
  const drawerW = insetDrawers ? innerW : overlayWidth
  const drawerOpts = insetDrawers ? { inset: true as const } : undefined
  for (const h of drawers) {
    const c = drawerFrontCutSize(drawerW, h, drawerOpts)
    out.push({ ...c, role: 'drawer-front', label: `чело ${formatMm(h)} мм (${z.label})` })
  }
  if (z.doorCount === 1 && insetDrawers === insetDoors) {
    const doorW = insetDoors ? innerW : overlayWidth
    const doorOpts = insetDoors ? { inset: true as const } : undefined
    const openingH = zoneStackOpeningHeight(z, insetDrawers, insetDoors)
    const door = drawers.length
      ? doorWithDrawersCutSize(doorW, openingH, drawers, 1, doorOpts)
      : doorCutSize(doorW, openingH, 1, doorOpts)
    out.push({ ...door, role: 'door', label: `врата (${z.label})` })
  }
  return out
}

function pushCombinedFirstCut(
  pieces: CombinedFrontPiece[],
  opts: { groupId: string; labels: string; quantity: number },
  panels: GeneratedPanel[],
  notes: string[],
) {
  if (pieces.length < 2) return
  const combinedHeight = combinedFrontCutHeight(pieces.map((c) => c.height))
  const width = pieces[0]?.width ?? 0
  const partsLabel = pieces.map((c) => formatMm(c.height)).join(' + ')
  const bufferNote = ` + ${COMBINED_FRONT_SAW_BUFFER * (pieces.length - 1)} мм буфер`
  const qtyNote = opts.quantity > 1 ? ` ×${opts.quantity}` : ''
  notes.push(
    `${opts.labels} от една плоча: Първо рязане ${formatMm(width)} × ${formatMm(combinedHeight)} мм${qtyNote} (${partsLabel}${bufferNote}).`,
  )
  notes.push(`След кантиране се разрязва на ${pieces.map((p) => p.label).join(', ')}.`)
  panels.push({
    role: pieces.some((p) => p.role === 'door') ? 'door' : 'drawer-front',
    name: `🔴 Чела (комбинирано) (${opts.labels})`,
    width,
    height: combinedHeight,
    quantity: opts.quantity,
    canRotate: false,
    edges: edges({ top: true, bottom: true, left: true, right: true }),
    note: `ПЪРВО РЯЗАНЕ от една плоча за продължена фладера (${opts.labels}). След кантиране се разрязва на ${pieces.length} парчета.`,
    groupId: opts.groupId,
    highlightColor: 'red',
  })
}

export function appendZonedInterior(
  input: {
    fittings: InteriorFittings
    innerW: number
    innerH: number
    sideD: number
    sideH?: number
    thickness: number
    width: number
    frontHeight: number
    overlayCovers?: OverlayFrontCovers
    /** Фуга above the topmost fronts when it is not the usual 3 mm (kitchen base under a worktop). */
    frontTopGap?: number
    /** The only door is the front of a bottle rack. */
    bottlePullout?: boolean
    coveringBottom?: boolean
    innerTop?: boolean
    shelfHole?: PanelHole
    partitionD?: number
    shelfD?: number
    /**
     * Separate boxes side by side (a vanity's two pedestals), as clear spans from the inner left:
     * each box's two sides lie together on the bench, not the cabinet's two outer sides.
     */
    benchBoxes?: { x0: number; x1: number }[]
    /** Height of the fascia hanging from the top. */
    fasciaH?: number
  },
  panels: GeneratedPanel[],
  hardware: HardwareItem[],
  notes: string[],
  hardwareSettings: HardwareSettings,
): {
  doorCount: number
  drawerCount: number
  shelfCount: number
  clothesRailCount: number
  fixedShelfCount: number
  partitionCount: number
  backNails: BackNailGeometry
  /** Each pencil line for drawer slides on the bench: how many boards it runs across at once. */
  slideStrokes: number[]
} {
  const f = input.fittings
  const sliding = f.doorStyle === 'sliding'
  const boughtDoors = f.externalDoors || hardwareSettings.externalDoors
  const partitionD = input.partitionD ?? input.sideD
  const shelfReferenceD = sliding ? partitionD : input.sideD
  const shelfD = input.shelfD ?? shelfPanelDepth(shelfReferenceD, input.thickness, shelfFrontInsetMm(f))
  const shelfInset = Math.max(0, Math.round(shelfReferenceD - shelfD))
  const layout = layoutInterior({
    innerH: input.innerH,
    innerW: input.innerW,
    thickness: input.thickness,
    fixedShelves: f.fixedShelves,
    partitions: f.partitions,
    doorSpan: sliding ? 'full' : f.doorSpan,
    doorCount: sliding ? 0 : f.doorCount,
    shelfCount: f.shelfCount,
    movableShelves: f.movableShelves,
    drawerFrontHeights: f.drawerFrontHeights,
    cutFromOneBoard: f.cutFromOneBoard,
    hasClothesRail: f.hasClothesRail,
    clothesRails: f.clothesRails,
    zones: sliding ? withoutHingedDoors(f.zones) : f.zones,
    overlayCovers: input.overlayCovers,
    innerDoors: f.innerDoors,
    innerDrawerFronts: f.innerDrawerFronts,
    fasciaH: input.fasciaH,
    slidingTrack: sliding,
    // Each of them has its own two rails under the top.
    railedBoxes: input.benchBoxes?.map((box) => ({ ...box, h: input.thickness })),
  })
  const zoned = layout.shelves.length > 0 || layout.partitions.length > 0
  const zoneNote = zoned ? 'zoned' : undefined
  const columnInnerWs = layout.columns.map((c) => c.innerW)
  const slidingShelfNote = sliding
    ? `Рафтът е ${formatMm(shelfD)} мм дълбок — с ${formatMm(shelfInset)} мм по-плитък от разделителната страница.`
    : undefined
  // A fixed shelf is screwed through the sides and holds them square: it runs their full depth.
  // Only movable shelves stand back by the front inset.
  const fixedDepthNote = sliding
    ? `Дълбочина ${formatMm(shelfReferenceD)} мм — колкото разделителната страница.`
    : `Дълбочина ${formatMm(shelfReferenceD)} мм — колкото страницата.`

  const fullPartitions = layout.partitions.filter((part) => part.riseMm == null)
  if (fullPartitions.length > 0) {
    const pos = fullPartitions.map((p) => partitionMeasureLabel(p)).join(' и ')
    appendPartitions(
      {
        count: fullPartitions.length,
        pieceKeys: fullPartitions.map((part) => `divider-${part.specIndex}`),
        sideD: partitionD,
        sideH: input.sideH ?? input.innerH,
        positionsNote: `Позиция: ${pos}.${sliding ? ` Дълбочина ${formatMm(partitionD)} мм — ${SLIDING_PARTITION_SETBACK_MM} мм по-плитка от корпуса, за плъзгащите врати.` : ''}`,
        coveringBottom: input.coveringBottom,
        innerTop: input.innerTop,
      },
      panels,
      hardware,
      notes,
      hardwareSettings,
    )
  }

  if (layout.partialPartitions.length > 0) {
    const groups = new Map<string, typeof layout.partialPartitions>()
    for (const part of layout.partialPartitions) {
      const key = `${Math.round(part.height * 1000)}:${part.aboveShelf ? 'above' : 'below'}`
      const group = groups.get(key) ?? []
      group.push(part)
      groups.set(key, group)
    }
    for (const group of groups.values()) {
      const above = group[0]!.aboveShelf === true
      appendPartitions(
        {
          count: group.length,
          pieceKeys: group.map((part) => `divider-${part.specIndex}`),
          sideD: partitionD,
          sideH: group[0]!.height,
          stopsAtShelf: !above,
          aboveShelf: above,
          positionsNote: above
            ? group.length > 1
              ? `На равни отвори над рафта.${sliding ? ` Дълбочина ${formatMm(partitionD)} мм.` : ''}`
              : `По средата на горната част.${sliding ? ` Дълбочина ${formatMm(partitionD)} мм.` : ''}`
            : group.length > 1
              ? `На равни отвори под рафта.${sliding ? ` Дълбочина ${formatMm(partitionD)} мм.` : ''}`
              : `По средата на долната част.${sliding ? ` Дълбочина ${formatMm(partitionD)} мм.` : ''}`,
          coveringBottom: above ? false : input.coveringBottom,
          innerTop: above ? input.innerTop : undefined,
        },
        panels,
        hardware,
        notes,
        hardwareSettings,
      )
    }
  }

  if (layout.shelves.length > 0) {
    const pos = layout.shelves.map((s) => fixedShelfMeasureLabel(s)).join(' и ')
    appendFixedShelves(
      {
        count: layout.shelves.length,
        innerW: input.innerW,
        sideD: shelfReferenceD,
        thickness: input.thickness,
        positionsNote: `Позиция: ${pos}.`,
        columnInnerWs,
        shelfColumns: layout.shelves.map((s) => s.columnIndex ?? null),
        shelfWidths: layout.shelves.map((s) => fixedShelfBoards(s, layout.columns).map((board) => exactMm(board.x1 - board.x0))),
        hole: input.shelfHole,
        depthNote: fixedDepthNote,
        shelfKeys: layout.shelves.map((shelf) => `shelf-${shelf.specIndex}`),
      },
      panels,
      hardware,
      notes,
      hardwareSettings,
    )
  }

  for (const z of layout.zones) {
    const label = zoned ? z.label : undefined
    appendShelves(
      {
        shelfCount: z.shelfCount,
        placements: z.movable,
        innerW: z.innerW > 0 ? z.innerW : input.innerW,
        innerH: z.innerH,
        sideD: shelfReferenceD,
        thickness: input.thickness,
        zoneLabel: label,
        hole: input.shelfHole,
        shelfDepth: shelfD,
        depthNote: slidingShelfNote,
        pieceKeys: Array.from({ length: z.movable.length > 0 ? z.movable.length : z.shelfCount }, (_, index) => `shelf-${z.id}-${index}`),
      },
      panels,
      hardware,
      notes,
      hardwareSettings,
    )
    for (const _rail of z.rails) {
      appendClothesRail(
        {
          width: input.width,
          thickness: input.thickness,
          zoneLabel: label,
          innerLengthMm: z.innerW > 0 ? z.innerW : undefined,
        },
        hardware,
        notes,
        hardwareSettings,
      )
    }
  }

  let doorCount = 0
  let drawerCount = 0
  // Inner drawers behind doors sit back so their handles miss the door; the slide is what fits then.
  const innerFit = innerDrawerFit(f, layout, shelfReferenceD, input.thickness)
  const drawerSlide = sliding ? f.slideLength : innerFit.slideLength
  if (!sliding && f.innerDrawerFronts && (layout.zones.some((z) => z.drawerFrontHeights.length > 0) || layout.fullDrawerFrontHeights.length > 0)) {
    if (innerFit.setback > 0) {
      notes.push(
        `Вътрешните чекмеджета почват на ${formatMm(innerFit.setback)} мм от предния кант на страницата${innerFit.auto ? ', за да не удря дръжката във вратата' : ''}.`,
      )
    }
    if (innerFit.slideLength < f.slideLength) {
      notes.push(
        `Водач ${innerFit.slideLength} мм вместо ${f.slideLength} мм: толкова влиза зад челото (страница ${formatMm(shelfReferenceD)} − ${formatMm(innerFit.setback)} отстъп − ${formatMm(input.thickness)} чело − ${INNER_DRAWER_REAR_CLEARANCE_MM} луфт).`,
      )
    }
  }
  const crossGroup = new Map<string, string>()

  if (sliding && f.doorCount === 2) {
    appendSlidingDoors(
      {
        innerW: input.innerW,
        innerH: input.innerH,
        thickness: input.thickness,
        partitions: layout.partitions,
        edges: f.slidingEdges,
        externalDoors: boughtDoors,
        upperTrackColor: f.slidingUpperTrackColor,
        lowerTrackColor: f.slidingLowerTrackColor,
        handleSkuId: f.slidingHandleSkuId,
        capSkuId: f.slidingCapSkuId,
        softCloseLeft: f.slidingSoftCloseLeft,
        softCloseRight: f.slidingSoftCloseRight,
      },
      panels,
      hardware,
      notes,
      hardwareSettings,
    )
    doorCount = 2
  }

  if (!sliding && consecutiveZoneFrontRuns(layout.zones).some((r) => r.length >= 2)) {
    notes.push(
      'Съседните части имат чела/врати едно след друго: фуга 3 мм между тях, без застъпване върху рафта.',
    )
  }

  if (!sliding && f.cutFromOneBoard) {
    for (const run of consecutiveZoneFrontRuns(layout.zones)) {
      if (!canCombineZoneFrontRun(run)) continue
      if (boughtDoors) continue
      const kind = zoneFrontStackKind(run[0])
      const groupId = `zones-${run.map((z) => z.id).join('-')}`
      const topFirst = [...run].reverse()
      const labels = topFirst.map((z) => z.label).join(' + ')
      if (kind === 'full') {
        const mixedInset =
          f.innerDrawerFronts !== f.innerDoors &&
          topFirst.some((z) => z.doorCount > 0) &&
          topFirst.some((z) => z.drawerFrontHeights.length > 0)
        if (mixedInset) continue
        pushCombinedFirstCut(
          topFirst.flatMap((z) =>
            zoneFullWidthFrontCuts(z, z.frontWidth > 0 ? z.frontWidth : input.width, {
              insetDrawers: f.innerDrawerFronts,
              insetDoors: f.innerDoors,
            }),
          ),
          { groupId, labels, quantity: 1 },
          panels,
          notes,
        )
      } else if (kind === 'half') {
        const leafCount = doorLeafCount(run[0]?.doorCount ?? 0)
        if (leafCount == null || leafCount < 2) continue
        const pieces: CombinedFrontPiece[] = topFirst.map((z) => {
          const overlayW = z.frontWidth > 0 ? z.frontWidth : input.width
          const w = f.innerDoors && z.innerW > 0 ? z.innerW : overlayW
          const c = doorCutSize(
            w,
            zoneStackOpeningHeight(z, f.innerDrawerFronts, f.innerDoors),
            leafCount,
            f.innerDoors ? { inset: true } : undefined,
          )
          return { ...c, role: 'door', label: `врата (${z.label})` }
        })
        pushCombinedFirstCut(pieces, { groupId, labels, quantity: leafCount }, panels, notes)
      }
      for (const z of run) crossGroup.set(z.id, groupId)
    }
  }

  if (!sliding && (layout.fullDoorCount > 0 || layout.fullDrawerFrontHeights.length > 0)) {
    const r = appendDoorsAndDrawers(
      {
        width: input.width,
        frontHeight: input.frontHeight,
        thickness: input.thickness,
        doorCount: layout.fullDoorCount,
        drawerFrontHeights: layout.fullDrawerFrontHeights,
        cutFromOneBoard: f.cutFromOneBoard,
        includeHandles: f.includeHandles,
        slideKind: f.slideKind,
        slideLength: drawerSlide,
        zoneLabel: zoned ? 'Цял шкаф' : undefined,
        groupKey: 'full-fronts',
        externalDoors: boughtDoors,
        innerDrawerFronts: f.innerDrawerFronts,
        innerDoors: f.innerDoors,
        innerWidth: input.innerW,
        innerHeight: layout.insetFrontH,
        pieceStem: 'full',
        topGap: input.frontTopGap,
        bottlePullout: input.bottlePullout,
      },
      panels,
      hardware,
      notes,
      hardwareSettings,
    )
    doorCount += r.doorCount
    drawerCount += r.drawerCount
  } else if (sliding && layout.fullDrawerFrontHeights.length > 0) {
    const r = appendDoorsAndDrawers(
      {
        width: input.width,
        frontHeight: input.frontHeight,
        thickness: input.thickness,
        doorCount: 0,
        drawerFrontHeights: layout.fullDrawerFrontHeights,
        cutFromOneBoard: f.cutFromOneBoard,
        includeHandles: f.includeHandles,
        slideKind: f.slideKind,
        slideLength: f.slideLength,
        zoneLabel: zoned ? 'Цял шкаф' : undefined,
        groupKey: 'full-fronts',
        innerDrawerFronts: f.innerDrawerFronts,
        innerDoors: f.innerDoors,
        innerWidth: input.innerW,
        innerHeight: layout.insetFrontH,
        pieceStem: 'full',
        topGap: input.frontTopGap,
      },
      panels,
      hardware,
      notes,
      hardwareSettings,
    )
    drawerCount += r.drawerCount
  }

  // Inner drawers beside a board that carries a door hinge get a filler, so they miss the plate.
  const fillers =
    !sliding && f.innerDrawerFronts
      ? drawerFillersFor(
          layout.zones,
          [
            ...doorRowHingeLines(input.width, layout.fullDoorCount, f.doorHinges ?? {}, 'door-full'),
            ...(f.spanDoorHingeLines ?? []),
          ],
          input.thickness,
        )
      : {}

  if (!sliding) {
    for (const z of layout.zones) {
      if (z.doorCount === 0 && z.drawerFrontHeights.length === 0) continue
      const fill = fillers[z.id]
      const fillW = fill ? fill.left + fill.right : 0
      const r = appendDoorsAndDrawers(
        {
          width: z.frontWidth > 0 ? z.frontWidth : input.width,
          frontHeight: z.frontHeight,
          topGap: z.isLast ? input.frontTopGap : undefined,
          thickness: input.thickness,
          doorCount: z.doorCount,
          drawerFrontHeights: z.drawerFrontHeights,
          cutFromOneBoard: crossGroup.has(z.id) ? false : z.cutFromOneBoard,
          includeHandles: f.includeHandles,
          slideKind: f.slideKind,
          slideLength: drawerSlide,
          zoneLabel: zoned ? z.label : undefined,
          groupKey: zoned ? `zone-${z.id}` : zoneNote,
          externalCombined: crossGroup.has(z.id) ? { groupId: crossGroup.get(z.id)! } : undefined,
          externalDoors: boughtDoors,
          innerDrawerFronts: f.innerDrawerFronts,
          innerDoors: f.innerDoors,
          innerWidth: (z.innerW > 0 ? z.innerW : input.innerW) - fillW,
          innerHeight: zoneInsetFrontHeight(z),
          bottlePullout: input.bottlePullout,
          pieceStem: z.id,
        },
        panels,
        hardware,
        notes,
        hardwareSettings,
      )
      doorCount += r.doorCount
      drawerCount += r.drawerCount
      if (fill) appendDrawerFillers(z, fill, shelfReferenceD, input.thickness, drawerSlide, innerFit.setback, zoned, panels, hardware, notes, hardwareSettings)
    }
  } else {
    for (const z of layout.zones) {
      if (z.drawerFrontHeights.length === 0) continue
      const span = slidingFrontSpan(z, input.innerW)
      const r = appendDoorsAndDrawers(
        {
          width: span.x1 - span.x0,
          behindSlidingDoors: true,
          frontHeight: z.frontHeight,
          topGap: z.isLast ? input.frontTopGap : undefined,
          thickness: input.thickness,
          doorCount: 0,
          drawerFrontHeights: z.drawerFrontHeights,
          cutFromOneBoard: z.cutFromOneBoard,
          includeHandles: f.includeHandles,
          slideKind: f.slideKind,
          slideLength: f.slideLength,
          zoneLabel: zoned ? z.label : undefined,
          groupKey: zoned ? `zone-${z.id}` : zoneNote,
          innerDrawerFronts: f.innerDrawerFronts,
          innerDoors: f.innerDoors,
          innerWidth: z.innerW > 0 ? z.innerW : input.innerW,
          innerHeight: zoneInsetFrontHeight(z),
          pieceStem: z.id,
        },
        panels,
        hardware,
        notes,
        hardwareSettings,
      )
      drawerCount += r.drawerCount
    }
  }

  billCabinetHandles(f, doorCount, drawerCount, hardware, notes, hardwareSettings)

  const counts = layoutCounts(layout)
  return {
    doorCount,
    drawerCount,
    shelfCount: counts.shelfCount,
    clothesRailCount: counts.clothesRailCount,
    fixedShelfCount: counts.fixedShelves,
    partitionCount: counts.partitions,
    backNails: backNailGeometry(layout, input.thickness),
    slideStrokes: slideStrokesOf(layout, input.innerW, input.sideH ?? input.innerH, input.sideD, input.benchBoxes),
  }
}

/** Boards of this length and width lie on the bench (90 cm × 2 m) together, `count` side by side. */
function benchTogether(count: number, lengthMm: number, widthMm: number): boolean {
  if (count < 2) return false
  const widths = count * widthMm
  return widths <= 900 || (lengthMm <= 900 && widths <= 2000)
}

/**
 * The pencil lines for the drawer slides, as drawn on the bench: the outer sides lie together,
 * the full-height dividers together, the short ones together, each when they fit on the bench.
 * Lines at the same height on boards lying together are one stroke across them all; otherwise
 * each board has its own. Returns, for each stroke, how many boards it crosses.
 */
function slideStrokesOf(
  layout: InteriorLayout,
  innerW: number,
  sideH: number,
  depth: number,
  benchBoxes?: { x0: number; x1: number }[],
): number[] {
  type Line = { board: string; group: string; side: 'L' | 'R'; key: string }
  const lines: Line[] = []
  const near = (a: number, b: number) => Math.abs(a - b) <= 2
  const boardAt = (x: number, faceOf: 'xLeft' | 'xRight'): { board: string; group: Line['group'] } | null => {
    const full = layout.partitions.findIndex((p) => near(p[faceOf], x))
    if (full >= 0) return { board: `full-${full}`, group: 'middle' }
    const part = layout.partialPartitions.findIndex((p) => near(p[faceOf], x))
    if (part >= 0) return { board: `short-${part}`, group: 'short' }
    return null
  }
  const addStack = (heights: number[], y0: number, left: ReturnType<typeof boardAt>, right: ReturnType<typeof boardAt>) => {
    let run = 0
    heights.forEach((h) => {
      run += h
      const key = `${Math.round(y0)}|${run}`
      // The left board carries the slide on its right face, the right board on its left face.
      if (left) lines.push({ ...left, side: 'R', key })
      if (right) lines.push({ ...right, side: 'L', key })
    })
  }
  const sideLeft = { board: 'side-left', group: 'sides' as const }
  const sideRight = { board: 'side-right', group: 'sides' as const }
  const whole = layout.fullDrawerFrontHeights.filter((h) => h > 0)
  if (whole.length > 0) addStack(whole, 0, sideLeft, sideRight)
  for (const zone of layout.zones) {
    const heights = zone.drawerFrontHeights.filter((h) => h > 0)
    if (heights.length === 0) continue
    let left = zone.x0 <= 1 ? sideLeft : boardAt(zone.x0, 'xRight')
    let right = zone.x1 >= innerW - 1 ? sideRight : boardAt(zone.x1, 'xLeft')
    // A separate box: its two sides lie together on the bench.
    const box = (benchBoxes ?? []).findIndex((item) => near(item.x0, zone.x0) || near(item.x1, zone.x1))
    if (box >= 0) {
      const own = benchBoxes![box]
      if (left && near(own.x0, zone.x0)) left = { ...left, group: `box-${box}` }
      if (right && near(own.x1, zone.x1)) right = { ...right, group: `box-${box}` }
    }
    addStack(heights, zone.y0, left, right)
  }
  const groupBoards: Record<string, number> = {
    sides: 2,
    middle: layout.partitions.length,
    short: layout.partialPartitions.length,
  }
  const groupLength: Record<string, number> = {
    sides: sideH,
    middle: sideH,
    short: layout.partialPartitions.reduce((most, p) => Math.max(most, p.height), 0),
  }
  ;(benchBoxes ?? []).forEach((_, box) => {
    groupBoards[`box-${box}`] = 2
    groupLength[`box-${box}`] = sideH
  })
  // Each board lies with the face that has more slides up first (as on the bench).
  const firstSide = new Map<string, 'L' | 'R'>()
  for (const board of new Set(lines.map((line) => line.board))) {
    const left = lines.filter((line) => line.board === board && line.side === 'L').length
    const right = lines.filter((line) => line.board === board && line.side === 'R').length
    firstSide.set(board, left > right ? 'L' : 'R')
  }
  const strokes = new Map<string, Set<string>>()
  for (const line of lines) {
    const together = benchTogether(groupBoards[line.group], groupLength[line.group], depth)
    const rank = firstSide.get(line.board) === line.side ? 0 : 1
    const id = together ? `${line.group}|${rank}|${line.key}` : `${line.board}|${line.side}|${line.key}`
    strokes.set(id, (strokes.get(id) ?? new Set()).add(line.board))
  }
  return [...strokes.values()].map((boards) => boards.size)
}

function billCabinetHandles(
  fittings: InteriorFittings,
  doorCount: number,
  drawerCount: number,
  hardware: HardwareItem[],
  notes: string[],
  hardwareSettings: HardwareSettings,
) {
  // Doors that carry a mirror may be left without a handle.
  const mirror = fittings.doorMirror
  const bareDoors =
    mirror && mirrorLeavesNoPull(mirror) ? Math.min(doorCount, mirror.on ? mirror.on.length : doorCount) : 0
  const frontCount = doorCount - bareDoors + drawerCount
  if (frontCount <= 0) return
  const chosen = Object.values(fittings.handleOverrides).slice(0, frontCount)
  const rest = Math.max(0, frontCount - chosen.length)
  const fallback: PullSku = fittings.includeHandles === false ? 'none' : fittings.handleSku
  const skus: PullSku[] = [...chosen]
  if (fittings.includeHandles !== false) {
    for (let i = 0; i < rest; i += 1) skus.push(fallback)
  }
  const counts = new Map<Exclude<PullSku, 'none'>, number>()
  for (const sku of skus) {
    if (sku === 'none') continue
    counts.set(sku, (counts.get(sku) ?? 0) + 1)
  }
  for (const [sku, count] of counts) {
    const price = pullPriceEur(sku, hardwareSettings)
    const name = pullName(sku)
    const detail = pullDetail(sku) ?? 'по 1 на врата и на чекмедже'
    notes.push(`${name}: ${count} бр. · ${price.toFixed(2).replace('.', ',')} €/бр. · ${detail}`)
    hardware.push(pricedLine({ id: pullHardwareId(sku), name, unitPriceEur: price }, count, detail))
  }
}

/**
 * Handles on the doors that cover two joined cabinets. The cabinet itself has no doors then, so
 * its own handle count never had them. A door whose glass leaves no room gets none.
 */
export function billSpanDoorHandles(
  result: CabinetGeneratorResult,
  params: Record<string, unknown>,
  hardwareSettings: HardwareSettings,
): CabinetGeneratorResult {
  if (params.includeHandles === false) return result
  const sku = parsePullSku(params.handleSku)
  if (sku === 'none') return result
  const mirror = parseMirrorSpec(params.doorMirror)
  const bare = mirrorLeavesNoPull(mirror)
  let count = 0
  for (const panel of result.panels) {
    for (const key of panel.pieceKeys ?? []) {
      if (!key.startsWith('door-span-')) continue
      if (bare && mirrorCoversDoor(mirror, key)) continue
      count += 1
    }
  }
  if (count === 0) return result
  const price = pullPriceEur(sku, hardwareSettings)
  const name = pullName(sku)
  const detail = 'по 1 на обща врата (без тези с огледало през цялата широчина)'
  return {
    ...result,
    hardware: [...result.hardware, pricedLine({ id: pullHardwareId(sku), name, unitPriceEur: price }, count, detail)],
    notes: [...result.notes, `${name} на общите врати: ${count} бр. · ${price.toFixed(2).replace('.', ',')} €/бр.`],
  }
}

/**
 * The fillers beside an inner drawer stack: a strip of board on each side that carries a door hinge,
 * as tall as the compartment, from behind the hinge plate to the back. The slides go on it.
 */
function appendDrawerFillers(
  zone: { id: string; label: string; innerH: number },
  fill: { left: number; right: number },
  sideD: number,
  thickness: number,
  slideLength: number,
  setback: number,
  zoned: boolean,
  panels: GeneratedPanel[],
  hardware: HardwareItem[],
  notes: string[],
  hardwareSettings: HardwareSettings,
): void {
  const count = (fill.left > 0 ? 1 : 0) + (fill.right > 0 ? 1 : 0)
  if (count === 0) return
  const start = setback + DRAWER_FILLER_FRONT_SETBACK_MM
  const depth = Math.max(100, Math.round(sideD - start))
  const height = Math.round(zone.innerH)
  const where = zoned ? ` (${zone.label})` : ''
  const sides = fill.left > 0 && fill.right > 0 ? 'от двете страни' : fill.left > 0 ? 'отляво' : 'отдясно'
  panels.push({
    role: 'side',
    name: `Пълнеж за пантата${where}`,
    width: depth,
    height,
    quantity: count,
    canRotate: false,
    edges: edges({ left: true }, 'mm05'),
    note: `Кант 0.5 мм: предна. Лайсна ${formatMm(thickness)} мм ${sides} на чекмеджетата, от ${formatMm(start)} мм зад предния кант до гърба. Водачът ${formatMm(slideLength)} мм ляга целият на нея. Ако основата на панта е на тази височина, изрежи място за нея отпред.`,
    pieceKeys: [
      ...(fill.left > 0 ? [`filler-${zone.id}-left`] : []),
      ...(fill.right > 0 ? [`filler-${zone.id}-right`] : []),
    ],
  })
  const screws = count * 4
  hardware.push(
    fastenerLine({ ...SCREW_4X30, packPriceEur: hardwareSettings.smallScrew1000PackEur }, screws, 'Пълнеж за пантата — по 4'),
  )
  notes.push(
    `${zoned ? `${zone.label}: ` : ''}Пълнеж ${formatMm(thickness)} мм ${sides}: ${formatMm(height)} × ${formatMm(depth)} мм, водачът ${formatMm(slideLength)} мм ляга целият на него. Пантата на вратата е на същата страница и иначе пречи на чекмеджето; чекмеджетата и челата са по-тесни с ${formatMm(thickness * count)} мм.` +
      (depth < slideLength ? ` Внимание: пълнежът е по-къс от водача с ${formatMm(slideLength - depth)} мм.` : ''),
  )
}

/** One hanging fascia per column: innerW × railWidth, thickness as depth, 3 mm setback. */
export function appendHangingFascias(
  input: {
    columns: { innerW: number }[]
    railWidth: number
    fallbackInnerW: number
    hardwareSettings: HardwareSettings
  },
  panels: GeneratedPanel[],
  hardware: HardwareItem[],
  notes: string[],
): { screws: number; bayCount: number } {
  const bayCount = Math.max(1, input.columns.length)
  const R = input.railWidth
  const byWidth = new Map<number, string[]>()
  input.columns.forEach((col, i) => {
    const w = exactMm(col.innerW > 0 ? col.innerW : input.fallbackInnerW)
    const keys = byWidth.get(w) ?? []
    keys.push(`fascia-${i}`)
    byWidth.set(w, keys)
  })
  for (const [w, keys] of byWidth) {
    panels.push({
      role: 'rail',
      name: bayCount > 1 ? 'Бленда надолу (част)' : 'Бленда надолу',
      width: w,
      height: R,
      quantity: keys.length,
      pieceKeys: keys,
      canRotate: false,
      edges: edges({ bottom: true }),
      note:
        bayCount > 1
          ? `Кант: долната дълга страна. Виси надолу ${R} мм, ${FASCIA_SETBACK_MM} мм навътре от предния край. Във всяка колона.`
          : `Кант: долната дълга страна. Виси надолу ${R} мм, ${FASCIA_SETBACK_MM} мм навътре от предния край. За шкаф под мивка.`,
    })
  }
  const screws = confirmatCount(R) * 2 * bayCount
  hardware.push(
    fastenerLine(
      { ...SCREW_5X60, packPriceEur: input.hardwareSettings.screw5x60_500PackEur },
      screws,
      bayCount > 1 ? `Бленда надолу · ${bayCount} колони` : 'Бленда надолу',
    ),
  )
  notes.push(
    bayCount > 1
      ? `Бленда надолу във всяка колона: ${R} мм височина × дебелина на плоскостта, ${FASCIA_SETBACK_MM} мм навътре от предния край. Хваща се с 5×60 през страниците.`
      : `Бленда надолу вместо плот: ${R} мм от горе надолу × дебелина на плоскостта, ${FASCIA_SETBACK_MM} мм навътре от предния край. Хваща се с 5×60 през страниците.`,
  )
  return { screws, bayCount }
}

function countByHeight(heights: number[]): [number, number][] {
  const counts = new Map<number, number>()
  for (const h of heights) counts.set(h, (counts.get(h) ?? 0) + 1)
  return [...counts.entries()]
}

export function shelfRuleSection(): RuleSection {
  const T = DEFAULT_PANEL_THICKNESS
  const sideD = 400
  const hingedInset = shelfFrontInsetMm({ doorStyle: 'hinged' })
  const slidingInset = shelfFrontInsetMm({ doorStyle: 'sliding' })
  const partitionD = sideD - SLIDING_PARTITION_SETBACK_MM
  const innerH = 600
  const gap = evenShelfGap(innerH, 2, T)
  return {
    id: 'shelves',
    title: 'Рафтове и разделители',
    blocks: [
      {
        title: 'Дълбочина на рафт',
        lines: [
          `Фиксираният рафт е колкото страницата. Подвижният рафт е по-плитък от страницата, на която седи. По подразбиране ${DEFAULT_SHELF_FRONT_INSET} мм при обикновен шкаф: страница ${sideD} мм дава рафт ${formatMm(shelfPanelDepth(sideD, T, hingedInset))} мм.`,
          `Горен кухненски шкаф: по подразбиране ${KITCHEN_WALL_SHELF_FRONT_INSET} мм, защото е плитък. Страница 300 мм дава рафт ${formatMm(shelfPanelDepth(300, T, KITCHEN_WALL_SHELF_FRONT_INSET))} мм.`,
          `При плъзгащи врати сравнението е с вътрешната страница (с ${SLIDING_PARTITION_SETBACK_MM} мм по-плитка) и подразбирането е ${SLIDING_SHELF_FROM_PARTITION_MM} мм: от ${formatMm(partitionD)} мм става ${formatMm(shelfPanelDepth(partitionD, T, slidingInset))} мм.`,
          `0 мм прави рафта наравно със страницата (${formatMm(shelfPanelDepth(sideD, T, 0))} мм). Рафтът не става по-тънък от дебелината на плоскостта.`,
          'Кант: само предната видима страна.',
        ],
      },
      {
        title: 'Подвижни рафтове',
        lines: [
          `Поравно: (светъл отвор − брой × дебелина) / (брой + 1). Отвор ${innerH} мм и 2 рафта по ${T} мм: процеп ${formatMm(gap)} мм отдолу, между тях и отгоре.`,
          `Най-много ${MAX_SHELVES} рафта. На всеки рафт ${SHELF_PINS_PER_SHELF} рафтоносача.`,
        ],
      },
      {
        title: 'Фиксиран рафт и разделител',
        lines: [
          `До ${MAX_FIXED_SHELVES} фиксирани рафта в една колона и до ${MAX_PARTITIONS} разделителни страници. Между тях остават поне ${MIN_ZONE_CLEAR_MM} мм.`,
          '„По средата“ слага фиксирания рафт с равни празнини над и под него.',
          `Фиксираният рафт се хваща с 5×60 през страниците: при дълбочина ${sideD} мм това е ${confirmatCount(sideD)} винта на страна.`,
          'Разделителят сяда на дъното като вътрешна страница. Кант 0.5 мм: предна и горна. Винтове 5×60 в двата му края.',
        ],
      },
    ],
  }
}
