import type { BoardKind, EdgeBandingSides } from '@/types'
import type { CabinetPartColors } from './colors'
import type { AssemblyStep } from '@/lib/assembly-time'
import type { CabinetZoneId, DoorSpan, FixedShelfSpec, MovableShelfSpec, ClothesRailSpec, PartitionSpec, ZoneFittings } from './zones'
import { formatMm } from '../utils'

/** Actual working hours counted per day (breaks are not billed). */
export const WORK_HOURS_PER_DAY = 5

export const DEFAULT_PANEL_THICKNESS = 18
export const DEFAULT_RAIL_WIDTH = 100
export const DEFAULT_LEG_HEIGHT = 100
/** Front edge banding on a covering top (плот), mm. */
export const TOP_EDGE_BAND_MM = 2
/**
 * Door / drawer front sits this far in front of the sides:
 * panel thickness + top edge banding. At 18 mm stock → 20 mm, so a 400 mm
 * cabinet has 380 mm sides.
 */
export function frontDoorOverhang(thickness: number): number {
  return thickness + TOP_EDGE_BAND_MM
}

/** Whether the typed depth includes an overlay door, or the cabinet has none. */
export type DepthMode = 'without-door' | 'with-door' | 'no-doors'

export function parseDepthMode(value: unknown): DepthMode | undefined {
  return value === 'with-door' || value === 'without-door' || value === 'no-doors' ? value : undefined
}

/**
 * Kitchen carcasses are flush, so a depth typed together with the door is the
 * finished size and the box itself is shorter by the door.
 * Sliding doors do not use this: the typed depth already includes the mechanism,
 * and inner sides are shorter by the track setback instead.
 */
export function flushCarcassDepth(depth: number, thickness: number, mode: unknown): number {
  if (mode !== 'with-door') return depth
  return Math.max(thickness, depth - frontDoorOverhang(thickness))
}
/** Lower kitchen shelves start this far back from the front edge. */
export const DEFAULT_SHELF_FRONT_INSET = 50
/** Upper kitchen cabinets are shallow: their movable shelves are only 20 mm shallower than the sides. */
export const KITCHEN_WALL_SHELF_FRONT_INSET = 20

export type CabinetCategory = 'kitchen-base' | 'kitchen-wall' | 'wardrobe' | 'other'

/**
 * Горен край на корпуса.
 * Кухня: `rails` (две хоризонтални бленди назад), `none`, `fascia` (една бленда надолу).
 * Нощно/секция: `panel` (плот), `none`, `fascia`.
 */
export type CabinetTopStyle = 'rails' | 'panel' | 'none' | 'fascia'

/** Бленда надолу се слага 2–3 мм навътре от предния край, не наравно с него. */
export const FASCIA_SETBACK_MM = 3

/** Kitchen base: `panel` is one board between the sides, in place of the two rails. */
export function parseKitchenTopStyle(raw: unknown): CabinetTopStyle {
  return raw === 'none' || raw === 'fascia' || raw === 'panel' ? raw : 'rails'
}

export function parseBoxTopStyle(raw: unknown): CabinetTopStyle {
  return raw === 'none' || raw === 'fascia' ? raw : 'panel'
}

/**
 * Светъл отвор над дъното на долен кухненски шкаф: двете бленди или плоскостта между
 * страниците заемат още една дебелина.
 */
export function kitchenClearInnerH(outerH: number, thickness: number, topStyle: CabinetTopStyle): number {
  return kitchenTopBetweenSides(topStyle) ? outerH - 2 * thickness : outerH - thickness
}

/** Two rails or one board, both between the sides at the top: the fronts cover their edge. */
export function kitchenTopBetweenSides(topStyle: CabinetTopStyle): boolean {
  return topStyle === 'rails' || topStyle === 'panel'
}

export type PanelRole =
  | 'bottom'
  | 'side'
  | 'rail'
  | 'top'
  | 'back'
  | 'shelf'
  | 'plinth'
  | 'door'
  | 'sliding-door'
  | 'drawer-front'
  | 'drawer-side'
  | 'drawer-back'
  | 'drawer-bottom'

/**
 * Which piece is the outer (външна) / covering one. The inner (вътрешна)
 * panel goes into the outer; confirmat 5×60 is drilled through the outer
 * into the inner. Kitchen base: bottom is outer. Nightstand: sides are outer
 * to the bottom, top is outer to the sides.
 */
export interface JoineryConfig {
  /**
   * Bottom ↔ left/right sides.
   * `bottom-covers-sides`: bottom is outer (full width), sides sit on it, screws from below.
   * `sides-cover-bottom`: sides are outer (full height), bottom fits between them, screws from the sides.
   */
  bottomSides: 'bottom-covers-sides' | 'sides-cover-bottom'
  /**
   * Top rails / top panel ↔ sides.
   * `rails-between-sides`: rails/top are inner (fit between the sides).
   * `rails-cover-sides`: rails/top are outer (sit on the sides, full width).
   */
  topSides: 'rails-between-sides' | 'rails-cover-sides'
  /**
   * Depth alignment of sides vs bottom.
   * `flush`: both full depth (front edge of the bottom stays visible).
   */
  depth: 'flush' | 'sides-cover-bottom' | 'bottom-covers-sides'
}

export interface CabinetDimensions {
  /** Outer carcass width, mm */
  width: number
  /** Outer carcass height without legs, mm */
  height: number
  /** Outer carcass depth, mm */
  depth: number
  thickness: number
}

export type EdgeSideName = 'top' | 'bottom' | 'left' | 'right'
export type EdgeThickness = 'mm2' | 'mm05'

/** Edge flags relative to the generated part: top/bottom = width edges, left/right = height edges. */
export interface PanelEdgePlan {
  top: boolean
  bottom: boolean
  left: boolean
  right: boolean
  thickness: EdgeThickness
  /** Per-side thickness. The front of a side panel is `left`. */
  sideThickness?: Partial<Record<EdgeSideName, EdgeThickness>>
}

export function edgeSideThickness(plan: PanelEdgePlan, side: EdgeSideName): EdgeThickness {
  return plan.sideThickness?.[side] ?? plan.thickness
}

/** Sides, doors and fronts: the grain runs top to bottom, so that length is written first. */
const GRAIN_ALONG_HEIGHT = new Set<PanelRole>(['side', 'door', 'sliding-door', 'drawer-front'])

/**
 * Cutting size: length along the grain first, width across it second.
 * A side's length is its height. A shelf's length is already its width.
 */
export function grainLengthFirst(panel: GeneratedPanel): { width: number; height: number; edges: PanelEdgePlan } {
  if (!GRAIN_ALONG_HEIGHT.has(panel.role)) {
    return { width: panel.width, height: panel.height, edges: panel.edges }
  }
  const side = panel.edges.sideThickness
  const moved: Partial<Record<EdgeSideName, EdgeThickness>> = {}
  if (side?.left) moved.top = side.left
  if (side?.right) moved.bottom = side.right
  if (side?.top) moved.left = side.top
  if (side?.bottom) moved.right = side.bottom
  return {
    width: panel.height,
    height: panel.width,
    edges: {
      top: panel.edges.left,
      bottom: panel.edges.right,
      left: panel.edges.top,
      right: panel.edges.bottom,
      thickness: panel.edges.thickness,
      ...(Object.keys(moved).length > 0 ? { sideThickness: moved } : {}),
    },
  }
}

export interface GeneratedPanel {
  role: PanelRole
  /** Short name shown on the cutting list, e.g. "Дъно" */
  name: string
  width: number
  height: number
  quantity: number
  canRotate: boolean
  edges: PanelEdgePlan
  note?: string
  /** Defaults to chipboard (ПДЧ). */
  material?: BoardKind
  /** Workshop decor. Doors can differ from the carcass. */
  finishId?: string
  /**
   * One drawing piece per copy, in quantity order.
   * A board chosen on that piece replaces the carcass or front decor for that copy only.
   */
  pieceKeys?: string[]
  /** Movable shelves: where each shelf sits in the cabinet, one entry per shelf (for repeat pricing). */
  pinRows?: string[]
  /** Group ID for visually related panels (e.g., combined cutting) */
  groupId?: string
  /** If true, this panel is for reference only and should not be included in cutting layout */
  excludeFromCutting?: boolean
  /** Bought piece that is still edged in the workshop, so its edge metres stay in the price. */
  billEdges?: boolean
  /** Visual highlight color for grouping (e.g., 'red', 'blue') */
  highlightColor?: string
  /** Cut-out for a cooker hood / duct, drawn on the panel and noted on the list. */
  hole?: PanelHole
}

export type PanelHole =
  | { kind: 'round'; diameter: number }
  | { kind: 'rect'; width: number; height: number }

export function panelHoleNote(hole: PanelHole): string {
  return hole.kind === 'round'
    ? `Отвор Ø${formatMm(hole.diameter)} мм в средата (въздуховод).`
    : `Отвор ${formatMm(hole.width)} × ${formatMm(hole.height)} мм в средата (абсорбатор).`
}

export function panelHoleFits(
  panelW: number,
  panelD: number,
  hole: PanelHole,
  margin = 16,
): boolean {
  if (hole.kind === 'round') {
    return hole.diameter + margin * 2 <= Math.min(panelW, panelD)
  }
  return hole.width + margin * 2 <= panelW && hole.height + margin * 2 <= panelD
}

export interface HardwareItem {
  /** Catalog id when the item is priced (e.g. screw-5x60). */
  id?: string
  name: string
  quantity: number
  /** EUR per piece; omit until the workshop price is known. */
  unitPriceEur?: number
  note?: string
}

/**
 * Minutes per cabinet. Cutting and edging are derived from sheet usage
 * (40 min and 30 min per full plate). Assembly is the sum of `assemblySteps`.
 */
export interface LaborEstimate {
  cuttingMinutes: number | null
  edgingMinutes: number | null
  assemblyMinutes: number | null
  /** Individual drawing and assembly operations from the workshop settings. */
  assemblySteps?: AssemblyStep[]
}

export interface CabinetGeneratorResult {
  panels: GeneratedPanel[]
  joinery: JoineryConfig
  hardware: HardwareItem[]
  labor: LaborEstimate
  notes: string[]
}

export interface CabinetTypeDefinition {
  id: string
  name: string
  category: CabinetCategory
  description: string
  defaultParams: Record<string, unknown>
  /** `cabinets`: all of the project, for what is bought for several of them at once. */
  generate: (params: Record<string, unknown>, settings?: unknown, cabinets?: readonly { typeId: string; params: Record<string, unknown> }[]) => CabinetGeneratorResult
}

export interface KitchenBaseParams {
  width: number
  height: number
  depth: number
  thickness: number
  /** 100 or 150 typically */
  legHeight: number
  /** Front/back top rail depth, mm (the 10 cm бленди). Also the hanging fascia height. */
  railWidth: number
  /** Default `rails`. `none` = open top. `fascia` = one rail hanging down (sink cabinet). */
  topStyle: CabinetTopStyle
  /** Фуга from the underside of the worktop to the top of the door / top drawer front, mm. Default 5. */
  doorTopGap?: number
  /** Evenly spaced shelves, or pin-shelf count when `movableShelves` is set. */
  shelfCount: number
  /** Pin shelves at given offsets; empty + shelfCount → even gaps. */
  movableShelves: MovableShelfSpec[]
  /** 3 mm hardboard back. */
  hasBack: boolean
  /** A bought pull-out rack for bottles: always 160 wide, one front fixed to the rack, nothing else inside. */
  bottlePullout?: boolean
  /** Nail the hardboard back every 12 cm. */
  nailBack: boolean
  /** 0 = no doors, otherwise 1–4 hinged leaves in the opening. */
  doorCount: 0 | 1 | 2 | 3 | 4
  /** Drawer front heights in mm, top to bottom. Empty = no drawers. Independent of doors. */
  drawerFrontHeights: number[]
  /** Cut stacked drawer fronts (and a matching-width door) from one board for continuous grain. */
  cutFromOneBoard: boolean
  /** When true (default), 1 ordinary handle per door and per drawer is added to the price. */
  includeHandles: boolean
  handleSku?: import('@/lib/cabinets/pulls').PullSku
  pullPlace?: import('@/lib/cabinets/pulls').PullPlace
  handleOverrides?: Record<string, import('@/lib/cabinets/pulls').PullSku>
  /** Clothes hanging rail between the sides. */
  hasClothesRail: boolean
  clothesRails: ClothesRailSpec[]
  /** Runner type when the cabinet has a drawer. */
  slideKind: 'roller' | 'soft-full' | 'soft-partial'
  /** Runner length in mm (must fit in carcass depth). */
  slideLength: number
  /** Up to 2 shelves screwed through the sides. */
  fixedShelves: FixedShelfSpec[]
  partitions: PartitionSpec[]
  /** Full-height doors vs doors only on some compartments. */
  doorSpan: DoorSpan
  zones: Partial<Record<CabinetZoneId, ZoneFittings>>
  colors: CabinetPartColors
  dimFontScale: number
  [key: string]: unknown
}

export const EMPTY_EDGES: EdgeBandingSides = {
  top: false,
  bottom: false,
  left: false,
  right: false,
}

export function emptyLabor(): LaborEstimate {
  return {
    cuttingMinutes: null,
    edgingMinutes: null,
    assemblyMinutes: null,
    assemblySteps: [],
  }
}

export function edges(
  sides: Partial<Pick<PanelEdgePlan, 'top' | 'bottom' | 'left' | 'right'>>,
  thickness: PanelEdgePlan['thickness'] = 'mm2',
): PanelEdgePlan {
  return {
    top: !!sides.top,
    bottom: !!sides.bottom,
    left: !!sides.left,
    right: !!sides.right,
    thickness,
  }
}
