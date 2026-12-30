import type { BoardKind, PackingResult, Sheet } from '@/types'
import { exactMm, formatMm } from '../utils'
import type { RuleBlock, RuleSection } from './rule-text'
import { KERF } from '@/lib/packing/types'
import {
  HANDLES_PER_DOOR,
  HANDLES_PER_DRAWER,
  SCREWS_35X16_PER_DRAWER_SOFT,
  SCREWS_35X20_PER_DRAWER_NORMAL,
  SCREWS_4X16_PER_DRAWER_SOFT,
  SLIDES_PER_DRAWER,
} from './hardware'

export type { BoardKind }

export const DEFAULT_CHIPBOARD_WIDTH = 2780
export const DEFAULT_CHIPBOARD_HEIGHT = 2040
export const DEFAULT_CHIPBOARD_PRICE_EUR = 86

export const DEFAULT_HARDBOARD_WIDTH = 2800
export const DEFAULT_HARDBOARD_HEIGHT = 2070
export const DEFAULT_HARDBOARD_PRICE_EUR = 20
export const DEFAULT_HARDBOARD_THICKNESS = 3

/** Thick edge banding (2 mm). */
export const EDGE_PRICE_MM2_EUR = 0.7
/** Regular edge banding (0.5 mm). */
export const EDGE_PRICE_MM05_EUR = 0.35

/** Saw time for one full chipboard sheet. */
export const CUTTING_MINUTES_PER_SHEET = 40
/** Saw time for one full hardboard sheet. */
export const HARDBOARD_CUTTING_MINUTES_PER_SHEET = 20
/** Edgebander time for one full chipboard sheet (hardboard is not edged). */
export const EDGING_MINUTES_PER_SHEET = 30

/**
 * Overlay door / front sizing — keep in sync with `.cursor/rules/door-fronts.mdc`.
 * Cut size is before banding; banding is glued on after the saw.
 *
 * Height: bottom of the door sits at 0 on the opening; subtract DOOR_CLEARANCE_TOP
 * at the top (фуга), then DOOR_EDGE_MM on top and bottom for banding.
 * When the top overhangs the sides, the opening's top is the underside of the top.
 * Width: DOOR_GAP_X total (DOOR_SIDE_GAP_EACH each side), then banding on both sides.
 */
/** Фуга at the top of a door (and of the topmost front in a stack), mm. */
export const DOOR_CLEARANCE_TOP = 3
/** Kitchen base: фуга from the underside of the worktop to the top of the door, mm (default). */
export const KITCHEN_BASE_DOOR_TOP_GAP = 5

/** Kitchen base фуга under the worktop, from saved params. Older saves get the default. */
export function kitchenBaseDoorTopGap(raw: unknown): number {
  const n = typeof raw === 'number' ? raw : raw == null || raw === '' ? NaN : Number(raw)
  if (!Number.isFinite(n) || n < 0) return KITCHEN_BASE_DOOR_TOP_GAP
  return Math.min(50, Math.round(n * 10) / 10)
}

/** How much lower than the usual top фуга the fronts of a kitchen base start, mm. */
export function kitchenBaseFrontTopExtra(raw: unknown): number {
  return kitchenBaseDoorTopGap(raw) - DOOR_CLEARANCE_TOP
}
/** Фуга at the bottom of a door, mm. Door sits at 0 on the opening. */
export const DOOR_CLEARANCE_BOTTOM = 0
/** Total side фуга subtracted from each door's share of the width, mm. */
export const DOOR_GAP_X = 3
/** Left / right share of DOOR_GAP_X, mm. */
export const DOOR_SIDE_GAP_EACH = 1.5
/**
 * Inner drawer front: sits between the sides (does not cover their edge banding).
 * Total side фуга, mm.
 */
export const INNER_DRAWER_GAP_X = 6
/** Left / right share of INNER_DRAWER_GAP_X, mm. */
export const INNER_DRAWER_SIDE_GAP_EACH = 3
/** Under a door or a drawer front between the sides, or it rubs on the board it stands over. */
export const INNER_FRONT_BOTTOM_GAP = 3
/** Gap between stacked fronts (drawer–drawer or drawer–door), mm. */
export const DRAWER_DOOR_GAP = 3
/** Default finished drawer-front height when adding a drawer, mm. */
export const DEFAULT_DRAWER_FRONT_HEIGHT = 150
/** Practical upper bound for stacked drawers in one carcass. */
export const MAX_DRAWERS = 6
/** Max evenly spaced shelves. */
export const MAX_SHELVES = 8
/** Extra mm between stacked fronts when first cut as one board, then resawn after edging. */
export const COMBINED_FRONT_SAW_BUFFER = 6
/** Thick (2 mm) banding on one edge. */
export const DOOR_EDGE_MM = 2
/** 2 mm banding on both opposite edges. */
export const DOOR_EDGE_BOTH = DOOR_EDGE_MM * 2

/** Drawer box rails sit this much shorter than the drawer front, mm — then the height is rounded to 10. */
export const DRAWER_RAIL_BELOW_FRONT = 50
/** Rail cut height is always a multiple of this, mm. */
export const DRAWER_RAIL_HEIGHT_STEP = 10
/** Clearance each side of a roller slide, mm. */
export const ROLLER_SLIDE_SIDE_GAP = 12.5
/** Clearance each side of a soft-close slide, mm. */
export const SOFT_SLIDE_SIDE_GAP = 5
/** Soft-close outer rails are this much shorter than the slide, mm. */
export const SOFT_SLIDE_OUTER_RAIL_SHORTEN = 10
/** Soft-close inner rails are this much shorter in height than the outer rails (groove for the back). */
export const SOFT_INNER_RAIL_HEIGHT_DROP = 14

export function sheetKind(sheet: Pick<Sheet, 'kind'> | undefined): BoardKind {
  return sheet?.kind === 'hardboard' ? 'hardboard' : 'chipboard'
}

export function partKind(part: { kind?: BoardKind } | undefined): BoardKind {
  return part?.kind === 'hardboard' ? 'hardboard' : 'chipboard'
}

export function defaultSheetPrice(kind: BoardKind): number {
  return kind === 'hardboard' ? DEFAULT_HARDBOARD_PRICE_EUR : DEFAULT_CHIPBOARD_PRICE_EUR
}

export function normalizeSheet(sheet: Sheet): Sheet {
  const kind = sheetKind(sheet)
  const rawPrice =
    typeof sheet.priceEur === 'number' && Number.isFinite(sheet.priceEur) && sheet.priceEur >= 0
      ? sheet.priceEur
      : defaultSheetPrice(kind)
  const price = kind === 'hardboard' && rawPrice === 0 ? defaultSheetPrice(kind) : rawPrice
  return {
    ...sheet,
    kind,
    priceEur: price,
    quantity: sheet.quantity ?? 1,
    hasGrain: sheet.hasGrain !== false,
  }
}

export function sheetAreaM2(width: number, height: number): number {
  return (width * height) / 1_000_000
}

export function sheetFraction(usedAreaM2: number, sheetWidth: number, sheetHeight: number): number {
  const full = sheetAreaM2(sheetWidth, sheetHeight)
  if (full <= 0 || usedAreaM2 <= 0) return 0
  return usedAreaM2 / full
}

/**
 * How many sheets to bill for the used area.
 * Whole-sheet mode rounds up (3.5 used → 4 bought).
 */
export function billedSheetCount(
  usedAreaM2: number,
  sheetWidth: number,
  sheetHeight: number,
  billWholeSheets = false,
): number {
  const frac = sheetFraction(usedAreaM2, sheetWidth, sheetHeight)
  if (frac <= 0) return 0
  if (!billWholeSheets) return frac
  const rounded = Math.round(frac * 1e6) / 1e6
  return Math.max(1, Math.ceil(rounded - 1e-9))
}

/** The cut wastes some board: without a cutting plan, this much more than the bare area is bought. */
export const SHEET_WASTE_RESERVE = 0.15

/** Sheets of one colour that the cutting plan used, or null when there is no plan. */
export function plannedSheetCount(plan: PackingResult | null | undefined, finishId?: string | null): number | null {
  if (!plan || plan.sheets.length === 0) return null
  const count = finishId === null ? plan.sheets.length : plan.sheets.filter((sheet) => (sheet.finishId ?? undefined) === finishId).length
  return count > 0 ? count : null
}

/**
 * Whole sheets to buy, the same in the deposit and the shopping list: as many as the cutting plan
 * used, or without a plan the area with 15% for the cut, rounded up.
 */
export function sheetsToBuy(usedAreaM2: number, sheetWidth: number, sheetHeight: number, planned: number | null): number {
  if (planned != null && planned > 0) return planned
  const frac = sheetFraction(usedAreaM2, sheetWidth, sheetHeight)
  if (!(frac > 0)) return 0
  return Math.max(1, Math.ceil(Math.round(frac * (1 + SHEET_WASTE_RESERVE) * 1e6) / 1e6 - 1e-9))
}

/** Price of used board as a fraction of one full sheet, or of whole bought sheets. */
export function usedBoardCostEur(
  usedAreaM2: number,
  sheetWidth: number,
  sheetHeight: number,
  sheetPriceEur: number,
  billWholeSheets = false,
): number {
  if (sheetPriceEur <= 0) return 0
  return billedSheetCount(usedAreaM2, sheetWidth, sheetHeight, billWholeSheets) * sheetPriceEur
}

export function edgeBandingCostEur(
  mm2Meters: number,
  mm05Meters: number,
  prices?: { mm2?: number; mm05?: number },
): number {
  const mm2 = prices?.mm2 ?? EDGE_PRICE_MM2_EUR
  const mm05 = prices?.mm05 ?? EDGE_PRICE_MM05_EUR
  return mm2Meters * mm2 + mm05Meters * mm05
}

export function createHardboardSheet(id: string, priceEur?: number): Sheet {
  return {
    id,
    width: DEFAULT_HARDBOARD_WIDTH,
    height: DEFAULT_HARDBOARD_HEIGHT,
    quantity: 1,
    kind: 'hardboard',
    priceEur: priceEur ?? DEFAULT_HARDBOARD_PRICE_EUR,
  }
}

export function firstSheetOfKind(sheets: Sheet[], kind: BoardKind): Sheet | undefined {
  return sheets.map(normalizeSheet).find((s) => sheetKind(s) === kind)
}

export function referenceSheet(
  sheets: Sheet[],
  kind: BoardKind,
): { width: number; height: number; priceEur: number } {
  const found = firstSheetOfKind(sheets, kind)
  if (found) {
    return {
      width: found.width,
      height: found.height,
      priceEur: found.priceEur ?? defaultSheetPrice(kind),
    }
  }
  if (kind === 'hardboard') {
    return {
      width: DEFAULT_HARDBOARD_WIDTH,
      height: DEFAULT_HARDBOARD_HEIGHT,
      priceEur: DEFAULT_HARDBOARD_PRICE_EUR,
    }
  }
  return {
    width: DEFAULT_CHIPBOARD_WIDTH,
    height: DEFAULT_CHIPBOARD_HEIGHT,
    priceEur: DEFAULT_CHIPBOARD_PRICE_EUR,
  }
}

export type DoorCount = 0 | 1 | 2 | 3 | 4
/** Hinged leaves in one opening. */
export type DoorLeafCount = Exclude<DoorCount, 0>

export function parseDoorCount(value: unknown): DoorCount {
  const n = typeof value === 'number' ? value : Number.parseInt(String(value ?? ''), 10)
  if (n === 1 || n === 2 || n === 3 || n === 4) return n
  return 0
}

export function doorLeafCount(value: DoorCount): DoorLeafCount | null {
  return value === 0 ? null : value
}

/** Lowercase count used in notes: „една врата“, „четири врати“. */
export function doorLeafWord(count: number): string {
  if (count === 1) return 'една врата'
  if (count === 2) return 'две врати'
  if (count === 3) return 'три врати'
  if (count === 4) return 'четири врати'
  return `${count} врати`
}

/** 0–MAX_SHELVES evenly spaced shelves. */
export function parseShelfCount(value: unknown): number {
  const n = typeof value === 'number' ? value : Number.parseInt(String(value ?? ''), 10)
  if (!Number.isFinite(n) || n <= 0) return 0
  return Math.min(MAX_SHELVES, Math.floor(n))
}

/**
 * Hardboard back cut: full outer width × height.
 * With a plinth, the plinth zone is not covered (height minus plinth).
 * With legs, the whole back is covered.
 */
export function hardboardCutSize(
  cabinetWidth: number,
  cabinetHeight: number,
  plinthHeight = 0,
): { width: number; height: number } {
  return {
    width: cabinetWidth,
    height: Math.max(1, cabinetHeight - Math.max(0, plinthHeight)),
  }
}

/** The back stops this far from each outer edge of the cabinet and from the middle of a joint. */
export const BACK_EDGE_GAP_MM = 1

/** Nails along the back, every 12 cm. */
export const BACK_NAIL_SPACING_MM = 120
/** One hardboard piece stays at most this wide when a divider can take the joint. */
export const BACK_PIECE_MAX_WIDTH_MM = 1000
/** Seconds to drive one nail into a single back. */
export const BACK_NAIL_SECONDS = 10
/** Seconds per nail where two backs meet and both sides are nailed at an angle. */
export const BACK_JOINT_NAIL_SECONDS = 15

/** One nail per 12 cm of a run, at least one when the run has length. */
export function backNailCount(lengthMm: number): number {
  if (!(lengthMm > 0)) return 0
  return Math.max(1, Math.round(lengthMm / BACK_NAIL_SPACING_MM))
}

export type HardboardPiece = { width: number; height: number }

/**
 * Pieces of the back. Over 1 m, a full-height divider becomes the joint so no
 * piece is wider than 1 m when a divider sits inside that span. A bay that is
 * already wider than 1 m stays one piece.
 */
export function splitHardboardSpans(
  width: number,
  dividerCentersMm: number[],
): { x0: number; x1: number }[] {
  const W = Math.max(0, width)
  const maxW = BACK_PIECE_MAX_WIDTH_MM
  const xs = dividerCentersMm.filter((x) => x > 0.5 && x < W - 0.5).sort((a, b) => a - b)
  if (!(W > maxW) || xs.length === 0) return [{ x0: 0, x1: W }]
  const cuts = [0]
  let start = 0
  while (W - start > maxW + 0.5) {
    const within = xs.filter((x) => x > start + 0.5 && x - start <= maxW + 0.5)
    const next = within.length > 0 ? within[within.length - 1]! : xs.find((x) => x > start + 0.5)
    if (next == null || next >= W - 0.5) break
    cuts.push(next)
    start = next
  }
  cuts.push(W)
  return cuts.slice(0, -1).map((x0, i) => ({ x0, x1: cuts[i + 1]! }))
}

function isJointEdge(x: number, width: number, dividerCentersMm: number[]): boolean {
  if (x <= 0.5 || x >= width - 0.5) return false
  return dividerCentersMm.some((center) => Math.abs(center - x) < 0.5)
}

/** Cut sizes plus the nail count for the frame, dividers, shelves and joints. */
export function planHardboardBack(input: {
  width: number
  height: number
  dividerCentersMm?: number[]
  partialLengthsMm?: number[]
  shelfLengthsMm?: number[]
  nailSeconds?: number
  jointNailSeconds?: number
}): { pieces: HardboardPiece[]; straightNails: number; jointNails: number; minutes: number } {
  const width = Math.max(0, input.width)
  const height = Math.max(1, input.height)
  const dividers = input.dividerCentersMm ?? []
  const spans = splitHardboardSpans(width, dividers)
  const pieces: HardboardPiece[] = []
  let used = 0
  spans.forEach((span, index) => {
    const pieceW =
      index === spans.length - 1 ? Math.max(0, exactMm(width - used)) : exactMm(span.x1 - span.x0)
    if (index < spans.length - 1) used += pieceW
    // The back is nailed over the sides, the top and the bottom, 1 mm in from every edge; where two
    // pieces meet on a divider each stops 1 mm short of its middle.
    pieces.push({
      width: Math.max(1, exactMm(pieceW - 2 * BACK_EDGE_GAP_MM)),
      height: Math.max(1, exactMm(height - 2 * BACK_EDGE_GAP_MM)),
    })
  })
  let straightNails = 0
  let jointNails = 0
  for (const span of spans) {
    straightNails += backNailCount(span.x1 - span.x0) * 2
    const left = backNailCount(height)
    const right = backNailCount(height)
    if (isJointEdge(span.x0, width, dividers)) jointNails += left
    else straightNails += left
    if (isJointEdge(span.x1, width, dividers)) jointNails += right
    else straightNails += right
  }
  for (const center of dividers) {
    const joint = spans.some(
      (span) =>
        (Math.abs(span.x0 - center) < 0.5 && span.x0 > 0.5) ||
        (Math.abs(span.x1 - center) < 0.5 && span.x1 < width - 0.5),
    )
    if (!joint) straightNails += backNailCount(height)
  }
  for (const length of input.partialLengthsMm ?? []) straightNails += backNailCount(length)
  for (const length of input.shelfLengthsMm ?? []) straightNails += backNailCount(length)
  const nailSeconds = input.nailSeconds ?? BACK_NAIL_SECONDS
  const jointSeconds = input.jointNailSeconds ?? BACK_JOINT_NAIL_SECONDS
  const minutes = (straightNails * nailSeconds + jointNails * jointSeconds) / 60
  return { pieces, straightNails, jointNails, minutes }
}

export type DoorCutOpts = {
  /**
   * When false, only overlay gaps are subtracted — finished size for a bought door.
   * Default true: also subtract 2+2 mm for workshop edge banding.
   */
  subtractEdge?: boolean
  /** Inner front: opening is between the sides; 3+3 mm gaps instead of overlay 1.5+1.5. */
  inset?: boolean
}

export type DrawerFrontCutOpts = DoorCutOpts

export function drawerFrontGapX(inset: boolean): number {
  return inset ? INNER_DRAWER_GAP_X : DOOR_GAP_X
}

export function drawerFrontSideGapEach(inset: boolean): number {
  return inset ? INNER_DRAWER_SIDE_GAP_EACH : DOOR_SIDE_GAP_EACH
}

function doorEdgeDeduction(opts?: DoorCutOpts): number {
  return opts?.subtractEdge === false ? 0 : DOOR_EDGE_BOTH
}

/** Finished/cut width of one door from the opening it sits in. */
export function doorCutWidth(openingWidth: number, doorCount: number, opts?: DoorCutOpts): number {
  const edge = doorEdgeDeduction(opts)
  if (opts?.inset) {
    const between = Math.max(0, doorCount - 1) * DRAWER_DOOR_GAP
    return (openingWidth - INNER_DRAWER_GAP_X - between) / doorCount - edge
  }
  return openingWidth / doorCount - DOOR_GAP_X - edge
}

/** Cut size (before 2 mm banding on all four edges), or finished size when `subtractEdge` is false. */
export function doorCutSize(
  openingWidth: number,
  cabinetHeight: number,
  doorCount: number,
  opts?: DoorCutOpts,
): { width: number; height: number } {
  const edge = doorEdgeDeduction(opts)
  return {
    width: doorCutWidth(openingWidth, doorCount, opts),
    height: cabinetHeight - DOOR_CLEARANCE_TOP - DOOR_CLEARANCE_BOTTOM - edge,
  }
}

/** Short Bulgarian note of the overlay + banding rule, for prices and dialogs. */
export function doorCutRuleNote(opts?: {
  withDrawerGaps?: boolean
  subtractEdge?: boolean
  insetFront?: boolean
  /** Фуга above the top front when it is not the usual 3 mm (5 mm under a kitchen worktop). */
  topGap?: number
}): string {
  const stacked = opts?.withDrawerGaps
    ? `${DRAWER_DOOR_GAP} мм между челата, `
    : ''
  const gap = drawerFrontGapX(opts?.insetFront === true)
  const each = drawerFrontSideGapEach(opts?.insetFront === true)
  const below = opts?.insetFront === true ? INNER_FRONT_BOTTOM_GAP : DOOR_CLEARANCE_BOTTOM
  const edgeBit =
    opts?.subtractEdge === false
      ? 'готов размер (само фуги, без махане на кант)'
      : `кант ${DOOR_EDGE_MM} мм от 4 страни`
  return (
    `фуга ${opts?.topGap ?? DOOR_CLEARANCE_TOP} мм отгоре` +
    (below > 0 ? `, ${below} мм отдолу` : ', долу на 0') +
    `, ${stacked}странично ${gap} мм общо (${each} мм отляво и отдясно), ${edgeBit}`
  )
}

/** Cut size (before 2 mm banding), or finished size when `subtractEdge` is false. */
export function drawerFrontCutSize(
  openingWidth: number,
  frontHeight: number,
  opts?: DrawerFrontCutOpts,
): { width: number; height: number } {
  const edge = doorEdgeDeduction(opts)
  return {
    width: openingWidth - drawerFrontGapX(opts?.inset === true) - edge,
    height: frontHeight - edge,
  }
}

export function parseDrawerFrontHeights(raw: unknown, legacySingle?: unknown): number[] {
  const toPos = (v: unknown): number | null => {
    const n = typeof v === 'number' ? v : Number.parseInt(String(v ?? ''), 10)
    if (!Number.isFinite(n) || n <= 0) return null
    return Math.round(n)
  }
  if (Array.isArray(raw)) {
    return raw.map(toPos).filter((n): n is number => n != null)
  }
  const one = toPos(legacySingle)
  return one ? [one] : []
}

/**
 * Height taken by drawer fronts plus the 3 mm gaps between them
 * (and before a door, when there is one). Does not include the top фуга.
 */
export function drawerStackUsed(drawerFrontHeights: number[], hasDoor: boolean): number {
  const heights = drawerFrontHeights.filter((h) => h > 0)
  if (heights.length === 0) return 0
  const between = (heights.length - 1) * DRAWER_DOOR_GAP
  const beforeDoor = hasDoor ? DRAWER_DOOR_GAP : 0
  return heights.reduce((sum, h) => sum + h, 0) + between + beforeDoor
}

/** Remaining face height below the drawers (door, or leftover if drawers-only). */
export function remainingFrontHeight(
  cabinetHeight: number,
  drawerFrontHeights: number[],
  hasDoor: boolean,
  clearanceBottom = DOOR_CLEARANCE_BOTTOM,
): number {
  return cabinetHeight - DOOR_CLEARANCE_TOP - clearanceBottom - drawerStackUsed(drawerFrontHeights, hasDoor)
}

/** Height left for the drawer fronts themselves after top/bottom фуга and gaps between them. */
export function drawerFrontFillMm(
  frontHeight: number,
  count: number,
  clearanceBottom = DOOR_CLEARANCE_BOTTOM,
): number {
  if (count < 1) return 0
  return frontHeight - DOOR_CLEARANCE_TOP - clearanceBottom - (count - 1) * DRAWER_DOOR_GAP
}

/**
 * Split a front into `count` equal drawer heights (integer mm).
 * Remainder millimetres go to the topmost fronts. Fills the opening: top фуга +
 * fronts + gaps between them, nothing left over.
 */
export function equalDrawerFrontHeights(
  frontHeight: number,
  count: number,
  clearanceBottom = DOOR_CLEARANCE_BOTTOM,
): number[] {
  const n = Math.max(0, Math.floor(count))
  if (n < 1) return []
  const available = drawerFrontFillMm(frontHeight, n, clearanceBottom)
  if (available <= 0) return Array.from({ length: n }, () => 0)
  const base = Math.floor(available / n)
  const rem = available - base * n
  return Array.from({ length: n }, (_, i) => base + (i < rem ? 1 : 0))
}

/** A drawer front is never made lower than this when the others are spread out. */
export const MIN_SPREAD_DRAWER_FRONT_MM = 40

/**
 * The fronts the person fixed keep their height; the opening that is left (after the top фуга,
 * the gaps between fronts and the bottom one) is shared out equally among the others, integer mm,
 * the spare millimetres to the topmost. Null when nothing is free to change, or the fixed fronts
 * leave too little for the others.
 */
export function fillDrawerFrontHeights(
  frontHeight: number,
  heights: number[],
  locked: boolean[],
  clearanceBottom = DOOR_CLEARANCE_BOTTOM,
): number[] | null {
  const n = heights.length
  if (n < 1) return []
  const free = heights.map((_, i) => i).filter((i) => !locked[i])
  if (free.length === 0) return null
  const fixed = heights.reduce((sum, h, i) => sum + (locked[i] ? h : 0), 0)
  const left = drawerFrontFillMm(frontHeight, n, clearanceBottom) - fixed
  const base = Math.floor(left / free.length)
  if (base < MIN_SPREAD_DRAWER_FRONT_MM) return null
  let spare = left - base * free.length
  return heights.map((h, i) => {
    if (locked[i]) return h
    const extra = spare > 0 ? 1 : 0
    spare -= extra
    return base + extra
  })
}

export function drawerFrontsAreEven(
  frontHeight: number,
  heights: number[],
  clearanceBottom = DOOR_CLEARANCE_BOTTOM,
): boolean {
  const positive = heights.filter((h) => h > 0)
  if (positive.length === 0) return true
  const even = equalDrawerFrontHeights(frontHeight, positive.length, clearanceBottom)
  return even.length === positive.length && even.every((h, i) => h === positive[i])
}

/**
 * Fronts that share the same width can be first-cut as one board for continuous grain.
 * One full-width door matches the drawer fronts; two or more doors are narrower and stay separate.
 */
export function canCombineFronts(drawerCount: number, doorCount: number): boolean {
  const stacked = drawerCount + (doorCount === 1 ? 1 : 0)
  return stacked >= 2
}

export function combinedFrontCutHeight(cutHeights: number[]): number {
  const heights = cutHeights.filter((h) => h > 0)
  if (heights.length === 0) return 0
  return heights.reduce((sum, h) => sum + h, 0) + COMBINED_FRONT_SAW_BUFFER * (heights.length - 1)
}

/** Calculate door size when combined with drawer(s) above (before edging) */
export function doorWithDrawersCutSize(
  openingWidth: number,
  cabinetHeight: number,
  drawerFrontHeights: number[],
  doorCount: DoorLeafCount,
  opts?: DoorCutOpts,
): { width: number; height: number } {
  const edge = doorEdgeDeduction(opts)
  return {
    width: doorCutWidth(openingWidth, doorCount, opts),
    height: remainingFrontHeight(cabinetHeight, drawerFrontHeights, true) - edge,
  }
}

/** Calculate door size when combined with one drawer above (before edging) */
export function doorWithDrawerCutSize(
  cabinetWidth: number,
  cabinetHeight: number,
  drawerFrontHeight: number,
  doorCount: DoorLeafCount,
): { width: number; height: number } {
  return doorWithDrawersCutSize(cabinetWidth, cabinetHeight, [drawerFrontHeight], doorCount)
}

export function boardKindLabel(kind: BoardKind): string {
  return kind === 'hardboard' ? 'Фазер' : 'ПДЧ'
}

export interface DrawerBoxRails {
  /** Clear width between carcass sides. */
  innerCarcassW: number
  sideGapEach: number
  /** Outer width of the drawer box (between slides). */
  drawerOuterW: number
  inner: { width: number; height: number }
  outer: { width: number; height: number }
}

/** Cut height of a drawer rail: nearest 10 mm (100, 110, 120…). */
export function roundDrawerRailHeight(mm: number): number {
  if (!(mm > 0)) return 0
  return Math.max(DRAWER_RAIL_HEIGHT_STEP, Math.round(mm / DRAWER_RAIL_HEIGHT_STEP) * DRAWER_RAIL_HEIGHT_STEP)
}

/** Cut sizes for the four drawer-box rails (царги) of one drawer. */
export function drawerBoxRails(
  cabinetWidth: number,
  thickness: number,
  drawerFrontHeight: number,
  slideLength: number,
  softClose: boolean,
  innerOpeningW?: number,
): DrawerBoxRails | null {
  const outerHeight = roundDrawerRailHeight(drawerFrontHeight - DRAWER_RAIL_BELOW_FRONT)
  const innerHeight = softClose ? outerHeight - SOFT_INNER_RAIL_HEIGHT_DROP : outerHeight
  if (outerHeight <= 0 || innerHeight <= 0 || thickness <= 0 || slideLength <= 0) return null

  const innerCarcassW =
    innerOpeningW != null && innerOpeningW > 0
      ? innerOpeningW
      : cabinetWidth - 2 * thickness
  const sideGapEach = softClose ? SOFT_SLIDE_SIDE_GAP : ROLLER_SLIDE_SIDE_GAP
  const drawerOuterW = innerCarcassW - 2 * sideGapEach
  const innerWidth = drawerOuterW - 2 * thickness
  const outerLength = softClose ? slideLength - SOFT_SLIDE_OUTER_RAIL_SHORTEN : slideLength
  if (innerWidth <= 0 || outerLength <= 0 || drawerOuterW <= 0) return null

  return {
    innerCarcassW,
    sideGapEach,
    drawerOuterW,
    inner: { width: innerWidth, height: innerHeight },
    outer: { width: outerLength, height: outerHeight },
  }
}

const RULE_OPENING_W = 600
const RULE_OPENING_H = 720

export function overlayDoorRuleSection(): RuleSection {
  const one = doorCutSize(RULE_OPENING_W, RULE_OPENING_H, 1)
  const two = doorCutSize(RULE_OPENING_W, RULE_OPENING_H, 2)
  const three = doorCutSize(RULE_OPENING_W, RULE_OPENING_H, 3)
  const four = doorCutSize(RULE_OPENING_W, RULE_OPENING_H, 4)
  const even = equalDrawerFrontHeights(RULE_OPENING_H, 3)
  return {
    id: 'overlay',
    title: 'Наложени врати и чела',
    blocks: [
      {
        title: 'Какво се реже',
        lines: [
          `Режещият размер е без канта. Кантът ${DOOR_EDGE_MM} мм се лепи после, от четирите страни (${DOOR_EDGE_BOTH} мм общо на двойка срещуположни страни).`,
        ],
      },
      {
        title: 'Височина',
        lines: [
          `Долу вратата е на ${DOOR_CLEARANCE_BOTTOM}. Горе се махат ${DOOR_CLEARANCE_TOP} мм.`,
          `Рязане по височина = отвор − ${DOOR_CLEARANCE_TOP} − ${DOOR_CLEARANCE_BOTTOM} − ${DOOR_EDGE_BOTH}. Готовият размер с кант = отвор − ${DOOR_CLEARANCE_TOP} − ${DOOR_CLEARANCE_BOTTOM}.`,
          `Отвор ${RULE_OPENING_H} мм, една врата: рязане ${formatMm(one.height)} мм височина.`,
          'При външен плот горната точка на отвора е долната страна на плота. Вратата стига до плота и не влиза в него.',
          'С крачета дъното е външно: долната точка е горната страна на дъното.',
          'При вътрешен плот (секция) вратата покрива и предния кант на плота.',
        ],
      },
      {
        title: 'Широчина',
        lines: [
          `Една врата или едно чело: фуга ${DOOR_GAP_X} мм общо = ${formatMm(DOOR_SIDE_GAP_EACH)} мм отляво + ${formatMm(DOOR_SIDE_GAP_EACH)} мм отдясно.`,
          `Рязане = отвор / брой − ${DOOR_GAP_X} − ${DOOR_EDGE_BOTH}. Същата сметка е за 1, 2, 3 и 4 врати.`,
          `Отвор ${RULE_OPENING_W} мм: една ${formatMm(one.width)} мм, две по ${formatMm(two.width)} мм, три по ${formatMm(three.width)} мм, четири по ${formatMm(four.width)} мм.`,
        ],
      },
      {
        title: 'Чела едно над друго',
        lines: [
          `Между челата и между чело и врата има ${DRAWER_DOOR_GAP} мм.`,
          `Най-долното чело сяда на ${DOOR_CLEARANCE_BOTTOM}. Най-горното свършва ${DOOR_CLEARANCE_TOP} мм под горния край.`,
          `Ново чело по подразбиране е ${DEFAULT_DRAWER_FRONT_HEIGHT} мм. Най-много ${MAX_DRAWERS} чекмеджета в един отвор.`,
          `„Изравни“ на отвор ${RULE_OPENING_H} мм на 3 чела дава ${even.map((h) => formatMm(h)).join(' + ')} мм. Остатъчните милиметри отиват към горните чела.`,
          `Чела с еднаква широчина (една врата отгоре, не две, три или четири) могат да се режат от една плоча. Между парчетата се оставят ${COMBINED_FRONT_SAW_BUFFER} мм: две чела по ${formatMm(one.height)} мм стават ${formatMm(combinedFrontCutHeight([one.height, one.height]))} мм.`,
        ],
      },
    ],
  }
}

type CutSize = ReturnType<typeof doorCutSize>

export function insetDoorRuleSection(): RuleSection {
  const [one, two, three, four] = ([1, 2, 3, 4] as const).map((count) => doorCutSize(RULE_OPENING_W, RULE_OPENING_H - INNER_FRONT_BOTTOM_GAP, count, { inset: true })) as [CutSize, CutSize, CutSize, CutSize]
  return {
    id: 'inset',
    title: 'Вътрешни врати и чела',
    blocks: [
      {
        title: 'Къде сядат',
        lines: [
          'Влизат между страниците и не покриват канта им.',
          'Врата под чекмеджета е в една линия с тях: щом едното е вътрешно, вътрешно е и другото.',
          `Височина: до долната страна на плота или рафта отгоре, после ${DOOR_CLEARANCE_TOP} мм фуга горе. Долу — ${INNER_FRONT_BOTTOM_GAP} мм фуга над дъното или рафта отдолу. Рязане по височина за отвор ${RULE_OPENING_H} мм: ${formatMm(one.height)} мм.`,
        ],
      },
      {
        title: 'Широчина',
        lines: [
          `Фуга ${INNER_DRAWER_GAP_X} мм общо = ${INNER_DRAWER_SIDE_GAP_EACH} мм отляво + ${INNER_DRAWER_SIDE_GAP_EACH} мм отдясно.`,
          `При две, три или четири вътрешни врати има още ${DRAWER_DOOR_GAP} мм между всеки две съседни.`,
          `Рязане = (отвор − ${INNER_DRAWER_GAP_X} − ${DRAWER_DOOR_GAP} × (брой − 1)) / брой − ${DOOR_EDGE_BOTH}. Отвор ${RULE_OPENING_W} мм: една ${formatMm(one.width)} мм, две по ${formatMm(two.width)} мм, три по ${formatMm(three.width)} мм, четири по ${formatMm(four.width)} мм.`,
        ],
      },
    ],
  }
}

export function drawerRuleSection(): RuleSection {
  const front = DEFAULT_DRAWER_FRONT_HEIGHT
  const slide = 500
  const roller = drawerBoxRails(RULE_OPENING_W, 18, front, slide, false)
  const soft = drawerBoxRails(RULE_OPENING_W, 18, front, slide, true)
  return {
    id: 'drawers',
    title: 'Чекмедже',
    blocks: [
      {
        title: 'Кутия',
        lines: [
          `Височина на страницата = височина на челото − ${DRAWER_RAIL_BELOW_FRONT} мм, закръглена до ${DRAWER_RAIL_HEIGHT_STEP} мм.`,
          roller
            ? `Чело ${front} мм и ролков водач ${slide} мм: страница ${formatMm(roller.outer.height)} × ${formatMm(roller.outer.width)} мм, чело и гръб ${formatMm(roller.inner.height)} × ${formatMm(roller.inner.width)} мм.`
            : '',
          `При плавно прибиране вътрешните страници са с ${SOFT_INNER_RAIL_HEIGHT_DROP} мм по-ниски, а дължината е водачът минус ${SOFT_SLIDE_OUTER_RAIL_SHORTEN} мм.` +
            (soft ? ` Същият пример: страница ${formatMm(soft.outer.height)} × ${formatMm(soft.outer.width)} мм, вътре ${formatMm(soft.inner.height)} × ${formatMm(soft.inner.width)} мм.` : ''),
          `Отстъп от страницата на шкафа: ${formatMm(ROLLER_SLIDE_SIDE_GAP)} мм от всяка страна при ролкови, ${SOFT_SLIDE_SIDE_GAP} мм при плавно.`,
          `${SLIDES_PER_DRAWER} водача на чекмедже: в списъците 1 бр. = 1 чифт.`,
          `Винтчета при ролкови: ${SCREWS_35X20_PER_DRAWER_NORMAL} бр. 3,5×20 на чекмедже. При плавно: ${SCREWS_4X16_PER_DRAWER_SOFT} бр. 4×16 и ${SCREWS_35X16_PER_DRAWER_SOFT} бр. 3,5×16.`,
          `${HANDLES_PER_DRAWER} дръжка на чекмедже и ${HANDLES_PER_DOOR} на врата, ако дръжките са включени.`,
        ].filter((line) => line !== ''),
      },
    ],
  }
}

export function boardRuleBlocks(): RuleBlock[] {
  const back = hardboardCutSize(600, 800, 100)
  const full = sheetAreaM2(DEFAULT_CHIPBOARD_WIDTH, DEFAULT_CHIPBOARD_HEIGHT)
  const billed = billedSheetCount(3.5 * full, DEFAULT_CHIPBOARD_WIDTH, DEFAULT_CHIPBOARD_HEIGHT, true)
  return [
    {
      title: 'Кант',
      lines: [
        `Дебел кант ${DOOR_EDGE_MM} мм и тънък 0,5 мм. Цените по подразбиране са ${formatMm(EDGE_PRICE_MM2_EUR)} €/м и ${formatMm(EDGE_PRICE_MM05_EUR)} €/м и се сменят в Настройки.`,
        'Фазерът не се кантира.',
      ],
    },
    {
      title: 'Фазер',
      lines: [
        `Гърбът е пълната широчина × височината. С цокъл височината се маха с височината на цокъла. Шкаф 600 × 800 с цокъл 100: фазер ${formatMm(back.width)} × ${formatMm(back.height)} мм. С крачета цокълът е 0 и гърбът покрива целия корпус.`,
        `Над ${BACK_PIECE_MAX_WIDTH_MM} мм и с разделителна страница гърбът се реже на части по страниците, така че една част да не минава ${BACK_PIECE_MAX_WIDTH_MM} мм, когато страницата е вътре в нея. С две страници могат да излязат три фазера — широчините са както дойдат от страниците.`,
        `„Коване с пирони“: пирон през ${BACK_NAIL_SPACING_MM / 10} см, ${BACK_NAIL_SECONDS} сек на пирон, по контура, по разделителните страници и по фиксираните рафтове. Където два фазера се срещат, пирони има от двете страни и всеки е ${BACK_JOINT_NAIL_SECONDS} сек.`,
      ],
    },
    {
      title: 'Разкрой и труд',
      lines: [
        `Дискът на триона е ${KERF} мм и се оставя между детайлите.`,
        `Рязането на ПДЧ е ${CUTTING_MINUTES_PER_SHEET} мин на цяла плоча, на фазер ${HARDBOARD_CUTTING_MINUTES_PER_SHEET} мин, умножено по използваната част.`,
        `Кантирането е ${EDGING_MINUTES_PER_SHEET} мин на цяла ПДЧ плоча, пак по използваната част.`,
        `Отметката за цели плочи закръгля нагоре: 3,5 плочи се таксуват като ${formatMm(billed)}.`,
      ],
    },
  ]
}
