import { asRecord } from '../saved-fields'
import {
  DOOR_CLEARANCE_TOP,
  DOOR_SIDE_GAP_EACH,
  DRAWER_DOOR_GAP,
  INNER_DRAWER_SIDE_GAP_EACH,
  INNER_FRONT_BOTTOM_GAP,
  MAX_SHELVES,
  drawerBoxRails,
  parseDoorCount,
  parseDrawerFrontHeights,
  parseShelfCount,
  remainingFrontHeight,
  type DoorCount,
  type DrawerBoxRails,
} from './materials'
import { isSoftCloseSlide, type SlideKind } from './hardware'
import { exactMm, formatMm, parseMm } from '../utils'
import type { RuleSection } from './rule-text'

function parseOffsetMm(raw: unknown): number | null {
  const n = typeof raw === 'number' && Number.isFinite(raw) ? raw : parseMm(raw)
  if (n == null || !Number.isFinite(n) || n <= 0) return null
  return n
}

export const MAX_FIXED_SHELVES = 2
/** Up to 3 dividers → 4 columns (лява / средни / дясна). */
export const MAX_PARTITIONS = 3
/** Cap for the stored list: 2 рафта на колона × до 4 колони. */
export const MAX_FIXED_SHELF_SPECS = MAX_FIXED_SHELVES * (MAX_PARTITIONS + 1)
/** Minimum clear opening of a compartment, mm. */
export const MIN_ZONE_CLEAR_MM = 40

export type FixedShelfFrom = 'bottom' | 'top' | 'middle'
export type PartitionFrom = 'left' | 'right' | 'middle'
/** Which face of a board: горна or долна. */
export type PanelFace = 'top' | 'bottom'
/** Left or right face of a vertical panel. */
export type SideFace = 'left' | 'right'
/** Row id when split only by fixed shelves. */
export type CabinetRowId = 'bottom' | 'middle' | 'top'
/** Compartment key: `bottom` | `c0` | `c0-bottom` | … */
export type CabinetZoneId = string
export type DoorSpan = 'full' | 'zones'

export interface FixedShelfSpec {
  from: FixedShelfFrom
  offsetMm: number
  /** Face of the carcass board we measure from (горна / долна). */
  fromFace: PanelFace
  /** Face of the fixed shelf we measure to (горна / долна). */
  toFace: PanelFace
  /**
   * Which vertical bay the shelf sits in (0-based, left → right).
   * `null` / omitted: same height in every bay (на целия шкаф).
   */
  columnIndex?: number | null
  /**
   * Opening inside a side, such as "1.1" after the left side is split into three.
   * The shelf fills only that opening. Omitted: the whole chosen side.
   */
  bayPath?: string
  /**
   * Which stacked opening, when Страна 1 is split into горе and долу.
   * Omitted: the single opening with this path.
   */
  opening?: 'top' | 'bottom'
  /**
   * Adjacent openings covered by this one shelf, left to right, such as ["1.1", "1.2"].
   * The board is one piece. Dividers strictly between those openings stay only below the shelf.
   */
  spanPaths?: string[]
  /**
   * Measure from an already added fixed shelf (0-based index in the user list).
   * `null` / omitted: from the carcass bottom or top (`from`).
   * `from: 'bottom'` is upward from that shelf; `from: 'top'` is downward.
   */
  fromShelf?: number | null
}

export interface PartitionSpec {
  from: PartitionFrom
  offsetMm: number
  /** Face of the origin board we measure from (лява / дясна). */
  fromFace: SideFace
  /** Face of the divider we measure to (лява / дясна). */
  toFace: SideFace
  /**
   * Measure from an already added divider (0-based index in the user list).
   * `null` / omitted: from the carcass left or right side (`from`).
   * Ignored when `from` is `middle`.
   */
  fromPartition?: number | null
  /**
   * When `from` is `middle`, which remaining opening (0 = leftmost) among
   * already placed dividers. Each new middle page sits in the chosen bay.
   */
  gapIndex?: number
  /**
   * User-list index of the fixed shelf this page stops at.
   * The page sits on the bottom and does not continue above the shelf.
   * It does not split the cabinet above the shelf. The shelf stays one piece.
   */
  stopsAtShelf?: number | null
  /**
   * User-list index of the fixed shelf this page stands on.
   * The page fills only the opening above that shelf and does not continue below it.
   * The shelf stays one piece.
   */
  startsAtShelf?: number | null
  /**
   * For a page that stops at a shelf or stands on one: how many fixed shelves were there before it.
   * What came first stays whole. The page ends at the shelves from before it; one added after it is
   * cut around the page. Missing in cabinets saved without it: a page under a shelf goes on to that
   * shelf, one over a shelf ends at the next shelf above.
   */
  afterShelves?: number
  /**
   * Path of the bay this full-height page splits.
   * Empty: it splits the whole cabinet into Страна 1, Страна 2, …
   * "1": it splits Страна 1 into Страна 1.1, Страна 1.2, …
   */
  splitsPath?: string
}

/** Pin-shelf origin: from a board, or centered in the remaining opening. */
export type MovableShelfFrom = FixedShelfFrom | 'middle'

/** Pin-shelf placement: same measure model as a fixed shelf, without splitting the carcass. */
export interface MovableShelfSpec {
  from: MovableShelfFrom
  offsetMm: number
  fromFace: PanelFace
  toFace: PanelFace
  /**
   * Measure from an already added pin shelf in the same compartment (0-based).
   * `null` / omitted: from the compartment bottom or top (`from`).
   * `from: 'bottom'` is upward from that shelf; `from: 'top'` is downward.
   * Ignored when `from` is `middle`.
   */
  fromShelf?: number | null
  /**
   * Remaining opening (0 = lowest) around exact-distance pin shelves and clothes rails.
   * Exact-distance shelves without `gapIndex` still measure from the whole compartment.
   * Ignored when `fromShelf` is set.
   */
  gapIndex?: number
}

export interface ResolvedMovableShelf extends MovableShelfSpec {
  yBottom: number
  yTop: number
  startY: number
  endY: number
}

/** Typical hanger clearance from the underside of the board above, mm. */
export const DEFAULT_CLOTHES_RAIL_FROM_TOP_MM = 48
/** Drawn rod section, mm. */
export const CLOTHES_RAIL_SECTION_MM = 22
/** Min air from the top of the rod to the bottom face of a shelf above it. */
export const MIN_CLOTHES_RAIL_TO_SHELF_MM = 50
/** Cap per compartment (and per unsplit cabinet). */
export const MAX_CLOTHES_RAILS = 4

/** Rod plus the 50 mm keep-out above it — so pin shelves can sit in the leftover. */
export function clothesRailShelfKeepout(yTop: number): { yBottom: number; yTop: number } {
  return {
    yBottom: yTop - CLOTHES_RAIL_SECTION_MM,
    yTop: yTop + MIN_CLOTHES_RAIL_TO_SHELF_MM,
  }
}

export type ClothesRailFrom = 'top' | 'bottom' | 'middle'

export interface ClothesRailSpec {
  from: ClothesRailFrom
  /** From top/bottom of the opening to the top of the rod. Ignored when `from` is `middle`. */
  offsetMm: number
  /**
   * Remaining opening around pin shelves (0 = lowest). Omitted: the largest
   * leftover span — usually the hanging space under the shelves.
   */
  gapIndex?: number
}

export interface ResolvedClothesRail extends ClothesRailSpec {
  /** Inner-floor → top of the rod. */
  yTop: number
  /** Inner-floor → bottom of the opening this rod sits in. */
  openingY0: number
  /** Inner-floor → top of the opening this rod sits in. */
  openingY1: number
}

export function defaultClothesRail(): ClothesRailSpec {
  return { from: 'top', offsetMm: DEFAULT_CLOTHES_RAIL_FROM_TOP_MM }
}

/**
 * Top of a second rod so the gap between the two rod tops equals the gap from the
 * lower rod top down to the floor. `upperY` and the result share one axis: 0 is the
 * bottom of the opening. `belowOpeningMm` is how far the floor sits under that
 * bottom (plinth or legs, plus the bottom panel).
 */
export function evenLowerRailY(upperY: number, belowOpeningMm: number): number | null {
  if (!(upperY > 0)) return null
  const yLower = (upperY - Math.max(0, belowOpeningMm)) / 2
  if (!(yLower >= CLOTHES_RAIL_SECTION_MM)) return null
  if (!(upperY - yLower >= CLOTHES_RAIL_SECTION_MM)) return null
  return exactMm(yLower)
}

export function parseClothesRails(raw: unknown, hasClothesRail?: boolean): ClothesRailSpec[] {
  const out: ClothesRailSpec[] = []
  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) continue
      const src = item as Record<string, unknown>
      const from: ClothesRailFrom =
        src.from === 'bottom' || src.from === 'middle' ? src.from : 'top'
      const gapRaw = src.gapIndex
      const gapN = typeof gapRaw === 'number' ? gapRaw : Number.parseInt(String(gapRaw ?? ''), 10)
      const gapIndex = Number.isFinite(gapN) && gapN >= 0 ? Math.round(gapN) : undefined
      if (from === 'middle') {
        out.push({ from: 'middle', offsetMm: 0, ...(gapIndex != null ? { gapIndex } : {}) })
      } else {
        const n = parseOffsetMm(src.offsetMm)
        if (n == null) continue
        out.push({ from, offsetMm: n, ...(gapIndex != null ? { gapIndex } : {}) })
      }
      if (out.length >= MAX_CLOTHES_RAILS) break
    }
  }
  if (out.length > 0) return out
  return hasClothesRail ? [defaultClothesRail()] : []
}

function largestSpanIndex(gaps: { start: number; end: number }[]): number {
  let best = 0
  for (let i = 1; i < gaps.length; i++) {
    if (gaps[i]!.end - gaps[i]!.start > gaps[best]!.end - gaps[best]!.start) best = i
  }
  return best
}

export function resolveClothesRails(
  specs: ClothesRailSpec[],
  zoneY0: number,
  zoneY1: number,
  occupied?: { yBottom: number; yTop: number }[],
): ResolvedClothesRail[] {
  const innerH = zoneY1 - zoneY0
  const rod = CLOTHES_RAIL_SECTION_MM
  const gaps = remainingOpenings(innerH, occupied ?? [])
  if (gaps.length === 0) gaps.push({ start: 0, end: innerH })
  const defaultGi = largestSpanIndex(gaps)
  return specs.map((s) => {
    const gi =
      typeof s.gapIndex === 'number' && Number.isFinite(s.gapIndex)
        ? Math.min(gaps.length - 1, Math.max(0, Math.round(s.gapIndex)))
        : defaultGi
    const gap = gaps[gi] ?? { start: 0, end: innerH }
    const span = gap.end - gap.start
    let yTopLocal =
      s.from === 'middle'
        ? gap.start + (span - rod) / 2
        : s.from === 'bottom'
          ? gap.start + s.offsetMm
          : gap.end - s.offsetMm
    yTopLocal = Math.min(gap.end - rod, Math.max(gap.start, yTopLocal))
    return {
      ...s,
      gapIndex: gi,
      yTop: zoneY0 + yTopLocal,
      openingY0: zoneY0 + gap.start,
      openingY1: zoneY0 + gap.end,
    }
  })
}

/** Keep-out bands so pin shelves sit at least 50 mm above a rod. */
function railKeepoutsForShelves(
  railSpecs: ClothesRailSpec[],
  zoneY0: number,
  zoneY1: number,
  innerH: number,
  thickness: number,
  movableSpecs: MovableShelfSpec[],
): { yBottom: number; yTop: number }[] {
  const free = movableSpecs
    .filter((s) => s.from !== 'middle' && s.gapIndex == null)
    .slice(0, MAX_SHELVES)
    .map((s) => resolveAnchoredMovable(s, innerH, thickness))
  return resolveClothesRails(railSpecs, zoneY0, zoneY1, free).map((r) =>
    clothesRailShelfKeepout(r.yTop - zoneY0),
  )
}

export function clothesRailMeasureLabel(
  rail: ClothesRailSpec,
  topCaption: string,
  bottomCaption = 'долната плоскост',
): string {
  if (rail.from === 'middle') return 'По средата на отвора'
  const origin = rail.from === 'top' ? topCaption : bottomCaption
  return `${formatMm(rail.offsetMm)} мм от ${origin} до лоста`
}

export interface ZoneFittings {
  shelfCount: number
  /** When set, pin shelves sit at these offsets instead of even gaps. */
  movableShelves: MovableShelfSpec[]
  doorCount: DoorCount
  drawerFrontHeights: number[]
  cutFromOneBoard: boolean
  hasClothesRail: boolean
  clothesRails: ClothesRailSpec[]
}

export const EMPTY_ZONE_FITTINGS: ZoneFittings = {
  shelfCount: 0,
  movableShelves: [],
  doorCount: 0,
  drawerFrontHeights: [],
  cutFromOneBoard: false,
  hasClothesRail: false,
  clothesRails: [],
}

export interface ResolvedFixedShelf extends FixedShelfSpec {
  /** Index in the user-facing list (Рафт 1 = 0). */
  specIndex: number
  /** Inner-floor → bottom face of the shelf. */
  yBottom: number
  /** Inner-floor → top face of the shelf. */
  yTop: number
  /** Inner-floor coords of the two measure endpoints (start on carcass or shelf, end on shelf). */
  startY: number
  endY: number
  /** Inner-left span when the shelf fills only one opening, such as side 1.1. */
  spanX0?: number
  spanX1?: number
  /** Pages from before this shelf, left to right: they stay whole and the shelf is cut around them. */
  cuts?: { x0: number; x1: number }[]
}

/** The boards of a fixed shelf, from the inner left: one in each side, and one on each side of a page it is cut around. */
export function fixedShelfBoards(
  shelf: { columnIndex?: number | null; spanX0?: number; spanX1?: number; cuts?: { x0: number; x1: number }[] },
  columns: { x0: number; x1: number }[],
): { x0: number; x1: number }[] {
  const whole =
    shelf.spanX0 != null && shelf.spanX1 != null
      ? [{ x0: shelf.spanX0, x1: shelf.spanX1 }]
      : columns
          .filter((_, index) => shelf.columnIndex == null || shelf.columnIndex === index)
          .map((column) => ({ x0: column.x0, x1: column.x1 }))
  return whole.flatMap((board) => {
    const boards: { x0: number; x1: number }[] = []
    let x0 = board.x0
    for (const cut of shelf.cuts ?? []) {
      if (cut.x1 <= x0 || cut.x0 >= board.x1) continue
      boards.push({ x0, x1: cut.x0 })
      x0 = cut.x1
    }
    boards.push({ x0, x1: board.x1 })
    return boards.filter((one) => one.x1 - one.x0 > 0.5)
  })
}

/** A page still standing in the way of a shelf was there before it: the shelf is cut around it. */
function cutAroundPages(
  shelf: ResolvedFixedShelf,
  columns: ResolvedColumn[],
  pages: ResolvedPartialPartition[],
): ResolvedFixedShelf {
  const boards = fixedShelfBoards(shelf, columns)
  const cuts = pages
    .filter((page) => {
      const foot = page.y0 ?? 0
      return (
        foot < shelf.yTop - 0.5 &&
        foot + page.height > shelf.yBottom + 0.5 &&
        boards.some((board) => page.xLeft < board.x1 - 0.5 && page.xRight > board.x0 + 0.5)
      )
    })
    .map((page) => ({ x0: page.xLeft, x1: page.xRight }))
    .sort((a, b) => a.x0 - b.x0)
  return cuts.length > 0 ? { ...shelf, cuts } : shelf
}

/** Inner faces: from the inside of the carcass to the facing face of the shelf. */
export function defaultShelfFaces(from: FixedShelfFrom): { fromFace: PanelFace; toFace: PanelFace } {
  if (from === 'top') return { fromFace: 'bottom', toFace: 'top' }
  return { fromFace: 'top', toFace: 'bottom' }
}

function parseFace(raw: unknown, fallback: PanelFace): PanelFace {
  return raw === 'top' || raw === 'bottom' ? raw : fallback
}

/**
 * Where a board (a shelf going up, a page going across) stands when it is measured from the near side of
 * the cabinet, from the far one, or from another board. 0 is the inner face of the near side.
 */
function measuredBoard({
  onward,
  fromNear,
  toFar,
  offsetMm,
  inner,
  thickness,
  origin,
}: {
  /** Measured from the near side on; else back from the far one. */
  onward: boolean
  /** From the near face of the side or the board it is measured from. */
  fromNear: boolean
  /** To the far face of this board. */
  toFar: boolean
  offsetMm: number
  inner: number
  thickness: number
  origin?: { near: number; far: number } | null
}): { start: number; end: number; near: number } {
  const side = onward ? { near: -thickness, far: 0 } : { near: inner, far: inner + thickness }
  const start = (origin ?? side)[fromNear ? 'near' : 'far']
  const end = onward ? start + offsetMm : start - offsetMm
  return { start, end, near: toFar ? end - thickness : end }
}

/**
 * Convert a user offset into inner-floor coordinates.
 * y = 0 is the top of the bottom; y = innerH is the underside of the top.
 * Outer faces sit at -thickness (bottom) and innerH + thickness (top).
 * When `origin` is set, measure from that shelf: `from: 'bottom'` goes up, `from: 'top'` goes down.
 */
export function measureFixedShelf(
  spec: FixedShelfSpec,
  innerH: number,
  thickness: number,
  origin?: { yBottom: number; yTop: number } | null,
): { startY: number; endY: number; yBottom: number; yTop: number; fromFace: PanelFace; toFace: PanelFace } {
  const T = thickness
  if (spec.from === 'middle') {
    const yBottom = (innerH - T) / 2
    return {
      startY: 0,
      endY: yBottom,
      yBottom,
      yTop: yBottom + T,
      fromFace: 'top',
      toFace: 'bottom',
    }
  }
  const faces = defaultShelfFaces(spec.from)
  const fromFace = spec.fromFace ?? faces.fromFace
  const toFace = spec.toFace ?? faces.toFace
  const { start, end, near } = measuredBoard({
    onward: spec.from === 'bottom',
    fromNear: fromFace === 'bottom',
    toFar: toFace === 'top',
    offsetMm: spec.offsetMm,
    inner: innerH,
    thickness: T,
    origin: origin && { near: origin.yBottom, far: origin.yTop },
  })
  return { startY: start, endY: end, yBottom: near, yTop: near + T, fromFace, toFace }
}

/** The same for an opening that is only a part of the cabinet, from `y0` up to `y1`. */
function measureShelfInOpening(
  spec: FixedShelfSpec,
  opening: { y0: number; y1: number },
  thickness: number,
  ref?: { yBottom: number; yTop: number } | null,
) {
  const { y0, y1 } = opening
  const m = measureFixedShelf(spec, y1 - y0, thickness, ref ? { yBottom: ref.yBottom - y0, yTop: ref.yTop - y0 } : null)
  return { ...m, startY: m.startY + y0, endY: m.endY + y0, yBottom: m.yBottom + y0, yTop: m.yTop + y0 }
}

function shelfOriginPanel(
  spec: { from: 'bottom' | 'top' | 'middle'; fromShelf?: number | null },
  topBoardName: string,
  bottomBoardName: string,
): string {
  if (typeof spec.fromShelf === 'number' && spec.fromShelf >= 0) return `рафт ${spec.fromShelf + 1}`
  return spec.from === 'bottom' ? bottomBoardName : topBoardName
}

export function fixedShelfMeasureLabel(
  spec: Pick<FixedShelfSpec, 'from' | 'offsetMm' | 'fromFace' | 'toFace'> & { fromShelf?: number | null },
  topBoardName = 'горната плоскост',
  bottomBoardName = 'дъното',
): string {
  if (spec.from === 'middle') return 'по средата на отвора — равни празнини над и под рафта'
  const faces = defaultShelfFaces(spec.from)
  const fromFace = spec.fromFace ?? faces.fromFace
  const toFace = spec.toFace ?? faces.toFace
  const fromPanel = shelfOriginPanel(spec, topBoardName, bottomBoardName)
  const fromWord = fromFace === 'top' ? 'горната' : 'долната'
  const toWord = toFace === 'top' ? 'горната' : 'долната'
  const standard =
    spec.from === 'bottom'
      ? fromFace === 'top' && toFace === 'bottom'
      : fromFace === 'bottom' && toFace === 'top'
  if (standard) {
    return spec.from === 'top' && spec.fromShelf != null
      ? `${formatMm(spec.offsetMm)} мм надолу от ${fromPanel}`
      : `${formatMm(spec.offsetMm)} мм от ${fromPanel}`
  }
  return `${formatMm(spec.offsetMm)} мм от ${fromWord} страна на ${fromPanel} до ${toWord} страна на рафта`
}

export function movableShelfMeasureLabel(
  spec: Pick<MovableShelfSpec, 'from' | 'offsetMm' | 'fromFace' | 'toFace' | 'fromShelf'>,
  topBoardName = 'горната плоскост',
  bottomBoardName = 'дъното',
): string {
  if (spec.from === 'middle') {
    return spec.offsetMm > 0
      ? `по средата на отвора · ${formatMm(spec.offsetMm)} мм от долната страна на отвора до долната страна на рафта`
      : 'по средата на оставащия отвор — равни празнини над и под рафта'
  }
  const from: FixedShelfFrom = spec.from === 'top' ? 'top' : 'bottom'
  return fixedShelfMeasureLabel({ ...spec, from }, topBoardName, bottomBoardName)
}

function remainingSpans(length: number, occupied: { a: number; b: number }[]): { start: number; end: number }[] {
  const merged: { a: number; b: number }[] = []
  for (const band of [...occupied].sort((x, y) => x.a - y.a)) {
    const a = band.a
    const b = band.b
    if (!(b > a)) continue
    const last = merged[merged.length - 1]
    if (!last || a > last.b) merged.push({ a, b })
    else last.b = Math.max(last.b, b)
  }
  const gaps: { start: number; end: number }[] = []
  let cursor = 0
  for (const m of merged) {
    if (m.a > cursor) gaps.push({ start: cursor, end: m.a })
    cursor = Math.max(cursor, m.b)
  }
  if (cursor < length) gaps.push({ start: cursor, end: length })
  return gaps
}

function remainingOpenings(
  innerH: number,
  occupied: { yBottom: number; yTop: number }[],
): { start: number; end: number }[] {
  return remainingSpans(
    innerH,
    occupied.map((o) => ({ a: o.yBottom, b: o.yTop })),
  )
}

function largestOpening(gaps: { start: number; end: number }[]): { start: number; end: number } {
  return gaps.reduce(
    (best, g) => (g.end - g.start > best.end - best.start ? g : best),
    gaps[0] ?? { start: 0, end: 0 },
  )
}

/** Prefer the opening *between* existing shelves, not the leftover toward the carcass. */
function pickOpening(
  gaps: { start: number; end: number }[],
  innerH: number,
  bounds?: { closedBottom?: boolean; closedTop?: boolean },
): { start: number; end: number } {
  const closedBottom = bounds?.closedBottom === true
  const closedTop = bounds?.closedTop === true
  const betweenShelves = gaps.filter((g) => {
    const towardCarcassFloor = g.start <= 0.5 && !closedBottom
    const towardCarcassCeil = g.end >= innerH - 0.5 && !closedTop
    return !towardCarcassFloor && !towardCarcassCeil
  })
  if (betweenShelves.length > 0) return largestOpening(betweenShelves)
  return largestOpening(gaps)
}

export function preferredMiddleGap(
  innerH: number,
  occupied: { yBottom: number; yTop: number }[],
  bounds?: { closedBottom?: boolean; closedTop?: boolean },
): { start: number; end: number } {
  return pickOpening(remainingOpenings(innerH, occupied), innerH, bounds)
}

function evenBottomsInSpan(spanStart: number, spanEnd: number, count: number, thickness: number): number[] {
  const inner = spanEnd - spanStart
  if (count < 1) return []
  const gap = (inner - count * thickness) / (count + 1)
  return Array.from({ length: count }, (_, i) => spanStart + gap * (i + 1) + thickness * i)
}

/** Pin shelf measured from another pin shelf in the same list. Middle shelves never link. */
function linkedShelfRef(spec: MovableShelfSpec): number | null {
  if (spec.from === 'middle') return null
  if (typeof spec.fromShelf !== 'number' || !Number.isFinite(spec.fromShelf) || spec.fromShelf < 0) return null
  return Math.round(spec.fromShelf)
}

function measureFromShelfOrigin(
  spec: MovableShelfSpec,
  origin: { yBottom: number; yTop: number },
  ref: number,
  innerH: number,
  thickness: number,
): ResolvedMovableShelf {
  const from: FixedShelfFrom = spec.from === 'top' ? 'top' : 'bottom'
  const m = measureFixedShelf(
    {
      from,
      offsetMm: spec.offsetMm,
      fromFace: spec.fromFace,
      toFace: spec.toFace,
      columnIndex: null,
    },
    innerH,
    thickness,
    origin,
  )
  return {
    from,
    offsetMm: spec.offsetMm,
    fromFace: m.fromFace,
    toFace: m.toFace,
    fromShelf: ref,
    yBottom: m.yBottom,
    yTop: m.yTop,
    startY: m.startY,
    endY: m.endY,
  }
}

/** Equal clearance for pin shelves placed in the middle of remaining openings. */
export function middleShelfClearances(
  specs: MovableShelfSpec[],
  innerH: number,
  thickness: number,
  bounds?: { closedBottom?: boolean; closedTop?: boolean },
  occupied?: { yBottom: number; yTop: number }[],
): { gapIndex: number; count: number; gapMm: number }[] {
  const T = thickness
  const extra = occupied ?? []
  const list = specs.slice(0, MAX_SHELVES)
  const anchored = list.some((s) => linkedShelfRef(s) != null)
    ? resolveMovableShelves(list, innerH, T, 0, bounds, extra).filter((s) => s.from !== 'middle')
    : list.filter((s) => s.from !== 'middle').map((s) => resolveAnchoredMovable(s, innerH, T))
  const useRails = extra.length > 0 && list.some((s) => s.from === 'middle' && s.gapIndex != null)
  const gaps = remainingOpenings(innerH, useRails ? [...anchored, ...extra] : anchored)
  if (gaps.length === 0) gaps.push({ start: 0, end: innerH })
  const picked = pickOpening(gaps, innerH, bounds)
  const defaultGi = Math.max(
    0,
    gaps.findIndex((g) => g.start === picked.start && g.end === picked.end),
  )
  const counts = gaps.map(() => 0)
  for (const s of list) {
    if (s.from !== 'middle') continue
    const gi =
      typeof s.gapIndex === 'number' && Number.isFinite(s.gapIndex)
        ? Math.min(gaps.length - 1, Math.max(0, Math.round(s.gapIndex)))
        : defaultGi
    counts[gi] += 1
  }
  return gaps
    .map((g, i) => ({
      gapIndex: i,
      count: counts[i],
      gapMm: counts[i] < 1 ? 0 : (g.end - g.start - counts[i] * T) / (counts[i] + 1),
    }))
    .filter((x) => x.count > 0)
}

function resolveAnchoredMovable(
  spec: MovableShelfSpec,
  innerH: number,
  thickness: number,
): ResolvedMovableShelf {
  const from: FixedShelfFrom = spec.from === 'top' ? 'top' : 'bottom'
  const m = measureFixedShelf({ ...spec, from, columnIndex: null }, innerH, thickness)
  return {
    from,
    offsetMm: spec.offsetMm,
    fromFace: m.fromFace,
    toFace: m.toFace,
    yBottom: m.yBottom,
    yTop: m.yTop,
    startY: m.startY,
    endY: m.endY,
  }
}

function resolveAnchoredInSpan(
  spec: MovableShelfSpec,
  spanStart: number,
  spanEnd: number,
  thickness: number,
  gapIndex: number,
): ResolvedMovableShelf {
  const T = thickness
  const span = Math.max(T, spanEnd - spanStart)
  const from: FixedShelfFrom = spec.from === 'top' ? 'top' : 'bottom'
  const m = measureFixedShelf({ ...spec, from, columnIndex: null }, span, T)
  const yBottom = Math.min(spanEnd - T, Math.max(spanStart, spanStart + m.yBottom))
  return {
    from,
    offsetMm: spec.offsetMm,
    fromFace: m.fromFace,
    toFace: m.toFace,
    gapIndex,
    yBottom,
    yTop: yBottom + T,
    startY: spanStart + m.startY,
    endY: spanStart + m.endY,
  }
}

/** Pin shelves that measure from one another, then middle shelves in what's left. */
function resolveMovableWithShelfRefs(
  list: MovableShelfSpec[],
  innerH: number,
  thickness: number,
  bounds?: { closedBottom?: boolean; closedTop?: boolean },
  occupied?: { yBottom: number; yTop: number }[],
): ResolvedMovableShelf[] {
  const T = thickness
  const extra = occupied ?? []
  const byIndex = new Map<number, ResolvedMovableShelf>()
  const clampGi = (gi: number, n: number) => Math.min(n - 1, Math.max(0, Math.round(gi)))

  const placeLinked = (skipMiddleOrigin: boolean): boolean => {
    let progress = false
    for (let i = 0; i < list.length; i++) {
      if (byIndex.has(i)) continue
      const ref = linkedShelfRef(list[i]!)
      if (ref == null) continue
      if (ref === i || ref >= list.length) {
        byIndex.set(i, resolveAnchoredMovable({ ...list[i]!, fromShelf: null }, innerH, T))
        progress = true
        continue
      }
      const origin = byIndex.get(ref)
      if (!origin) continue
      if (skipMiddleOrigin && list[ref]!.from === 'middle') continue
      byIndex.set(i, measureFromShelfOrigin(list[i]!, origin, ref, innerH, T))
      progress = true
    }
    return progress
  }

  const drainLinked = (skipMiddleOrigin: boolean) => {
    let guard = 0
    while (guard < list.length + 2 && placeLinked(skipMiddleOrigin)) guard += 1
  }

  list.forEach((s, i) => {
    if (s.from === 'middle' || s.gapIndex != null || linkedShelfRef(s) != null) return
    byIndex.set(i, resolveAnchoredMovable(s, innerH, T))
  })
  drainLinked(true)

  const placedBlocks = () => [...byIndex.values()].map((s) => ({ yBottom: s.yBottom, yTop: s.yTop }))
  const gapsForAnchored = remainingOpenings(innerH, [...placedBlocks(), ...extra])
  if (gapsForAnchored.length === 0) gapsForAnchored.push({ start: 0, end: innerH })
  list.forEach((s, i) => {
    if (byIndex.has(i) || s.from === 'middle' || linkedShelfRef(s) != null || s.gapIndex == null) return
    const gi = clampGi(s.gapIndex, gapsForAnchored.length)
    const gap = gapsForAnchored[gi] ?? { start: 0, end: innerH }
    byIndex.set(i, resolveAnchoredInSpan(s, gap.start, gap.end, T, gi))
  })
  drainLinked(true)

  const exact = placedBlocks()
  const gapsLegacy = remainingOpenings(innerH, exact)
  const gapsIndexed = remainingOpenings(innerH, [...exact, ...extra])
  if (gapsLegacy.length === 0) gapsLegacy.push({ start: 0, end: innerH })
  if (gapsIndexed.length === 0) gapsIndexed.push({ start: 0, end: innerH })
  const pickedLegacy = pickOpening(gapsLegacy, innerH, bounds)
  const defaultLegacy = Math.max(
    0,
    gapsLegacy.findIndex((g) => g.start === pickedLegacy.start && g.end === pickedLegacy.end),
  )
  const pickedIndexed = pickOpening(gapsIndexed, innerH, bounds)
  const defaultIndexed = Math.max(
    0,
    gapsIndexed.findIndex((g) => g.start === pickedIndexed.start && g.end === pickedIndexed.end),
  )
  const gapIndexOf = (s: MovableShelfSpec) => {
    const indexed = s.gapIndex != null
    const gaps = indexed ? gapsIndexed : gapsLegacy
    if (typeof s.gapIndex === 'number' && Number.isFinite(s.gapIndex)) return clampGi(s.gapIndex, gaps.length)
    return indexed ? defaultIndexed : defaultLegacy
  }
  const middleCountsLegacy = gapsLegacy.map(() => 0)
  const middleCountsIndexed = gapsIndexed.map(() => 0)
  for (const s of list) {
    if (s.from !== 'middle') continue
    if (s.gapIndex != null) middleCountsIndexed[gapIndexOf(s)] += 1
    else middleCountsLegacy[gapIndexOf(s)] += 1
  }
  const bottomsLegacy = gapsLegacy.map((g, i) => evenBottomsInSpan(g.start, g.end, middleCountsLegacy[i]!, T))
  const bottomsIndexed = gapsIndexed.map((g, i) => evenBottomsInSpan(g.start, g.end, middleCountsIndexed[i]!, T))
  const cursorLegacy = gapsLegacy.map(() => 0)
  const cursorIndexed = gapsIndexed.map(() => 0)

  list.forEach((s, i) => {
    if (s.from !== 'middle') return
    const indexed = s.gapIndex != null
    const gaps = indexed ? gapsIndexed : gapsLegacy
    const gi = gapIndexOf(s)
    const gap = gaps[gi] ?? (indexed ? pickedIndexed : pickedLegacy)
    const bottoms = indexed ? bottomsIndexed : bottomsLegacy
    const cursor = indexed ? cursorIndexed : cursorLegacy
    const yBottom = bottoms[gi]?.[cursor[gi]!] ?? gap.start
    cursor[gi] = (cursor[gi] ?? 0) + 1
    byIndex.set(i, {
      from: 'middle',
      fromFace: 'top',
      toFace: 'bottom',
      offsetMm: Math.max(MIN_ZONE_CLEAR_MM, yBottom - gap.start),
      gapIndex: gi,
      yBottom,
      yTop: yBottom + T,
      startY: gap.start,
      endY: yBottom,
    })
  })
  drainLinked(false)

  list.forEach((s, i) => {
    if (byIndex.has(i)) return
    const from: FixedShelfFrom = s.from === 'top' ? 'top' : 'bottom'
    byIndex.set(i, resolveAnchoredMovable({ ...s, from, fromShelf: null }, innerH, T))
  })

  return list.map((_, i) => byIndex.get(i)!)
}

export function resolveMovableShelves(
  specs: MovableShelfSpec[],
  innerH: number,
  thickness: number,
  fallbackCount = 0,
  bounds?: { closedBottom?: boolean; closedTop?: boolean },
  occupied?: { yBottom: number; yTop: number }[],
): ResolvedMovableShelf[] {
  const T = thickness
  const extra = occupied ?? []
  if (specs.length === 0) {
    const n = Math.min(MAX_SHELVES, Math.max(0, Math.floor(fallbackCount)))
    if (n < 1) return []
    const gap = (innerH - n * T) / (n + 1)
    return Array.from({ length: n }, (_, i) => {
      const yBottom = gap * (i + 1) + T * i
      return {
        from: 'bottom' as const,
        fromFace: 'top' as const,
        toFace: 'bottom' as const,
        offsetMm: yBottom,
        yBottom,
        yTop: yBottom + T,
        startY: 0,
        endY: yBottom,
      }
    })
  }
  const list = specs.slice(0, MAX_SHELVES)
  if (list.some((s) => linkedShelfRef(s) != null)) {
    return resolveMovableWithShelfRefs(list, innerH, T, bounds, extra)
  }
  const clampGi = (gi: number, n: number) => Math.min(n - 1, Math.max(0, Math.round(gi)))

  const freeResolved = list.map((s) => {
    if (s.from === 'middle' || s.gapIndex != null) return undefined
    return resolveAnchoredMovable(s, innerH, T)
  })
  const freeBlocks = freeResolved.filter((s): s is ResolvedMovableShelf => s != null)
  const gapsForAnchored = remainingOpenings(innerH, [...freeBlocks, ...extra])
  if (gapsForAnchored.length === 0) gapsForAnchored.push({ start: 0, end: innerH })

  const anchoredResolved = list.map((s, i) => {
    if (s.from === 'middle') return undefined
    if (s.gapIndex == null) return freeResolved[i]
    const gi = clampGi(s.gapIndex, gapsForAnchored.length)
    const gap = gapsForAnchored[gi] ?? { start: 0, end: innerH }
    return resolveAnchoredInSpan(s, gap.start, gap.end, T, gi)
  })
  const allAnchored = anchoredResolved.filter((s): s is ResolvedMovableShelf => s != null)

  const gapsLegacy = remainingOpenings(innerH, allAnchored)
  const gapsIndexed = remainingOpenings(innerH, [...allAnchored, ...extra])
  if (gapsLegacy.length === 0) gapsLegacy.push({ start: 0, end: innerH })
  if (gapsIndexed.length === 0) gapsIndexed.push({ start: 0, end: innerH })
  const pickedLegacy = pickOpening(gapsLegacy, innerH, bounds)
  const defaultLegacy = Math.max(
    0,
    gapsLegacy.findIndex((g) => g.start === pickedLegacy.start && g.end === pickedLegacy.end),
  )
  const pickedIndexed = pickOpening(gapsIndexed, innerH, bounds)
  const defaultIndexed = Math.max(
    0,
    gapsIndexed.findIndex((g) => g.start === pickedIndexed.start && g.end === pickedIndexed.end),
  )

  const gapIndexOf = (s: MovableShelfSpec) => {
    const indexed = s.gapIndex != null
    const gaps = indexed ? gapsIndexed : gapsLegacy
    if (typeof s.gapIndex === 'number' && Number.isFinite(s.gapIndex)) {
      return clampGi(s.gapIndex, gaps.length)
    }
    return indexed ? defaultIndexed : defaultLegacy
  }

  const middleCountsLegacy = gapsLegacy.map(() => 0)
  const middleCountsIndexed = gapsIndexed.map(() => 0)
  for (const s of list) {
    if (s.from !== 'middle') continue
    if (s.gapIndex != null) middleCountsIndexed[gapIndexOf(s)] += 1
    else middleCountsLegacy[gapIndexOf(s)] += 1
  }
  const bottomsLegacy = gapsLegacy.map((g, i) => evenBottomsInSpan(g.start, g.end, middleCountsLegacy[i], T))
  const bottomsIndexed = gapsIndexed.map((g, i) => evenBottomsInSpan(g.start, g.end, middleCountsIndexed[i], T))
  const cursorLegacy = gapsLegacy.map(() => 0)
  const cursorIndexed = gapsIndexed.map(() => 0)

  return list.map((s, i) => {
    if (s.from !== 'middle') return anchoredResolved[i]!
    const indexed = s.gapIndex != null
    const gaps = indexed ? gapsIndexed : gapsLegacy
    const gi = gapIndexOf(s)
    const gap = gaps[gi] ?? (indexed ? pickedIndexed : pickedLegacy)
    const bottoms = indexed ? bottomsIndexed : bottomsLegacy
    const cursor = indexed ? cursorIndexed : cursorLegacy
    const yBottom = bottoms[gi]?.[cursor[gi]] ?? gap.start
    cursor[gi] += 1
    return {
      from: 'middle' as const,
      fromFace: 'top' as const,
      toFace: 'bottom' as const,
      offsetMm: Math.max(MIN_ZONE_CLEAR_MM, yBottom - gap.start),
      gapIndex: gi,
      yBottom,
      yTop: yBottom + T,
      startY: gap.start,
      endY: yBottom,
    }
  })
}

function openingPartLabel(index: number, count: number): string {
  if (count <= 1) return 'Шкаф'
  if (count === 2) return index === 0 ? ZONE_LABELS.bottom : ZONE_LABELS.top
  if (count === 3) {
    return index === 0 ? ZONE_LABELS.bottom : index === 1 ? ZONE_LABELS.middle : ZONE_LABELS.top
  }
  if (index === 0) return ZONE_LABELS.bottom
  if (index === count - 1) return ZONE_LABELS.top
  return `Средна ${index}`
}

/** Remaining openings around exact-distance pin shelves (for placing a shelf in the middle). */
export function pinShelfOpenings(
  specs: MovableShelfSpec[],
  innerH: number,
  thickness: number,
  extraOccupied?: { yBottom: number; yTop: number }[],
): { index: number; start: number; end: number; label: string }[] {
  const T = thickness
  if (specs.some((s) => linkedShelfRef(s) != null)) {
    const resolved = resolveMovableShelves(specs, innerH, T, 0, undefined, extraOccupied)
    const anchored = resolved.filter((s) => s.from !== 'middle')
    return heightOpenings(innerH, [...anchored, ...(extraOccupied ?? [])])
  }
  const anchored = specs
    .filter((s) => s.from !== 'middle' && s.gapIndex == null)
    .slice(0, MAX_SHELVES)
    .map((s) => resolveAnchoredMovable(s, innerH, T))
  return heightOpenings(innerH, [...anchored, ...(extraOccupied ?? [])])
}

export function heightOpenings(
  innerH: number,
  occupied: { yBottom: number; yTop: number }[],
): { index: number; start: number; end: number; label: string }[] {
  const gaps = remainingOpenings(innerH, occupied)
  if (gaps.length === 0) gaps.push({ start: 0, end: innerH })
  return gaps.map((g, i) => ({
    index: i,
    start: g.start,
    end: g.end,
    label: openingPartLabel(i, gaps.length),
  }))
}

export function placeableHeightOpenings(
  openings: { index: number; start: number; end: number; label: string }[],
  minSpan: number,
): { index: number; start: number; end: number; label: string }[] {
  return openings.filter((o) => o.end - o.start >= minSpan)
}

/** Openings a pin shelf can sit in — exact-distance shelves and clothes-rail keep-outs. */
export function zoneHeightOpenings(z: {
  innerH: number
  y0: number
  movable: { from: string; yBottom: number; yTop: number }[]
  rails: { yTop: number }[]
}): { index: number; start: number; end: number; label: string }[] {
  const occupied = [
    ...z.movable
      .filter((s) => s.from !== 'middle')
      .map((s) => ({ yBottom: s.yBottom, yTop: s.yTop })),
    ...z.rails.map((r) => clothesRailShelfKeepout(r.yTop - z.y0)),
  ]
  return heightOpenings(z.innerH, occupied)
}

export function zoneHeightSplitKind(z: {
  movable: { from: string }[]
  rails: unknown[]
}): { hasShelf: boolean; hasRail: boolean } {
  return {
    hasShelf: z.movable.some((s) => s.from !== 'middle'),
    hasRail: z.rails.length > 0,
  }
}

/** Clear openings around every pin shelf (including middle) — for a clothes rail. */
export function remainingShelfOpenings(
  specs: MovableShelfSpec[],
  innerH: number,
  thickness: number,
  fallbackCount = 0,
): { index: number; start: number; end: number; label: string }[] {
  const occupied = resolveMovableShelves(specs, innerH, thickness, fallbackCount)
  const gaps = remainingOpenings(innerH, occupied)
  if (gaps.length === 0) gaps.push({ start: 0, end: innerH })
  return gaps.map((g, i) => ({
    index: i,
    start: g.start,
    end: g.end,
    label: openingPartLabel(i, gaps.length),
  }))
}

/** Even pin-shelf placements as stored specs (inner floor → shelf bottom). */
export function evenShelfPlacements(innerH: number, count: number, thickness: number): MovableShelfSpec[] {
  return resolveMovableShelves([], innerH, thickness, count).map(({ from, offsetMm, fromFace, toFace }) => ({
    from,
    offsetMm,
    fromFace,
    toFace,
  }))
}

export function parseMovableShelves(raw: unknown): MovableShelfSpec[] {
  if (!Array.isArray(raw)) return []
  const out: MovableShelfSpec[] = []
  for (const item of raw) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue
    const src = item as Record<string, unknown>
    if (src.from === 'middle') {
      const gapRaw = src.gapIndex
      const gapN = typeof gapRaw === 'number' ? gapRaw : Number.parseInt(String(gapRaw ?? ''), 10)
      out.push({
        from: 'middle',
        offsetMm: 0,
        fromFace: 'top',
        toFace: 'bottom',
        ...(Number.isFinite(gapN) && gapN >= 0 ? { gapIndex: Math.round(gapN) } : {}),
      })
      if (out.length >= MAX_SHELVES) break
      continue
    }
    const from: FixedShelfFrom = src.from === 'top' ? 'top' : 'bottom'
    const n = parseOffsetMm(src.offsetMm)
    if (n == null) continue
    const faces = defaultShelfFaces(from)
    const gapRaw = src.gapIndex
    const gapN = typeof gapRaw === 'number' ? gapRaw : Number.parseInt(String(gapRaw ?? ''), 10)
    const fromShelf = parseFromPartition(src.fromShelf)
    out.push({
      from,
      offsetMm: n,
      fromFace: parseFace(src.fromFace, faces.fromFace),
      toFace: parseFace(src.toFace, faces.toFace),
      ...(fromShelf == null && Number.isFinite(gapN) && gapN >= 0 ? { gapIndex: Math.round(gapN) } : {}),
      ...(fromShelf != null ? { fromShelf } : {}),
    })
    if (out.length >= MAX_SHELVES) break
  }
  return out
}

function shelfCountFromFittings(f: Pick<ZoneFittings, 'shelfCount' | 'movableShelves'>): number {
  return (f.movableShelves?.length ?? 0) > 0 ? f.movableShelves.length : f.shelfCount
}

export interface ResolvedPartition extends PartitionSpec {
  /** Index in the user-facing list (Страница 1 = 0). */
  specIndex: number
  /** Inner-left → left face of the divider. */
  xLeft: number
  /** Inner-left → right face of the divider. */
  xRight: number
  /** Inner-left coords of the two measure endpoints (start on origin, end on divider). */
  startX: number
  endX: number
  /**
   * When set, the page rises only this far from the inner floor.
   * A shelf across the neighboring sides stops it; it does not continue above that shelf.
   */
  riseMm?: number
}

/** Inner faces: from the inside of the carcass to the facing face of the divider. */
export function defaultPartitionFaces(from: PartitionFrom): { fromFace: SideFace; toFace: SideFace } {
  return from === 'right'
    ? { fromFace: 'left', toFace: 'right' }
    : { fromFace: 'right', toFace: 'left' }
}

function parseSideFace(raw: unknown, fallback: SideFace): SideFace {
  return raw === 'left' || raw === 'right' ? raw : fallback
}

function parseStopsAtShelf(raw: unknown): number | null {
  if (raw == null || raw === '') return null
  const n = typeof raw === 'number' ? raw : Number.parseInt(String(raw), 10)
  return Number.isInteger(n) && n >= 0 ? n : null
}

function parseAfterShelves(raw: unknown): { afterShelves?: number } {
  return typeof raw === 'number' && Number.isFinite(raw) && raw >= 0 ? { afterShelves: Math.round(raw) } : {}
}

function parseFromPartition(raw: unknown): number | null {
  if (typeof raw === 'number' && Number.isInteger(raw) && raw >= 0) return raw
  const n = Number.parseInt(String(raw ?? ''), 10)
  return Number.isInteger(n) && n >= 0 ? n : null
}

function parseShelfOpening(raw: unknown): 'top' | 'bottom' | undefined {
  return raw === 'top' || raw === 'bottom' ? raw : undefined
}

/** Side number such as 1.1. Empty and anything else is "the whole side". */
export function parseBayPath(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined
  const path = raw.trim()
  return /^\d+(?:\.\d+)*$/.test(path) ? path : undefined
}

function shelfFillsOpening(spec: { bayPath?: string; spanPaths?: string[] }): boolean {
  if ((spec.spanPaths?.length ?? 0) >= 2) return false
  return typeof spec.bayPath === 'string' && spec.bayPath.length > 0
}

function shelfSpansBays(spec: { spanPaths?: string[] }): boolean {
  return (spec.spanPaths?.length ?? 0) >= 2
}

function parseSpanPaths(raw: unknown): string[] | undefined {
  if (!Array.isArray(raw)) return undefined
  const paths: string[] = []
  for (const item of raw) {
    const path = parseBayPath(item)
    if (path && !paths.includes(path)) paths.push(path)
  }
  return paths.length >= 2 ? paths : undefined
}

export function parseColumnIndex(raw: unknown): number | null {
  if (raw == null || raw === '') return null
  if (typeof raw === 'number' && Number.isInteger(raw) && raw >= 0 && raw <= MAX_PARTITIONS) return raw
  const n = Number.parseInt(String(raw ?? ''), 10)
  return Number.isInteger(n) && n >= 0 && n <= MAX_PARTITIONS ? n : null
}

/** `null` = every bay; otherwise clamp to a valid column. */
export function normalizeShelfColumnIndex(
  columnIndex: number | null | undefined,
  columnCount: number,
): number | null {
  if (columnCount <= 1 || columnIndex == null) return null
  if (columnIndex < 0) return 0
  if (columnIndex >= columnCount) return columnCount - 1
  return columnIndex
}

export function shelvesForColumn<T extends { columnIndex?: number | null }>(
  shelves: T[],
  colIndex: number,
): T[] {
  return shelves.filter((s) => s.columnIndex == null || s.columnIndex === colIndex)
}

/** A shelf that fills this column, including one board that runs across several sides. */
export function shelfCoversColumn(
  shelf: { columnIndex?: number | null; spanX0?: number; spanX1?: number },
  column: { x0: number; x1: number } | undefined,
  colIndex: number,
): boolean {
  if (!column) return false
  if (shelf.spanX0 != null && shelf.spanX1 != null) {
    return shelf.spanX0 < column.x1 - 0.5 && shelf.spanX1 > column.x0 + 0.5
  }
  if (shelf.columnIndex == null) return true
  return shelf.columnIndex === colIndex
}

export function shelvesCoveringColumn<T extends { columnIndex?: number | null; spanX0?: number; spanX1?: number }>(
  shelves: T[],
  column: { x0: number; x1: number } | undefined,
  colIndex: number,
): T[] {
  return shelves.filter((shelf) => shelfCoversColumn(shelf, column, colIndex))
}

export function canAddFixedShelfToColumn(
  shelves: { columnIndex?: number | null }[],
  colIndex: number,
): boolean {
  return shelvesForColumn(shelves, colIndex).length < MAX_FIXED_SHELVES
}

export function canAddFixedShelfFull(shelves: { columnIndex?: number | null }[], columnCount: number): boolean {
  const n = Math.max(1, columnCount)
  for (let c = 0; c < n; c++) {
    if (!canAddFixedShelfToColumn(shelves, c)) return false
  }
  return true
}

export function canAddMoreFixedShelves(
  shelves: { columnIndex?: number | null }[],
  columnCount: number,
): boolean {
  const n = Math.max(1, columnCount)
  for (let c = 0; c < n; c++) {
    if (canAddFixedShelfToColumn(shelves, c)) return true
  }
  return false
}

export function partitionOriginCaption(spec: Pick<PartitionSpec, 'from' | 'fromPartition'>): string {
  if (spec.from === 'middle') return 'средата на отвора'
  if (typeof spec.fromPartition === 'number' && spec.fromPartition >= 0) {
    const dir = spec.from === 'left' ? 'надясно' : 'наляво'
    return `страница ${spec.fromPartition + 1} (${dir})`
  }
  return spec.from === 'left' ? 'лявата страница' : 'дясната страница'
}

/**
 * Convert a user offset into inner-left coordinates.
 * x = 0 is the inner face of the left side; x = innerW is the inner face of the right side.
 * Outer faces sit at −thickness (left) and innerW + thickness (right).
 * When `origin` is set, measure from that divider instead of the carcass.
 */
export function measurePartition(
  spec: PartitionSpec,
  innerW: number,
  thickness: number,
  origin?: { xLeft: number; xRight: number } | null,
): { startX: number; endX: number; xLeft: number; xRight: number; fromFace: SideFace; toFace: SideFace } {
  const T = thickness
  const faces = defaultPartitionFaces(spec.from)
  const fromFace = spec.fromFace ?? faces.fromFace
  const toFace = spec.toFace ?? faces.toFace
  const { start, end, near } = measuredBoard({
    onward: spec.from === 'left',
    fromNear: fromFace === 'left',
    toFar: toFace === 'right',
    offsetMm: spec.offsetMm,
    inner: innerW,
    thickness: T,
    origin: origin && { near: origin.xLeft, far: origin.xRight },
  })
  return { startX: start, endX: end, xLeft: near, xRight: near + T, fromFace, toFace }
}

export function partitionMeasureLabel(spec: PartitionSpec): string {
  if (spec.from === 'middle' && spec.startsAtShelf != null) {
    return 'по средата отгоре — стъпва на фиксирания рафт и не продължава под него'
  }
  if (spec.from === 'middle' && spec.stopsAtShelf != null) {
    return 'по средата отдолу — стига до фиксирания рафт и не продължава до горе'
  }
  if (spec.from === 'middle') {
    return 'по средата на отвора — равни разстояния отляво и отдясно'
  }
  const faces = defaultPartitionFaces(spec.from)
  const fromFace = spec.fromFace ?? faces.fromFace
  const toFace = spec.toFace ?? faces.toFace
  const fromPanel = partitionOriginCaption(spec)
  const fromWord = fromFace === 'left' ? 'лявата' : 'дясната'
  const toWord = toFace === 'left' ? 'лявата' : 'дясната'
  const measure = `${formatMm(spec.offsetMm)} мм от ${fromWord} страна на ${fromPanel} до ${toWord} страна на разделителната страница`
  if (spec.startsAtShelf != null) return `${measure}. Стъпва на фиксирания рафт и не продължава под него`
  if (spec.stopsAtShelf != null) return `${measure}. Стига до фиксирания рафт и не продължава до плота`
  return measure
}

export interface ResolvedZone {
  id: CabinetZoneId
  label: string
  /** Clear height between the boards that bound this compartment. */
  innerH: number
  /** Inner-floor → bottom of this opening. */
  y0: number
  /** Inner-floor → top of this opening. */
  y1: number
  isFirst: boolean
  isLast: boolean
  /**
   * Overlay front in inner-floor coords.
   * Bottom zone: outer bottom (−T) or top of a covering bottom (0) → top face of the shelf above.
   * Top zone: bottom face of the shelf below → outer top (innerH + T), or underside of a covering top (innerH).
   * Middle: bottom face of the shelf below → top face of the shelf above.
   */
  frontY0: number
  frontY1: number
  /** Outer front height allocated to this part. */
  frontHeight: number
  colIndex: number
  rowIndex: number
  isLeft: boolean
  isRight: boolean
  /** A fascia hangs in front of this opening: fronts between the sides begin under it. */
  frontDrop?: number
  /** The gap left under fronts between the sides. */
  frontRise?: number
  /** Clear width between the boards that bound this compartment. */
  innerW: number
  /** Inner-left → left of this opening. */
  x0: number
  /** Inner-left → right of this opening. */
  x1: number
  /**
   * Overlay front in inner-left coords.
   * Left column: outer left (−T) → right face of the divider to the right.
   * Right column: left face of the divider to the left → outer right (innerW + T).
   */
  frontX0: number
  frontX1: number
  frontWidth: number
  /** Hierarchical side number. Empty while the cabinet is still one bay. */
  path: string
}

export const ZONE_LABELS: Record<CabinetRowId, string> = {
  bottom: 'Долна част',
  middle: 'Средна част',
  top: 'Горна част',
}

/** Bay between vertical dividers. A path keeps the side that was split: 1.1, 1.2, 1.3, 2. */
export function columnLabel(index: number, count: number, path?: string): string {
  if (path) return `Страна ${path}`
  if (count <= 1) return 'Шкаф'
  return `Страна ${index + 1}`
}

function labelBay(
  path: string,
  x0: number,
  x1: number,
  parts: { xLeft: number; xRight: number; splitsPath?: string | null }[],
): string[] {
  const cutters = parts
    .filter((part) => (part.splitsPath ?? '') === path && part.xLeft > x0 + 0.5 && part.xRight < x1 - 0.5)
    .sort((a, b) => a.xLeft - b.xLeft)
  if (cutters.length === 0) return path === '' ? [] : [path]
  const spans: { x0: number; x1: number; child: string }[] = []
  let cursor = x0
  cutters.forEach((cutter, i) => {
    spans.push({ x0: cursor, x1: cutter.xLeft, child: path === '' ? String(i + 1) : `${path}.${i + 1}` })
    cursor = cutter.xRight
  })
  spans.push({
    x0: cursor,
    x1,
    child: path === '' ? String(cutters.length + 1) : `${path}.${cutters.length + 1}`,
  })
  return spans.flatMap((span) => {
    const nested = labelBay(span.child, span.x0, span.x1, parts)
    return nested.length > 0 ? nested : [span.child]
  })
}

/** Side numbers after nested splits. Страна 1 split into 3 stays beside Страна 2 as 1.1, 1.2, 1.3. */
export function columnPaths(
  partitions: { xLeft: number; xRight: number; splitsPath?: string | null }[],
  innerW: number,
): string[] {
  const count = partitions.length + 1
  if (partitions.length === 0) return ['']
  const labels = labelBay('', 0, innerW, partitions)
  if (labels.length !== count) return Array.from({ length: count }, (_, i) => String(i + 1))
  return labels
}

export function compartmentId(
  colIndex: number,
  colCount: number,
  rowId: CabinetRowId,
  rowCount: number,
): CabinetZoneId {
  if (colCount <= 1) return rowCount <= 1 ? 'bottom' : rowId
  if (rowCount <= 1) return `c${colIndex}`
  return `c${colIndex}-${rowId}`
}

export function compartmentLabel(
  colIndex: number,
  colCount: number,
  rowId: CabinetRowId,
  rowCount: number,
  path?: string,
): string {
  const side = columnLabel(colIndex, colCount, path)
  if (colCount <= 1 && !path) return rowCount <= 1 ? 'Шкаф' : ZONE_LABELS[rowId]
  if (rowCount <= 1) return side
  return `${side} · ${ZONE_LABELS[rowId]}`
}

export function parseDoorSpan(raw: unknown): DoorSpan {
  return raw === 'zones' ? 'zones' : 'full'
}

export function parseFixedShelves(raw: unknown): FixedShelfSpec[] {
  if (!Array.isArray(raw)) return []
  const out: FixedShelfSpec[] = []
  for (const item of raw) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue
    const src = item as Record<string, unknown>
    if (src.from === 'middle') {
      const bayPath = parseBayPath(src.bayPath)
      const spanPaths = parseSpanPaths(src.spanPaths)
      const opening = parseShelfOpening(src.opening)
      out.push({
        from: 'middle',
        offsetMm: 0,
        fromFace: 'top',
        toFace: 'bottom',
        columnIndex: parseColumnIndex(src.columnIndex),
        fromShelf: null,
        ...(spanPaths ? { spanPaths } : bayPath ? { bayPath } : {}),
        ...(opening && (spanPaths || bayPath) ? { opening } : {}),
      })
      if (out.length >= MAX_FIXED_SHELF_SPECS) break
      continue
    }
    const from: FixedShelfFrom = src.from === 'top' ? 'top' : 'bottom'
    const n = parseOffsetMm(src.offsetMm)
    if (n == null) continue
    const faces = defaultShelfFaces(from)
    const bayPath = parseBayPath(src.bayPath)
    const spanPaths = parseSpanPaths(src.spanPaths)
    const opening = parseShelfOpening(src.opening)
    out.push({
      from,
      offsetMm: n,
      fromFace: parseFace(src.fromFace, faces.fromFace),
      toFace: parseFace(src.toFace, faces.toFace),
      columnIndex: parseColumnIndex(src.columnIndex),
      fromShelf: parseFromPartition(src.fromShelf),
      ...(spanPaths ? { spanPaths } : bayPath ? { bayPath } : {}),
      ...(opening && (spanPaths || bayPath) ? { opening } : {}),
    })
    if (out.length >= MAX_FIXED_SHELF_SPECS) break
  }
  return out
}

export function parsePartitions(raw: unknown): PartitionSpec[] {
  if (!Array.isArray(raw)) return []
  const out: PartitionSpec[] = []
  for (const item of raw) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue
    const src = item as Record<string, unknown>
    if (src.from === 'middle') {
      const gapRaw = src.gapIndex
      const gapN = typeof gapRaw === 'number' ? gapRaw : Number.parseInt(String(gapRaw ?? ''), 10)
      out.push({
        from: 'middle',
        offsetMm: 0,
        fromFace: 'right',
        toFace: 'left',
        fromPartition: null,
        ...(Number.isFinite(gapN) && gapN >= 0 ? { gapIndex: Math.round(gapN) } : {}),
        stopsAtShelf: parseStopsAtShelf(src.stopsAtShelf),
        startsAtShelf: parseStopsAtShelf(src.startsAtShelf),
        ...parseAfterShelves(src.afterShelves),
        ...(typeof src.splitsPath === 'string' && src.splitsPath ? { splitsPath: src.splitsPath } : {}),
      })
      if (out.length >= MAX_PARTITIONS) break
      continue
    }
    const from: PartitionFrom = src.from === 'right' ? 'right' : 'left'
    const n = parseOffsetMm(src.offsetMm)
    if (n == null) continue
    const faces = defaultPartitionFaces(from)
    const gapRaw = src.gapIndex
    const gapN = typeof gapRaw === 'number' ? gapRaw : Number.parseInt(String(gapRaw ?? ''), 10)
    out.push({
      from,
      offsetMm: n,
      fromFace: parseSideFace(src.fromFace, faces.fromFace),
      toFace: parseSideFace(src.toFace, faces.toFace),
      fromPartition: parseFromPartition(src.fromPartition),
      ...(Number.isFinite(gapN) && gapN >= 0 ? { gapIndex: Math.round(gapN) } : {}),
      stopsAtShelf: parseStopsAtShelf(src.stopsAtShelf),
      startsAtShelf: parseStopsAtShelf(src.startsAtShelf),
      ...parseAfterShelves(src.afterShelves),
      ...(typeof src.splitsPath === 'string' && src.splitsPath ? { splitsPath: src.splitsPath } : {}),
    })
    if (out.length >= MAX_PARTITIONS) break
  }
  return out
}

export function parseZoneFittings(raw: unknown): ZoneFittings {
  const src = asRecord(raw)
  const movableShelves = parseMovableShelves(src.movableShelves)
  const clothesRails = parseClothesRails(src.clothesRails, src.hasClothesRail === true)
  return {
    shelfCount: movableShelves.length > 0 ? movableShelves.length : parseShelfCount(src.shelfCount),
    movableShelves,
    doorCount: parseDoorCount(src.doorCount),
    drawerFrontHeights: parseDrawerFrontHeights(src.drawerFrontHeights),
    cutFromOneBoard: src.cutFromOneBoard === true,
    clothesRails,
    hasClothesRail: clothesRails.length > 0,
  }
}

export function parseZoneMap(raw: unknown): Partial<Record<CabinetZoneId, ZoneFittings>> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  const src = raw as Record<string, unknown>
  const out: Partial<Record<CabinetZoneId, ZoneFittings>> = {}
  for (const [id, value] of Object.entries(src)) {
    if (value != null) out[id] = parseZoneFittings(value)
  }
  return out
}

export function defaultFixedOffsetMm(innerH: number, thickness: number, already: number): number {
  const gaps = already + 2
  const clear = innerH - (already + 1) * thickness
  const piece = clear / gaps
  return Math.max(MIN_ZONE_CLEAR_MM, exactMm(piece))
}

function validateShelfGroup(group: ResolvedFixedShelf[], innerH: number): string | null {
  const sorted = [...group].sort((a, b) => a.yBottom - b.yBottom)
  for (const s of sorted) {
    if (s.yBottom < MIN_ZONE_CLEAR_MM) {
      return s.from === 'bottom' && s.fromShelf == null
        ? `Разстоянието отдолу трябва да е поне ${MIN_ZONE_CLEAR_MM} мм.`
        : 'Фиксираният рафт влиза в долната част.'
    }
    if (s.yTop > innerH - MIN_ZONE_CLEAR_MM) {
      return s.from === 'top' && s.fromShelf == null
        ? `Разстоянието отгоре трябва да е поне ${MIN_ZONE_CLEAR_MM} мм.`
        : 'Фиксираният рафт влиза в горната част.'
    }
  }
  for (let i = 1; i < sorted.length; i++) {
    const gap = sorted[i].yBottom - sorted[i - 1].yTop
    if (gap < MIN_ZONE_CLEAR_MM) {
      return `Между фиксираните рафтове трябва да има поне ${MIN_ZONE_CLEAR_MM} мм.`
    }
  }
  if (sorted.length > MAX_FIXED_SHELVES) {
    return `До ${MAX_FIXED_SHELVES} фиксирани рафта в една част.`
  }
  return null
}

function placeMiddleFixedShelves(
  middles: { spec: FixedShelfSpec; specIndex: number }[],
  placed: ResolvedFixedShelf[],
  into: Map<number, ResolvedFixedShelf>,
  innerH: number,
  thickness: number,
  columnCount: number,
): string | null {
  const T = thickness
  const groups = new Map<string, { spec: FixedShelfSpec; specIndex: number }[]>()
  for (const item of middles) {
    const key = item.spec.columnIndex == null ? 'full' : String(item.spec.columnIndex)
    const group = groups.get(key) ?? []
    group.push(item)
    groups.set(key, group)
  }
  for (const [key, group] of groups) {
    const occupied = key === 'full' ? placed : shelvesForColumn(placed, Number(key))
    const gaps = remainingOpenings(innerH, occupied)
    const gap = gaps.length > 0 ? largestOpening(gaps) : { start: 0, end: innerH }
    const count = group.length
    const opening = (gap.end - gap.start - count * T) / (count + 1)
    if (!(opening >= MIN_ZONE_CLEAR_MM)) return 'Няма място за фиксиран рафт по средата.'
    group.forEach((item, i) => {
      const yBottom = gap.start + opening * (i + 1) + T * i
      into.set(item.specIndex, {
        ...item.spec,
        specIndex: item.specIndex,
        columnIndex: normalizeShelfColumnIndex(item.spec.columnIndex, columnCount),
        from: 'middle',
        offsetMm: 0,
        fromFace: 'top',
        toFace: 'bottom',
        fromShelf: null,
        yBottom,
        yTop: yBottom + T,
        startY: gap.start,
        endY: yBottom,
      })
    })
  }
  return null
}

export function resolveFixedShelves(
  specs: FixedShelfSpec[],
  innerH: number,
  thickness: number,
  columnCount = 1,
): { shelves: ResolvedFixedShelf[]; error: string | null } {
  const T = thickness
  if (!(innerH > T + MIN_ZONE_CLEAR_MM * 2) || specs.length === 0) {
    return { shelves: [], error: specs.length === 0 ? null : 'Няма място за фиксиран рафт.' }
  }

  const cols = Math.max(1, columnCount)
  const middleSpecs = specs.flatMap((spec, specIndex) =>
    spec.from === 'middle' && !shelfFillsOpening(spec) && !shelfSpansBays(spec) ? [{ spec, specIndex }] : [],
  )
  const openingCount = specs.filter((spec) => shelfFillsOpening(spec)).length
  const spanCount = specs.filter((spec) => shelfSpansBays(spec)).length
  const anchoredCount = specs.length - middleSpecs.length - openingCount - spanCount
  const byIndex = new Map<number, ResolvedFixedShelf>()
  let guard = 0
  while (byIndex.size < anchoredCount && guard < anchoredCount + 2) {
    guard += 1
    let progress = false
    for (let specIndex = 0; specIndex < specs.length; specIndex++) {
      if (byIndex.has(specIndex)) continue
      const spec = specs[specIndex]!
      if (spec.from === 'middle' || shelfFillsOpening(spec) || shelfSpansBays(spec)) continue
      const ref = spec.fromShelf
      let origin: { yBottom: number; yTop: number } | null = null
      if (typeof ref === 'number') {
        if (ref === specIndex) {
          return { shelves: [], error: 'Фиксиран рафт не може да се мери от себе си.' }
        }
        if (ref < 0 || ref >= specs.length) {
          return { shelves: [], error: `Няма рафт ${ref + 1}, от който да се мери.` }
        }
        const placed = byIndex.get(ref)
        if (!placed) continue
        origin = placed
      }
      const m = measureFixedShelf(spec, innerH, T, origin)
      byIndex.set(specIndex, {
        ...spec,
        specIndex,
        columnIndex: normalizeShelfColumnIndex(spec.columnIndex, cols),
        fromFace: m.fromFace,
        toFace: m.toFace,
        fromShelf: origin ? ref! : null,
        yBottom: m.yBottom,
        yTop: m.yTop,
        startY: m.startY,
        endY: m.endY,
      })
      progress = true
    }
    if (!progress) {
      return { shelves: [], error: 'Фиксираните рафтове се мерят един от друг в кръг.' }
    }
  }

  const placed = [...byIndex.values()]
  const middleError = placeMiddleFixedShelves(middleSpecs, placed, byIndex, innerH, T, cols)
  if (middleError) return { shelves: [], error: middleError }

  const resolved = [...byIndex.values()]
  let error: string | null = null
  const kept: ResolvedFixedShelf[] = []
  const seenShelf = new Set<number>()
  const pushShelves = (rows: ResolvedFixedShelf[]) => {
    for (const shelf of rows) {
      if (seenShelf.has(shelf.specIndex)) continue
      seenShelf.add(shelf.specIndex)
      kept.push(shelf)
    }
  }
  for (let c = 0; c < cols; c++) {
    const group = shelvesForColumn(resolved, c)
    const groupError = validateShelfGroup(group, innerH)
    if (!groupError) {
      pushShelves(group)
      continue
    }
    error = groupError
    const inside = group.filter(
      (s) => s.yBottom >= MIN_ZONE_CLEAR_MM && s.yTop <= innerH - MIN_ZONE_CLEAR_MM,
    )
    pushShelves(inside.length === group.length ? inside.slice(0, -1) : inside)
  }

  kept.sort((a, b) => a.yBottom - b.yBottom || (a.columnIndex ?? -1) - (b.columnIndex ?? -1))
  return { shelves: kept, error }
}

export function defaultPartitionOffsetMm(innerW: number, thickness: number, already: number): number {
  const gaps = already + 2
  const clear = innerW - (already + 1) * thickness
  const piece = clear / gaps
  return Math.max(MIN_ZONE_CLEAR_MM, exactMm(piece))
}

/** Remaining bays around already placed dividers (for a page in the middle). */
export function partitionGapOpenings(
  placed: { xLeft: number; xRight: number }[],
  innerW: number,
  paths?: string[],
): { index: number; start: number; end: number; label: string }[] {
  const gaps = remainingSpans(
    innerW,
    placed.map((p) => ({ a: p.xLeft, b: p.xRight })),
  )
  if (gaps.length === 0) gaps.push({ start: 0, end: innerW })
  return gaps.map((g, i) => ({
    index: i,
    start: g.start,
    end: g.end,
    label: columnLabel(i, gaps.length, paths?.[i]),
  }))
}

/**
 * Split one bay into `parts` equal openings.
 * Dividers already inside that bay are replaced. The pages that bound the bay stay.
 * When `stopsAtShelf` is set, the new pages stop at that shelf and do not add columns.
 */
export function evenBayDividerSpecs(
  specs: PartitionSpec[],
  resolved: { specIndex: number; xLeft: number; xRight: number }[],
  bayX0: number,
  bayX1: number,
  parts: number,
  thickness: number,
  columnIndex: number,
  stopsAtShelf?: number | null,
  parentPath = '',
  /** Fixed shelves there are now: the new pages come after them. */
  afterShelves?: number,
): { specs: PartitionSpec[]; columnShift: number; error: string | null } {
  const T = thickness
  const count = parts - 1
  if (count < 1) return { specs, columnShift: 0, error: 'Избери поне 2 равни части.' }
  const span = bayX1 - bayX0
  const opening = (span - count * T) / parts
  if (!(opening >= MIN_ZONE_CLEAR_MM)) {
    return {
      specs,
      columnShift: 0,
      error: `Няма място за ${parts} равни части. Отворът трябва да е поне ${MIN_ZONE_CLEAR_MM} мм.`,
    }
  }
  const underShelf = stopsAtShelf != null
  const inside = new Set(
    underShelf
      ? specs.flatMap((spec, i) =>
          spec.stopsAtShelf != null && spec.gapIndex === columnIndex ? [i] : [],
        )
      : resolved.filter((p) => p.xLeft > bayX0 + 0.5 && p.xRight < bayX1 - 0.5).map((p) => p.specIndex),
  )
  if (specs.length - inside.size + count > MAX_PARTITIONS) {
    return {
      specs,
      columnShift: 0,
      error: `Най-много ${MAX_PARTITIONS} разделителни страници. ${parts} равни части в тази страна искат ${count} страници.`,
    }
  }
  const left = resolved.find((p) => Math.abs(p.xRight - bayX0) < 0.5)
  const keptIndexes = specs.map((_, i) => i).filter((i) => !inside.has(i))
  const newIndex = new Map<number, number>()
  keptIndexes.forEach((old, i) => newIndex.set(old, i))
  const columnShift = underShelf ? 0 : count - inside.size
  const kept = keptIndexes.map((old) => {
    const spec = specs[old]!
    let fromPartition = spec.fromPartition ?? null
    let from = spec.from
    let fromFace = spec.fromFace
    let toFace = spec.toFace
    let offsetMm = spec.offsetMm
    let gapIndex = spec.gapIndex
    if (typeof fromPartition === 'number') {
      const mapped = newIndex.get(fromPartition)
      if (mapped == null) {
        const place = resolved.find((p) => p.specIndex === old)
        from = 'left'
        fromPartition = null
        fromFace = 'right'
        toFace = 'left'
        offsetMm = place?.xLeft ?? offsetMm
        gapIndex = undefined
      } else {
        fromPartition = mapped
      }
    }
    if (spec.stopsAtShelf != null && gapIndex != null && gapIndex > columnIndex) {
      gapIndex += columnShift
    }
    return { ...spec, from, fromPartition, fromFace, toFace, offsetMm, gapIndex }
  })
  const leftIndex = left ? (newIndex.get(left.specIndex) ?? null) : null
  const added: PartitionSpec[] = []
  for (let i = 0; i < count; i++) {
    if (underShelf) {
      added.push({
        from: 'left',
        fromPartition: null,
        fromFace: 'right',
        toFace: 'left',
        offsetMm: bayX0 + (i + 1) * opening + i * T,
        gapIndex: columnIndex,
        stopsAtShelf,
        ...(afterShelves != null ? { afterShelves } : {}),
      })
      continue
    }
    const origin = i === 0 ? leftIndex : kept.length + i - 1
    added.push({
      from: 'left',
      fromPartition: origin,
      fromFace: 'right',
      toFace: 'left',
      offsetMm: opening,
      ...(parentPath ? { splitsPath: parentPath } : {}),
    })
  }
  return { specs: [...kept, ...added], columnShift, error: null }
}

export function resolvePartitions(
  specs: PartitionSpec[],
  innerW: number,
  thickness: number,
): { partitions: ResolvedPartition[]; error: string | null } {
  const T = thickness
  if (!(innerW > T + MIN_ZONE_CLEAR_MM * 2) || specs.length === 0) {
    return { partitions: [], error: specs.length === 0 ? null : 'Няма място за разделителна страница.' }
  }

  const pending = specs.flatMap((spec, specIndex) =>
    spec.stopsAtShelf == null && spec.startsAtShelf == null ? [{ spec, specIndex }] : [],
  )
  const byIndex = new Map<number, ResolvedPartition>()
  const skipped = new Set<number>()
  let anchorError: string | null = null
  let guard = 0
  while (byIndex.size + skipped.size < pending.length && guard < pending.length + 2) {
    guard += 1
    let progress = false
    for (const { spec, specIndex } of pending) {
      if (byIndex.has(specIndex) || skipped.has(specIndex)) continue
      if (spec.from === 'middle') {
        let ready = true
        for (const earlier of pending) {
          if (earlier.specIndex >= specIndex) break
          if (!byIndex.has(earlier.specIndex) && !skipped.has(earlier.specIndex)) {
            ready = false
            break
          }
        }
        if (!ready) continue
        const placed = [...byIndex.values()]
        const openings = remainingSpans(
          innerW,
          placed.map((p) => ({ a: p.xLeft, b: p.xRight })),
        )
        if (openings.length === 0) openings.push({ start: 0, end: innerW })
        let gi = 0
        if (typeof spec.gapIndex === 'number' && Number.isFinite(spec.gapIndex)) {
          gi = Math.min(openings.length - 1, Math.max(0, Math.round(spec.gapIndex)))
        } else {
          gi = openings.reduce(
            (best, g, i) => (g.end - g.start > openings[best].end - openings[best].start ? i : best),
            0,
          )
        }
        const gap = openings[gi] ?? { start: 0, end: innerW }
        const clear = gap.end - gap.start
        if (clear < T + MIN_ZONE_CLEAR_MM * 2) {
          return { partitions: [], error: 'Няма място за разделителна страница по средата.' }
        }
        const xLeft = gap.start + (clear - T) / 2
        byIndex.set(specIndex, {
          ...spec,
          specIndex,
          from: 'middle',
          fromFace: spec.fromFace ?? 'right',
          toFace: spec.toFace ?? 'left',
          fromPartition: null,
          gapIndex: gi,
          offsetMm: 0,
          xLeft,
          xRight: xLeft + T,
          startX: gap.start,
          endX: xLeft,
        })
        progress = true
        continue
      }
      const ref = spec.fromPartition
      if (typeof ref === 'number') {
        const target = specs[ref]
        if (
          ref === specIndex ||
          ref < 0 ||
          ref >= specs.length ||
          target == null ||
          target.stopsAtShelf != null ||
          target.startsAtShelf != null
        ) {
          skipped.add(specIndex)
          anchorError = 'Избери в коя страна да стои разделителната страница.'
          progress = true
          continue
        }
        const origin = byIndex.get(ref)
        if (!origin) continue
        const m = measurePartition(spec, innerW, T, origin)
        byIndex.set(specIndex, {
          ...spec,
          specIndex,
          fromFace: m.fromFace,
          toFace: m.toFace,
          fromPartition: ref,
          xLeft: m.xLeft,
          xRight: m.xRight,
          startX: m.startX,
          endX: m.endX,
        })
        progress = true
        continue
      }
      const m = measurePartition(spec, innerW, T, null)
      byIndex.set(specIndex, {
        ...spec,
        specIndex,
        fromFace: m.fromFace,
        toFace: m.toFace,
        fromPartition: null,
        xLeft: m.xLeft,
        xRight: m.xRight,
        startX: m.startX,
        endX: m.endX,
      })
      progress = true
    }
    if (!progress) {
      for (const item of pending) {
        if (!byIndex.has(item.specIndex) && !skipped.has(item.specIndex)) {
          skipped.add(item.specIndex)
          anchorError = 'Избери в коя страна да стои разделителната страница.'
        }
      }
      break
    }
  }

  const resolved = [...byIndex.values()].sort((a, b) => a.xLeft - b.xLeft)

  for (const s of resolved) {
    if (s.xLeft < MIN_ZONE_CLEAR_MM) {
      return {
        partitions: [],
        error:
          s.from === 'left' && s.fromPartition == null
            ? `Разстоянието отляво трябва да е поне ${MIN_ZONE_CLEAR_MM} мм.`
            : 'Разделителната страница влиза в лявата част.',
      }
    }
    if (s.xRight > innerW - MIN_ZONE_CLEAR_MM) {
      return {
        partitions: [],
        error:
          s.from === 'right' && s.fromPartition == null
            ? `Разстоянието отдясно трябва да е поне ${MIN_ZONE_CLEAR_MM} мм.`
            : 'Разделителната страница влиза в дясната част.',
      }
    }
  }

  for (let i = 1; i < resolved.length; i++) {
    const gap = resolved[i].xLeft - resolved[i - 1].xRight
    if (gap < MIN_ZONE_CLEAR_MM) {
      return { partitions: [], error: `Между разделителните страници трябва да има поне ${MIN_ZONE_CLEAR_MM} мм.` }
    }
  }

  return { partitions: resolved, error: anchorError }
}

/** A page that fills only the opening under or over a fixed shelf. */
export interface ResolvedPartialPartition {
  specIndex: number
  stopsAtShelf: number
  columnIndex: number
  xLeft: number
  xRight: number
  /** Cut length of the page. */
  height: number
  /** Bottom of the page, from the inner floor. Omitted when it sits on the bottom. */
  y0?: number
  /** Stands on the shelf and fills the opening above it. */
  aboveShelf?: boolean
}

/** Pages placed under or over a fixed shelf. They do not split that shelf. */
export function resolvePartialPartitions(
  specs: PartitionSpec[],
  columns: ResolvedColumn[],
  shelves: ResolvedFixedShelf[],
  thickness: number,
  opts?: { skip?: Set<number>; missing?: 'skip' | 'error'; innerH?: number },
): { partials: ResolvedPartialPartition[]; error: string | null } {
  const T = thickness
  const partials: ResolvedPartialPartition[] = []
  const seenMiddle = new Set<string>()
  const innerW = columns.length > 0 ? columns[columns.length - 1]!.x1 : 0
  const innerH = opts?.innerH ?? 0
  if (columns.length === 0) return { partials, error: null }
  for (let specIndex = 0; specIndex < specs.length; specIndex++) {
    const spec = specs[specIndex]!
    const above = spec.startsAtShelf != null && spec.stopsAtShelf == null
    const shelfIndex = above ? spec.startsAtShelf : spec.stopsAtShelf
    if (shelfIndex == null || opts?.skip?.has(specIndex)) continue
    const shelf = shelves.find((s) => s.specIndex === shelfIndex)
    if (!shelf) {
      if (opts?.missing === 'skip') continue
      return {
        partials,
        error: above
          ? 'Разделителната страница отгоре няма рафт, на който да стъпи.'
          : 'Разделителната страница отдолу няма рафт, до който да стигне.',
      }
    }
    let colIndex = typeof spec.gapIndex === 'number' && Number.isFinite(spec.gapIndex) ? Math.round(spec.gapIndex) : 0
    colIndex = Math.min(columns.length - 1, Math.max(0, colIndex))
    const col = columns[colIndex]
    if (!shelfCoversColumn(shelf, col, colIndex)) {
      return { partials: [], error: 'Рафтът не е в тази страна.' }
    }
    if (!col) {
      return {
        partials: [],
        error: above ? 'Няма страна за разделителната страница отгоре.' : 'Няма страна за разделителната страница отдолу.',
      }
    }
    const measured = spec.from !== 'middle' && spec.offsetMm > 0
    let xLeft: number
    if (!measured) {
      const key = `${colIndex}:${above ? 'above' : 'below'}:${shelf.specIndex}`
      if (seenMiddle.has(key)) {
        return {
          partials: [],
          error: above
            ? 'В тази горна част вече има разделителна страница.'
            : 'В тази долна част вече има разделителна страница.',
        }
      }
      seenMiddle.add(key)
      if (col.innerW < T + MIN_ZONE_CLEAR_MM * 2) {
        return { partials: [], error: 'Няма място за разделителна страница по средата.' }
      }
      xLeft = col.x0 + (col.innerW - T) / 2
    } else {
      xLeft = measurePartition(spec, innerW, T, null).xLeft
    }
    const xRight = xLeft + T
    if (xLeft < col.x0 + MIN_ZONE_CLEAR_MM - 0.5 || xRight > col.x1 - MIN_ZONE_CLEAR_MM + 0.5) {
      return {
        partials: [],
        error: above
          ? 'Разделителната страница над рафта излиза от страната.'
          : 'Разделителната страница под рафта излиза от страната.',
      }
    }
    // It goes on through a shelf added after it, and ends at the first one from before it.
    const y0 = above ? shelf.yTop : 0
    const end = shelves
      .filter(
        (row) =>
          (spec.afterShelves != null ? row.specIndex < spec.afterShelves : above) &&
          row.yBottom > y0 + 0.5 &&
          fixedShelfBoards(row, columns).some((board) => board.x0 < xRight - 0.5 && board.x1 > xLeft + 0.5),
      )
      .concat(above ? [] : [shelf])
      .sort((a, b) => a.yBottom - b.yBottom)[0]
    const height = (end ? end.yBottom : innerH) - y0
    if (height < MIN_ZONE_CLEAR_MM) {
      return {
        partials: [],
        error: above ? 'Над рафта няма място за разделителна страница.' : 'Под рафта няма място за разделителна страница.',
      }
    }
    for (const prev of partials) {
      if (prev.columnIndex !== colIndex || prev.stopsAtShelf !== shelf.specIndex || prev.aboveShelf !== above) continue
      const gap = xLeft >= prev.xRight ? xLeft - prev.xRight : prev.xLeft - xRight
      if (gap < MIN_ZONE_CLEAR_MM - 0.5) {
        return {
          partials: [],
          error: `Между разделителните страници трябва да има поне ${MIN_ZONE_CLEAR_MM} мм.`,
        }
      }
    }
    partials.push({
      specIndex,
      stopsAtShelf: shelf.specIndex,
      columnIndex: colIndex,
      xLeft,
      xRight,
      height,
      ...(y0 > 0 ? { y0 } : {}),
      ...(above ? { aboveShelf: true } : {}),
    })
  }
  return { partials, error: null }
}

function splitZonesByPartialPartitions(
  zones: ResolvedZone[],
  partials: ResolvedPartialPartition[],
  /** Where the page ends after a shelf over several sides cut it. What is over that is not divided. */
  topOf: (part: ResolvedPartialPartition) => number = (part) => (part.y0 ?? 0) + part.height,
): ResolvedZone[] {
  const out: ResolvedZone[] = []
  for (const z of zones) {
    const cuts = partials
      .filter((part) => {
        if (topOf(part) < z.y0 + 0.5) return false
        const foot = part.y0 ?? 0
        const top = foot + part.height
        return (
          part.columnIndex === z.colIndex &&
          z.y0 >= foot - 0.5 &&
          z.y1 <= top + 0.5 &&
          part.xLeft > z.x0 + 1 &&
          part.xRight < z.x1 - 1
        )
      })
      .sort((a, b) => a.xLeft - b.xLeft)
    if (cuts.length === 0) {
      out.push(z)
      continue
    }
    const spans: { x0: number; x1: number; frontX0: number; frontX1: number }[] = []
    let x0 = z.x0
    let frontX0 = z.frontX0
    for (const cut of cuts) {
      spans.push({ x0, x1: cut.xLeft, frontX0, frontX1: cut.xRight })
      x0 = cut.xRight
      frontX0 = cut.xLeft
    }
    spans.push({ x0, x1: z.x1, frontX0, frontX1: z.frontX1 })
    const parent = z.path || String(z.colIndex + 1)
    spans.forEach((span, index) => {
      const child = `${parent}.${index + 1}`
      out.push({
        ...z,
        id: index === 0 ? z.id : spans.length === 2 ? `${z.id}-r` : `${z.id}-p${index + 1}`,
        innerW: span.x1 - span.x0,
        x0: span.x0,
        x1: span.x1,
        isLeft: index === 0 ? z.isLeft : false,
        isRight: index === spans.length - 1 ? z.isRight : false,
        frontX0: span.frontX0,
        frontX1: span.frontX1,
        frontWidth: Math.max(0, span.frontX1 - span.frontX0),
        path: child,
        label: `Страна ${child}`,
      })
    })
  }
  return out
}

export function zoneHasOverlayFronts(z: {
  doorCount: DoorCount
  drawerFrontHeights: number[]
}): boolean {
  return z.doorCount > 0 || z.drawerFrontHeights.some((h) => h > 0)
}

/** The parts of each column, or of each row. */
export function grouped(zones: LaidOutZone[], by: 'colIndex' | 'rowIndex'): Map<number, LaidOutZone[]> {
  const groups = new Map<number, LaidOutZone[]>()
  for (const zone of zones) {
    const key = zone[by] ?? 0
    groups.set(key, [...(groups.get(key) ?? []), zone])
  }
  return groups
}

/** The upper one's fronts begin where the lower one's end, and the right one's where the left one's end. */
function frontOnTopOf(upper: LaidOutZone, lower: LaidOutZone) {
  upper.frontY0 = lower.frontY1
  upper.frontHeight = Math.max(0, upper.frontY1 - upper.frontY0)
}
function frontAfter(right: LaidOutZone, left: LaidOutZone) {
  right.frontX0 = left.frontX1
  right.frontWidth = Math.max(0, right.frontX1 - right.frontX0)
}

/**
 * When neighbouring parts both have doors/fronts, they must not overlap on the
 * shelf: meet at the lower part's top (top face of the shelf). The 3 mm фуга
 * at the top of the lower stack is then the gap between the two parts.
 */
export function joinAdjacentZoneFronts(zones: LaidOutZone[]): void {
  for (const colZones of grouped(zones, 'colIndex').values()) {
    colZones.sort((a, b) => a.y0 - b.y0 || a.x0 - b.x0)
    for (let i = 0; i < colZones.length - 1; i++) {
      const lower = colZones[i]
      const upper = colZones[i + 1]
      if (!lower || !upper) continue
      if (upper.y0 < lower.y1 - 0.5) continue
      if (Math.abs(lower.x0 - upper.x0) > 0.5 || Math.abs(lower.x1 - upper.x1) > 0.5) continue
      if (!zoneHasOverlayFronts(lower) || !zoneHasOverlayFronts(upper)) continue
      frontOnTopOf(upper, lower)
    }
  }
}

/**
 * Two fronts side by side share the edge of the page between them: the left one covers it, the right
 * one begins after it. That holds too when their heights differ, as long as they meet somewhere.
 */
export function joinAdjacentColumnFronts(zones: LaidOutZone[], inner: { doors?: boolean; drawers?: boolean } = {}): void {
  for (const rowZones of grouped(zones, 'rowIndex').values()) {
    rowZones.sort((a, b) => a.x0 - b.x0)
    for (let i = 0; i < rowZones.length - 1; i++) {
      const left = rowZones[i]
      const right = rowZones[i + 1]
      if (!zoneHasOverlayFronts(left) || !zoneHasOverlayFronts(right)) continue
      if (Math.abs(left.y0 - right.y0) > 0.5 || Math.abs(left.y1 - right.y1) > 0.5) continue
      frontAfter(right, left)
    }
  }
  const covers = (z: LaidOutZone) =>
    (z.doorCount > 0 && !inner.doors) || (z.drawerFrontHeights.some((h) => h > 0) && !inner.drawers)
  // The same one over the other, when they are not equally wide: a wide one above two narrow ones.
  for (const upper of zones) {
    if (!covers(upper)) continue
    for (const lower of zones) {
      if (!covers(lower) || lower.y1 > upper.y0 + 0.5 || lower.frontY1 <= upper.frontY0 + 0.5) continue
      if (Math.min(lower.x1, upper.x1) - Math.max(lower.x0, upper.x0) <= 0.5) continue
      frontOnTopOf(upper, lower)
    }
  }
  for (const right of [...zones].sort((a, b) => a.x0 - b.x0)) {
    if (!covers(right)) continue
    for (const left of zones) {
      if (!covers(left) || left.x1 > right.x0 + 0.5 || left.frontX1 <= right.frontX0 + 0.5) continue
      if (Math.min(left.frontY1, right.frontY1) - Math.max(left.frontY0, right.frontY0) <= 0.5) continue
      frontAfter(right, left)
    }
  }
}

export type ZoneFrontStackKind = 'empty' | 'full' | 'half' | 'mixed'

/** Same-width overlay pieces in a part: full-width (чела / 1 врата) or half (2–4 врати). */
export function zoneFrontStackKind(z: {
  doorCount: DoorCount
  drawerFrontHeights: number[]
}): ZoneFrontStackKind {
  const drawers = z.drawerFrontHeights.filter((h) => h > 0)
  if (z.doorCount === 0 && drawers.length === 0) return 'empty'
  if (z.doorCount >= 2 && drawers.length > 0) return 'mixed'
  if (z.doorCount >= 2) return 'half'
  return 'full'
}

/** Consecutive parts that both have fronts, bottom → top, within one column. */
export function consecutiveZoneFrontRuns(zones: LaidOutZone[]): LaidOutZone[][] {
  const runs: LaidOutZone[][] = []
  for (const colZones of grouped(zones, 'colIndex').values()) {
    colZones.sort((a, b) => a.y0 - b.y0 || a.x0 - b.x0)
    let current: LaidOutZone[] = []
    for (const z of colZones) {
      if (!zoneHasOverlayFronts(z)) {
        if (current.length > 0) {
          runs.push(current)
          current = []
        }
        continue
      }
      const prev = current[current.length - 1]
      const stacked = !prev || (z.y0 >= prev.y1 - 0.5 && Math.abs(z.x0 - prev.x0) < 0.5)
      if (prev && !stacked) {
        runs.push(current)
        current = [z]
      } else {
        current.push(z)
      }
    }
    if (current.length > 0) runs.push(current)
  }
  return runs
}

function fullWidthPieceCount(z: { doorCount: DoorCount; drawerFrontHeights: number[] }): number {
  return z.drawerFrontHeights.filter((h) => h > 0).length + (z.doorCount === 1 ? 1 : 0)
}

/** Neighbouring parts can share one first-cut board for continuous grain. */
export function canCombineZoneFrontRun(zones: LaidOutZone[]): boolean {
  if (zones.length < 2) return false
  const kinds = zones.map(zoneFrontStackKind)
  if (kinds.some((k) => k === 'mixed' || k === 'empty')) return false
  if (kinds.every((k) => k === 'full')) {
    return zones.reduce((n, z) => n + fullWidthPieceCount(z), 0) >= 2
  }
  if (kinds.every((k) => k === 'half')) {
    const leaves = zones[0]?.doorCount ?? 0
    return leaves >= 2 && zones.every((z) => z.doorCount === leaves)
  }
  return false
}

export function canCombineAdjacentZoneFronts(zones: LaidOutZone[]): boolean {
  return consecutiveZoneFrontRuns(zones).some(canCombineZoneFrontRun)
}

/**
 * Whether an overlay door / front covers the front edge of the top or bottom panel.
 * Default is cover both (kitchen carcass, inner top). Set `top: false` when the top
 * overhangs the sides — the door stops at the underside so the top's edge banding stays visible.
 */
export interface OverlayFrontCovers {
  top?: boolean
  bottom?: boolean
  /**
   * Extra mm the top opening starts lower than usual, on top of the normal top фуга.
   * A kitchen base under a worktop leaves 5 mm instead of 3: extra 2.
   */
  topExtra?: number
}

/** Inner-floor span of the overlay front for the whole carcass. */
export function overlayFrontExtent(
  innerH: number,
  thickness: number,
  covers?: OverlayFrontCovers,
): { frontY0: number; frontY1: number; frontHeight: number } {
  const coverTop = covers?.top !== false
  const coverBottom = covers?.bottom !== false
  const frontY0 = coverBottom ? -thickness : 0
  const frontY1 = (coverTop ? innerH + thickness : innerH) - (covers?.topExtra ?? 0)
  return { frontY0, frontY1, frontHeight: Math.max(0, frontY1 - frontY0) }
}

/** Inner-left span of the overlay front for the whole carcass (doors overlay both sides). */
export function overlayFrontExtentX(
  innerW: number,
  thickness: number,
): { frontX0: number; frontX1: number; frontWidth: number } {
  const frontX0 = -thickness
  const frontX1 = innerW + thickness
  return { frontX0, frontX1, frontWidth: Math.max(0, frontX1 - frontX0) }
}

export interface ResolvedColumn {
  innerW: number
  x0: number
  x1: number
  isFirst: boolean
  isLast: boolean
  frontX0: number
  frontX1: number
  frontWidth: number
  /** Hierarchical side number. Empty while the cabinet is still one bay. */
  path: string
}

export function cabinetColumns(
  partitions: ResolvedPartition[],
  innerW: number,
  thickness: number,
): ResolvedColumn[] {
  const openings: { x0: number; x1: number }[] = []
  let cursor = 0
  for (const p of partitions) {
    openings.push({ x0: cursor, x1: p.xLeft })
    cursor = p.xRight
  }
  openings.push({ x0: cursor, x1: innerW })
  const extent = overlayFrontExtentX(innerW, thickness)
  const paths = columnPaths(partitions, innerW)

  return openings.map((o, i) => {
    const isFirst = i === 0
    const isLast = i === openings.length - 1
    const partLeft = i > 0 ? partitions[i - 1] : undefined
    const partRight = i < partitions.length ? partitions[i] : undefined
    const frontX0 = isFirst ? extent.frontX0 : (partLeft?.xLeft ?? o.x0)
    const frontX1 = isLast ? extent.frontX1 : (partRight?.xRight ?? o.x1)
    return {
      innerW: Math.max(0, o.x1 - o.x0),
      x0: o.x0,
      x1: o.x1,
      isFirst,
      isLast,
      frontX0,
      frontX1,
      frontWidth: Math.max(0, frontX1 - frontX0),
      path: paths[i] ?? '',
    }
  })
}

function composeCompartments(
  shelves: ResolvedFixedShelf[],
  cols: ResolvedColumn[],
  innerH: number,
  thickness: number,
  overlayCovers?: OverlayFrontCovers,
): ResolvedZone[] {
  const out: ResolvedZone[] = []
  for (let c = 0; c < cols.length; c++) {
    const colShelves = shelvesForColumn(shelves, c)
      .filter((shelf) => !shelfSpansBays(shelf))
      .sort((a, b) => a.yBottom - b.yBottom)
    const rows = cabinetZones(colShelves, innerH, thickness, overlayCovers)
    const col = cols[c]
    for (let r = 0; r < rows.length; r++) {
      const row = rows[r]
      const rowId = (row.id === 'middle' || row.id === 'top' ? row.id : 'bottom') as CabinetRowId
      out.push({
        ...row,
        id: compartmentId(c, cols.length, rowId, rows.length),
        label: compartmentLabel(c, cols.length, rowId, rows.length, col.path),
        path: col.path,
        colIndex: c,
        rowIndex: r,
        isLeft: col.isFirst,
        isRight: col.isLast,
        innerW: col.innerW,
        x0: col.x0,
        x1: col.x1,
        frontX0: col.frontX0,
        frontX1: col.frontX1,
        frontWidth: col.frontWidth,
      })
    }
  }
  return out
}

export function cabinetZones(
  shelves: ResolvedFixedShelf[],
  innerH: number,
  thickness: number,
  overlayCovers?: OverlayFrontCovers,
): ResolvedZone[] {
  const openings: { y0: number; y1: number }[] = []
  let cursor = 0
  for (const s of shelves) {
    openings.push({ y0: cursor, y1: s.yBottom })
    cursor = s.yTop
  }
  openings.push({ y0: cursor, y1: innerH })

  const ids: CabinetRowId[] =
    openings.length === 1 ? ['bottom'] : openings.length === 2 ? ['bottom', 'top'] : ['bottom', 'middle', 'top']
  const extent = overlayFrontExtent(innerH, thickness, overlayCovers)

  return openings.map((o, i) => {
    const isFirst = i === 0
    const isLast = i === openings.length - 1
    const inner = Math.max(0, o.y1 - o.y0)
    const shelfBelow = i > 0 ? shelves[i - 1] : undefined
    const shelfAbove = i < shelves.length ? shelves[i] : undefined
    const frontY0 = isFirst ? extent.frontY0 : (shelfBelow?.yBottom ?? o.y0)
    const frontY1 = isLast ? extent.frontY1 : (shelfAbove?.yTop ?? o.y1)
    const id = ids[i] ?? 'bottom'
    return {
      id,
      label: openings.length === 1 ? 'Шкаф' : ZONE_LABELS[id],
      innerH: inner,
      y0: o.y0,
      y1: o.y1,
      isFirst,
      isLast,
      frontY0,
      frontY1,
      frontHeight: Math.max(0, frontY1 - frontY0),
      colIndex: 0,
      rowIndex: i,
      isLeft: true,
      isRight: true,
      innerW: 0,
      x0: 0,
      x1: 0,
      frontX0: 0,
      frontX1: 0,
      frontWidth: 0,
      path: '',
    }
  })
}

export interface LaidOutZone extends ResolvedZone, ZoneFittings {
  /** Resolved pin-shelf positions in this compartment (even fallback when specs are empty). */
  movable: ResolvedMovableShelf[]
  rails: ResolvedClothesRail[]
}

export interface InteriorLayout {
  shelves: ResolvedFixedShelf[]
  partitions: ResolvedPartition[]
  /** Dividers that stop at a fixed shelf and do not reach the top. */
  partialPartitions: ResolvedPartialPartition[]
  columns: ResolvedColumn[]
  zones: LaidOutZone[]
  doorSpan: DoorSpan
  fullDoorCount: DoorCount
  /** Drawers stacked on the whole carcass (not in a zone). */
  fullDrawerFrontHeights: number[]
  /** Height of the fascia hanging from the top; fronts between the sides begin under it. */
  fasciaH: number
  /** What a full stack of fronts between the sides has: under the fascia, with its gap at the bottom. */
  insetFrontH: number
  error: string | null
}

export function zoneFittingsOf(
  zones: Partial<Record<CabinetZoneId, ZoneFittings>> | undefined,
  id: CabinetZoneId,
): ZoneFittings {
  return { ...EMPTY_ZONE_FITTINGS, ...(zones?.[id] ?? {}) }
}

/** A shelf aimed at one numbered opening, such as side 1.1 under a whole shelf. */
/** Where a new shelf in one opening or over several goes: the shelf, why it cannot, or nothing for now. */
type PlacedShelf = { shelf?: ResolvedFixedShelf; error?: string }

/** The shelf it is measured from, once that one is placed. */
function originShelf(spec: FixedShelfSpec, known: ResolvedFixedShelf[]): { ref?: ResolvedFixedShelf; error?: string } {
  if (spec.from === 'middle' || typeof spec.fromShelf !== 'number') return {}
  const ref = known.find((row) => row.specIndex === spec.fromShelf)
  return ref ? { ref } : { error: `Няма рафт ${spec.fromShelf + 1}, от който да се мери.` }
}

/**
 * „Отгоре“ and „по средата“ of an opening that has a shelf over several sides from before: the opening ends at
 * that shelf. One measured from the bottom or from a shelf is where it says, and it is seen later whether it can be.
 */
function openingUnderSpans<O extends { y0: number; y1: number }>(opening: O, spec: FixedShelfSpec, specIndex: number, x: { x0: number; x1: number }, known: ResolvedFixedShelf[]): O {
  if (spec.from === 'bottom' || (spec.from === 'top' && typeof spec.fromShelf === 'number')) return opening
  const tops = known
    .filter((row) => shelfSpansBays(row) && row.specIndex < specIndex && row.spanX0! < x.x1 - 0.5 && row.spanX1! > x.x0 + 0.5)
    .map((row) => row.yBottom)
    .filter((y) => y > opening.y0 + 0.5)
  return { ...opening, y1: Math.min(opening.y1, ...tops) }
}

function placeBayShelf(spec: FixedShelfSpec, specIndex: number, zones: ResolvedZone[], known: ResolvedFixedShelf[], peers: ResolvedFixedShelf[], T: number): PlacedShelf {
  const matchesOpening = (label: string) => {
    if (spec.opening === 'top') return label.endsWith(' горе') || label.endsWith('Горна част')
    if (spec.opening === 'bottom') return label.endsWith(' долу') || label.endsWith('Долна част')
    return true
  }
  const matches = zones.filter((row) => row.path === spec.bayPath && matchesOpening(row.label))
  if (matches.length === 0) return spec.opening ? {} : { error: `Няма страна ${spec.bayPath} за фиксирания рафт.` }
  const zone = matches.sort((a, b) => b.innerH - a.innerH)[0]!
  const { ref, error } = originShelf(spec, known)
  if (error) return { error }
  const opening = openingUnderSpans(zone, spec, specIndex, zone, known)
  const measured = measureShelfInOpening(spec, opening, T, ref)
  const { yBottom, yTop } = measured
  if (yBottom < opening.y0 + MIN_ZONE_CLEAR_MM - 0.5 || yTop > opening.y1 - MIN_ZONE_CLEAR_MM + 0.5) {
    return { error: `Фиксираният рафт не се събира в страна ${spec.bayPath}.` }
  }
  const beside = peers.filter((row) => row.bayPath === spec.bayPath)
  if (beside.length + 1 > MAX_FIXED_SHELVES) return { error: `До ${MAX_FIXED_SHELVES} фиксирани рафта в една част.` }
  for (const peer of beside) {
    const gap = yBottom >= peer.yTop ? yBottom - peer.yTop : peer.yBottom - yTop
    if (gap < MIN_ZONE_CLEAR_MM) return { error: `Между фиксираните рафтове трябва да има поне ${MIN_ZONE_CLEAR_MM} мм.` }
  }
  return { shelf: { ...spec, specIndex, columnIndex: zone.colIndex, ...measured, spanX0: zone.x0, spanX1: zone.x1 } }
}

/** The shelves in one opening, and those over several openings. */
function placeOpeningShelves(
  specs: FixedShelfSpec[],
  zones: ResolvedZone[],
  placed: ResolvedFixedShelf[],
  T: number,
): { bays: ResolvedFixedShelf[]; spans: ResolvedFixedShelf[]; bayError: string | null; spanError: string | null } {
  let bays: ResolvedFixedShelf[] = []
  let spans: ResolvedFixedShelf[] = []
  let bayError: string | null = null
  let spanError: string | null = null
  const done = new Set(placed.map((row) => row.specIndex))
  let left = specs.flatMap((spec, index) => (!done.has(index) && (shelfFillsOpening(spec) || shelfSpansBays(spec)) ? [index] : []))
  while (left.length > 0) {
    // In the order they were added. One measured from another waits for it.
    const next = left.find((index) => specs[index]!.from === 'middle' || !left.includes(specs[index]!.fromShelf ?? -1)) ?? left[0]!
    left = left.filter((index) => index !== next)
    const spec = specs[next]!
    const known = [...placed, ...spans, ...bays]
    if (shelfSpansBays(spec)) {
      if (spanError) continue
      const { shelf, error } = placeOpeningSpan(spec, next, zones, known, T)
      if (shelf) spans.push(shelf)
      else if (error) [spans, spanError] = [[], error]
    } else if (!bayError) {
      const { shelf, error } = placeBayShelf(spec, next, zones, known, bays, T)
      if (shelf) bays.push(shelf)
      else if (error) [bays, bayError] = [[], error]
    }
  }
  return { bays, spans, bayError, spanError }
}

/** Split an opening vertically when a shelf fills only that opening. */
function splitZonesByBayShelves(zones: ResolvedZone[], shelves: ResolvedFixedShelf[]): ResolvedZone[] {
  const taken = new Set(zones.map((zone) => zone.id))
  const out: ResolvedZone[] = []
  for (const zone of zones) {
    const cuts = shelves
      .filter(
        (shelf) =>
          shelf.spanX0 != null &&
          shelf.spanX1 != null &&
          Math.abs(shelf.spanX0 - zone.x0) < 0.5 &&
          Math.abs(shelf.spanX1 - zone.x1) < 0.5 &&
          shelf.yBottom > zone.y0 + 0.5 &&
          shelf.yTop < zone.y1 - 0.5,
      )
      .sort((a, b) => a.yBottom - b.yBottom)
    if (cuts.length === 0) {
      out.push(zone)
      continue
    }
    const pieces: { y0: number; y1: number }[] = []
    let cursor = zone.y0
    for (const cut of cuts) {
      pieces.push({ y0: cursor, y1: cut.yBottom })
      cursor = cut.yTop
    }
    pieces.push({ y0: cursor, y1: zone.y1 })
    const rowIds: CabinetRowId[] =
      pieces.length === 2 ? ['bottom', 'top'] : ['bottom', 'middle', 'top']
    const side = zone.path ? `Страна ${zone.path}` : zone.label.split('·')[0]?.trim() || zone.label
    pieces.forEach((piece, index) => {
      const rowId = rowIds[index] ?? 'bottom'
      const shelfBelow = index > 0 ? cuts[index - 1] : undefined
      const shelfAbove = index < cuts.length ? cuts[index] : undefined
      const frontY0 = index === 0 ? zone.frontY0 : (shelfBelow?.yBottom ?? piece.y0)
      const frontY1 = index === pieces.length - 1 ? zone.frontY1 : (shelfAbove?.yTop ?? piece.y1)
      let id = zone.id
      if (index > 0) {
        let n = index + 1
        id = `${zone.id}-b${n}`
        while (taken.has(id)) {
          n += 1
          id = `${zone.id}-b${n}`
        }
      }
      taken.add(id)
      out.push({
        ...zone,
        id,
        innerH: Math.max(0, piece.y1 - piece.y0),
        y0: piece.y0,
        y1: piece.y1,
        isFirst: zone.isFirst && index === 0,
        isLast: zone.isLast && index === pieces.length - 1,
        frontY0,
        frontY1,
        frontHeight: Math.max(0, frontY1 - frontY0),
        rowIndex: index,
        label: `${side} · ${ZONE_LABELS[rowId]}`,
      })
    })
  }
  return out
}

/** One shelf across adjacent sides. Dividers between those sides are capped afterwards. */
function placeSpanFixedShelves(
  specs: FixedShelfSpec[],
  columns: ResolvedColumn[],
  innerH: number,
  thickness: number,
  already: ResolvedFixedShelf[],
): { shelves: ResolvedFixedShelf[]; error: string | null } {
  const T = thickness
  const shelves: ResolvedFixedShelf[] = []
  for (let specIndex = 0; specIndex < specs.length; specIndex++) {
    const spec = specs[specIndex]!
    if (!shelfSpansBays(spec)) continue
    const indexes = spec.spanPaths!.map((path) => columns.findIndex((column) => column.path === path))
    // An opening under or over another shelf is among them: those are found once the openings are known.
    if (indexes.some((index) => index < 0)) continue
    const ordered = [...indexes].sort((a, b) => a - b)
    for (let i = 1; i < ordered.length; i++) {
      if (ordered[i] !== ordered[i - 1]! + 1) {
        return { shelves: [], error: 'Общият рафт хваща само съседни страни.' }
      }
    }
    const first = columns[ordered[0]!]!
    const last = columns[ordered[ordered.length - 1]!]!
    const ref = [...already, ...shelves].find((row) => row.specIndex === spec.fromShelf)
    const measured = measureShelfInOpening(spec, { y0: 0, y1: innerH }, T, ref)
    const { yBottom, yTop } = measured
    if (yBottom < MIN_ZONE_CLEAR_MM - 0.5 || yTop > innerH - MIN_ZONE_CLEAR_MM + 0.5) {
      return { shelves: [], error: 'Фиксираният рафт не се събира в тези страни.' }
    }
    shelves.push({
      ...spec,
      specIndex,
      columnIndex: ordered[0]!,
      ...measured,
      spanX0: first.x0,
      spanX1: last.x1,
    })
  }
  return { shelves, error: null }
}

/**
 * A divider that sits inside a shelf spanning several sides rises only to that shelf.
 * It stays in the partition list so each column still has its right-hand page,
 * and it is also returned as a partial so the drawing and the cut use the short height.
 */
function capDividersUnderSpanShelves(
  partitions: ResolvedPartition[],
  shelves: ResolvedFixedShelf[],
): { partitions: ResolvedPartition[]; partials: ResolvedPartialPartition[] } {
  const partials: ResolvedPartialPartition[] = []
  const next = partitions.map((part) => {
    let rise = part.riseMm
    let shelfIndex = 0
    let columnIndex = 0
    for (const shelf of shelves) {
      if (!shelfSpansBays(shelf) || shelf.spanX0 == null || shelf.spanX1 == null) continue
      if (part.xLeft < shelf.spanX0 + 0.5 || part.xRight > shelf.spanX1 - 0.5) continue
      if (rise == null || shelf.yBottom < rise) {
        rise = shelf.yBottom
        shelfIndex = shelf.specIndex
        columnIndex = shelf.columnIndex ?? 0
      }
    }
    if (rise == null) return part
    partials.push({
      specIndex: part.specIndex,
      stopsAtShelf: shelfIndex,
      columnIndex,
      xLeft: part.xLeft,
      xRight: part.xRight,
      height: rise,
    })
    return { ...part, riseMm: rise }
  })
  return { partitions: next, partials }
}

/** 1.1 and 1.2 share parent 1. Full-height sides 1 and 2 have no parent. */
function sharedParentPath(paths: string[]): string {
  const parts = paths.map((path) => path.split('.'))
  if (parts.length < 2 || parts.some((part) => part.length < 2)) return ''
  const parent = parts[0]!.slice(0, -1).join('.')
  if (!parent) return ''
  return parts.every((part) => part.slice(0, -1).join('.') === parent) ? parent : ''
}

/** Split the spanned sides at the shelf and join the part above it into one opening. */
function splitZonesBySpanShelves(zones: ResolvedZone[], shelves: ResolvedFixedShelf[]): ResolvedZone[] {
  let current = zones
  const spans = shelves
    .filter((shelf) => shelfSpansBays(shelf))
    .sort((a, b) => a.yBottom - b.yBottom)
  for (const shelf of spans) {
    const { spanX0 = 0, spanX1 = 0 } = shelf
    const out: ResolvedZone[] = []
    const uppers: ResolvedZone[] = []
    for (const zone of current) {
      // Every opening it goes through: the parts of a side, or one already joined over a lower shelf.
      if (zone.x0 < spanX0 - 0.5 || zone.x1 > spanX1 + 0.5 || zone.y0 > shelf.yBottom - 0.5 || zone.y1 < shelf.yTop + 0.5) {
        out.push(zone)
        continue
      }
      const lowerH = shelf.yBottom - zone.y0
      out.push({
        ...zone,
        innerH: Math.max(0, lowerH),
        y1: shelf.yBottom,
        isLast: false,
        frontY1: shelf.yTop,
        frontHeight: Math.max(0, shelf.yTop - zone.frontY0),
        label: zone.path ? `Страна ${zone.path}` : zone.label,
      })
      uppers.push(zone)
    }
    if (uppers.length > 0) {
      const ordered = [...uppers].sort((a, b) => a.x0 - b.x0)
      const first = ordered[0]!
      const last = ordered[ordered.length - 1]!
      const names = ordered.map((zone) => zone.path).filter((path) => path.length > 0)
      const spanName = names.length >= 2 ? `${names[0]}–${names[names.length - 1]}` : (names[0] ?? '')
      const parent = sharedParentPath(names)
      const y0 = shelf.yTop
      const y1 = Math.max(...ordered.map((zone) => zone.y1))
      const above = parent
        ? out
            .filter((zone) => zone.path === parent && zone.y0 >= shelf.yTop - 0.5)
            .sort((a, b) => a.y0 - b.y0)[0]
        : undefined
      if (above) above.label = `Страна ${parent} горе`
      const mergedPath = parent || spanName
      const mergedLabel = parent
        ? above
          ? `Страна ${parent} долу`
          : `Страна ${parent}`
        : spanName
          ? `Страна ${spanName}`
          : 'Горна част'
      out.push({
        ...first,
        id: `${first.id}-span`,
        innerH: Math.max(0, y1 - y0),
        y0,
        y1,
        isFirst: false,
        isLast: ordered.some((zone) => zone.isLast),
        innerW: last.x1 - first.x0,
        x0: first.x0,
        x1: last.x1,
        isRight: last.isRight,
        frontX1: last.frontX1,
        frontWidth: Math.max(0, last.frontX1 - first.frontX0),
        frontY0: shelf.yBottom,
        frontY1: Math.max(...ordered.map((zone) => zone.frontY1)),
        frontHeight: Math.max(0, Math.max(...ordered.map((zone) => zone.frontY1)) - shelf.yBottom),
        path: mergedPath,
        label: mergedLabel,
      })
    }
    current = out
  }
  return current
}

/**
 * One shelf across openings that are not full-height columns, such as 1.1 and 1.2
 * under side 1. The height is the shared opening, not the whole cabinet.
 */
function placeOpeningSpan(spec: FixedShelfSpec, specIndex: number, zones: ResolvedZone[], known: ResolvedFixedShelf[], T: number): PlacedShelf {
  // A side may have openings over each other: those that are the most beside one another.
  let sets: ResolvedZone[][] = [[]]
  for (const path of spec.spanPaths!) {
    const here = zones.filter((row) => row.path === path).sort((a, b) => a.y0 - b.y0)
    const open = spec.opening === 'bottom' ? here.slice(0, 1) : spec.opening === 'top' ? here.slice(-1) : here
    sets = sets.flatMap((set) => open.map((zone) => [...set, zone]))
  }
  const shared = (set: ResolvedZone[]) => ({ y0: Math.max(...set.map((zone) => zone.y0)), y1: Math.min(...set.map((zone) => zone.y1)) })
  const height = (set: ResolvedZone[]) => shared(set).y1 - shared(set).y0
  const [first] = sets
  if (!first) return { error: 'Няма такава страна за общия рафт.' }
  const chosen = sets.reduce((best, set) => (height(set) > height(best) + 0.5 ? set : best), first)
  const ordered = [...chosen].sort((a, b) => a.x0 - b.x0 || a.y0 - b.y0)
  for (let i = 1; i < ordered.length; i++) {
    const gap = ordered[i]!.x0 - ordered[i - 1]!.x1
    if (gap < -0.5 || gap > T + 1) return { error: 'Общият рафт хваща само съседни страни.' }
  }
  const { ref, error } = originShelf(spec, known)
  if (error) return { error }
  const [spanX0, spanX1] = [ordered[0]!.x0, ordered[ordered.length - 1]!.x1]
  const opening = openingUnderSpans(shared(ordered), spec, specIndex, { x0: spanX0, x1: spanX1 }, known)
  const measured = measureShelfInOpening(spec, opening, T, ref)
  if (measured.yBottom < opening.y0 + MIN_ZONE_CLEAR_MM - 0.5 || measured.yTop > opening.y1 - MIN_ZONE_CLEAR_MM + 0.5) {
    return { error: 'Фиксираният рафт не се събира в тези страни.' }
  }
  return { shelf: { ...spec, specIndex, columnIndex: ordered[0]!.colIndex, ...measured, spanX0, spanX1 } }
}

/** A divider inside a shelf over several sides stops at that shelf. */
function trimPartialsUnderSpanShelves(
  partials: ResolvedPartialPartition[],
  shelves: ResolvedFixedShelf[],
): ResolvedPartialPartition[] {
  return partials.map((part) => {
    const foot = part.y0 ?? 0
    let top = foot + part.height
    let stopsAtShelf = part.stopsAtShelf
    for (const shelf of shelves) {
      if (!shelfSpansBays(shelf) || shelf.spanX0 == null || shelf.spanX1 == null) continue
      if (part.xLeft < shelf.spanX0 + 0.5 || part.xRight > shelf.spanX1 - 0.5) continue
      if (foot >= shelf.yTop - 0.5) continue
      if (shelf.yBottom >= top - 0.5) continue
      top = shelf.yBottom
      stopsAtShelf = shelf.specIndex
    }
    const height = top - foot
    if (height === part.height && stopsAtShelf === part.stopsAtShelf) return part
    return { ...part, height, stopsAtShelf }
  })
}

/**
 * Boards that cannot be where they are. One shelf over several sides cuts the pages between them, so what
 * another shelf was held by may be gone, and the two may meet.
 */
function fixedShelfClash(
  shelves: ResolvedFixedShelf[],
  columns: ResolvedColumn[],
  innerW: number,
  pages: { xLeft: number; xRight: number; y0: number; y1: number }[],
): string | null {
  const spans = shelves.filter((shelf) => shelfSpansBays(shelf))
  if (spans.length === 0) return null
  const name = (shelf: ResolvedFixedShelf) => `рафт ${shelf.specIndex + 1}`
  const boards = new Map(shelves.map((shelf) => [shelf, fixedShelfBoards(shelf, columns)]))
  for (const span of spans) {
    for (const other of shelves) {
      if (other === span || Math.max(other.yBottom - span.yTop, span.yBottom - other.yTop) >= MIN_ZONE_CLEAR_MM - 0.5) continue
      const above = boards.get(span)!.some((a) => boards.get(other)!.some((b) => a.x0 < b.x1 - 0.5 && b.x0 < a.x1 - 0.5))
      if (above) return `Общият рафт (${name(span)}) се среща с ${name(other)}. Между тях трябва да има поне ${MIN_ZONE_CLEAR_MM} мм.`
    }
  }
  for (const shelf of shelves) {
    const held = (x: number, side: 'xLeft' | 'xRight') =>
      Math.abs(x - (side === 'xRight' ? 0 : innerW)) < 1 ||
      pages.some((page) => Math.abs(page[side] - x) < 1 && page.y0 <= shelf.yBottom + 0.5 && page.y1 >= shelf.yTop - 0.5)
    for (const board of boards.get(shelf)!) {
      if (held(board.x0, 'xRight') && held(board.x1, 'xLeft')) continue
      const span = spans.find((one) => one !== shelf && one.yBottom < shelf.yBottom)
      return span
        ? `Страницата остава само под общия рафт (${name(span)}), а на нея се държи и ${name(shelf)}. Сложи общия рафт над него или го махни.`
        : `Няма на какво да се хване ${name(shelf)}.`
    }
  }
  return null
}

/**
 * Openings stacked in one side, bottom → top.
 * A second shelf splits an opening that already has a name, so the new piece
 * must be numbered against the whole side: долна, средна, горна.
 */
function labelColumnStacks(zones: ResolvedZone[]): ResolvedZone[] {
  const groups = new Map<string, number[]>()
  zones.forEach((zone, index) => {
    if (!zone.path || zone.path.includes('–')) return
    if (zone.label.endsWith(' горе') || zone.label.endsWith(' долу')) return
    const key = `${zone.path}|${Math.round(zone.x0)}|${Math.round(zone.x1)}`
    const list = groups.get(key) ?? []
    list.push(index)
    groups.set(key, list)
  })
  const next = zones.slice()
  for (const indexes of groups.values()) {
    if (indexes.length < 2) continue
    const ordered = [...indexes].sort(
      (a, b) => zones[a]!.y0 - zones[b]!.y0 || zones[a]!.y1 - zones[b]!.y1,
    )
    const floor = zones[ordered[0]!]!
    const belowBands = new Set<number>()
    for (const child of zones) {
      if (!child.path.startsWith(`${floor.path}.`)) continue
      if (child.x0 < floor.x0 - 0.5 || child.x1 > floor.x1 + 0.5) continue
      if (child.y1 > floor.y0 + 0.5) continue
      belowBands.add(Math.round(child.y0))
    }
    const below = belowBands.size
    const total = below + ordered.length
    ordered.forEach((zoneIndex, row) => {
      const zone = zones[zoneIndex]!
      next[zoneIndex] = {
        ...zone,
        rowIndex: row + below,
        label: `${columnLabel(zone.colIndex, 2, zone.path)} · ${openingPartLabel(row + below, total)}`,
      }
    })
  }
  return next
}

/** 1.1 and 1.2 stay sides. Side 1 above them is not split into an upper 1.1. */
function plainSideLabels(zones: ResolvedZone[]): ResolvedZone[] {
  const paths = zones.map((zone) => zone.path)
  return zones.map((zone) => {
    if (!zone.path) {
      const stem = String((zone.colIndex ?? 0) + 1)
      if (paths.some((path) => path.startsWith(`${stem}.`))) {
        return { ...zone, path: stem, label: `Страна ${stem}` }
      }
      return zone
    }
    if (zone.path.includes('–') || zone.label.endsWith(' горе') || zone.label.endsWith(' долу')) return zone
    const hasChild = paths.some((path) => path.startsWith(`${zone.path}.`))
    const alone = paths.filter((path) => path === zone.path).length === 1
    if ((hasChild && alone) || zone.path.includes('.')) return { ...zone, label: `Страна ${zone.path}` }
    return zone
  })
}

/** A cupboard with its own rails under the top (a vanity's two), from the inner left. Its openings end under them. */
export type RailedBox = { x0: number; x1: number; h: number }

function underRails(boxes: RailedBox[] | undefined, x0: number, x1: number): number {
  return boxes?.find((box) => x0 > box.x0 - 1 && x1 < box.x1 + 1)?.h ?? 0
}

/** Behind sliding doors no opening has a door of its own. */
export function withoutHingedDoors(zones: Partial<Record<CabinetZoneId, ZoneFittings>> | undefined): Partial<Record<CabinetZoneId, ZoneFittings>> {
  return Object.fromEntries(Object.entries(zones ?? {}).map(([id, z]) => [id, z ? { ...z, doorCount: 0 as const } : z]))
}

export function layoutInterior(input: {
  innerH: number
  innerW?: number
  thickness: number
  fixedShelves: FixedShelfSpec[]
  partitions?: PartitionSpec[]
  doorSpan: DoorSpan
  doorCount: DoorCount
  shelfCount: number
  movableShelves?: MovableShelfSpec[]
  drawerFrontHeights: number[]
  cutFromOneBoard: boolean
  hasClothesRail: boolean
  clothesRails?: ClothesRailSpec[]
  zones?: Partial<Record<CabinetZoneId, ZoneFittings>>
  overlayCovers?: OverlayFrontCovers
  /** Fronts between the sides cover no page, so they do not meet the ones beside them. */
  innerDoors?: boolean
  innerDrawerFronts?: boolean
  /** Height of the fascia hanging from the top. */
  fasciaH?: number
  railedBoxes?: RailedBox[]
  /** The lower track is on the bottom: the drawers over it already begin higher. */
  slidingTrack?: boolean
}): InteriorLayout {
  const innerW = Math.max(0, input.innerW ?? 0)
  const T = input.thickness
  const { partitions, error: partitionError } = resolvePartitions(input.partitions ?? [], innerW, T)
  const columns = cabinetColumns(partitions, innerW, T)
  const { shelves: columnShelves, error: shelfError } = resolveFixedShelves(
    input.fixedShelves,
    input.innerH,
    T,
    columns.length,
  )
  const { shelves: spanShelves, error: spanError } = partitionError
    ? { shelves: [] as ResolvedFixedShelf[], error: null }
    : placeSpanFixedShelves(input.fixedShelves, columns, input.innerH, T, columnShelves)
  const { partials: spanPartials } = capDividersUnderSpanShelves(partitions, spanShelves)
  const earlyShelves = [...columnShelves, ...spanShelves]
  const { partials: earlyPartials, error: partialError } = partitionError
    ? { partials: [] as ResolvedPartialPartition[], error: null }
    : resolvePartialPartitions(input.partitions ?? [], columns, earlyShelves, T, {
        missing: 'skip',
        innerH: input.innerH,
      })
  const allPartials = [...earlyPartials, ...spanPartials]
  const sideZones = composeCompartments([...columnShelves, ...spanShelves], columns, input.innerH, T, input.overlayCovers)
  const openedZones = splitZonesByPartialPartitions(sideZones, allPartials)
  const { bays: bayShelves, spans: openingSpans, bayError, spanError: openingSpanError } = placeOpeningShelves(
    input.fixedShelves,
    openedZones,
    earlyShelves,
    T,
  )
  const { partials: latePartials, error: latePartialError } = partitionError
    ? { partials: [] as ResolvedPartialPartition[], error: null }
    : resolvePartialPartitions(input.partitions ?? [], columns, [...earlyShelves, ...bayShelves, ...openingSpans], T, {
        skip: new Set(earlyPartials.map((part) => part.specIndex)),
        missing: 'error',
        innerH: input.innerH,
      })
  // Once more with every shelf over several sides: a full page may stand between 1.2 and 2.
  const { partitions: cappedPartitions, partials: cappedPartials } = capDividersUnderSpanShelves(partitions, [...spanShelves, ...openingSpans])
  const trimmedPartials = [...trimPartialsUnderSpanShelves([...earlyPartials, ...latePartials], [...spanShelves, ...openingSpans]), ...cappedPartials]
  const cutTops = new Map(trimmedPartials.map((part) => [part.specIndex, (part.y0 ?? 0) + part.height]))
  const spanned = splitZonesBySpanShelves(
    splitZonesByBayShelves(splitZonesByPartialPartitions(sideZones, allPartials, (part) => cutTops.get(part.specIndex) ?? Infinity), bayShelves),
    [...spanShelves, ...openingSpans],
  )
  const namedZones = plainSideLabels(splitZonesByPartialPartitions(spanned, trimmedPartials))
  const placedBeforeLate = [...columnShelves, ...spanShelves, ...bayShelves, ...openingSpans]
  // Those over several sides have all had their turn.
  const { bays: lateBays, bayError: lateBayError } = placeOpeningShelves(input.fixedShelves, namedZones, placedBeforeLate, T)
  const lateSplit = lateBays.length > 0 ? splitZonesByBayShelves(namedZones, lateBays) : namedZones
  const stacked = plainSideLabels(splitZonesByPartialPartitions(lateSplit, trimmedPartials))
  const atTop = (y: number) => y >= input.innerH - 0.5
  /** The gap under the fronts between the sides. */
  const gapUnder = (y0: number) => (input.slidingTrack && y0 <= 0.5 ? 0 : INNER_FRONT_BOTTOM_GAP)
  const rawZones = labelColumnStacks(stacked).map((bare): ResolvedZone => {
    const zone = { ...bare, frontRise: gapUnder(bare.y0) }
    if (!atTop(zone.y1)) return zone
    const drop = underRails(input.railedBoxes, zone.x0, zone.x1)
    return {
      ...zone,
      y1: zone.y1 - drop,
      innerH: Math.max(0, zone.innerH - drop),
      ...(input.fasciaH ? { frontDrop: input.fasciaH } : {}),
    }
  })
  const pages = trimmedPartials.map((part) =>
    atTop((part.y0 ?? 0) + part.height) ? { ...part, height: part.height - underRails(input.railedBoxes, part.xLeft, part.xRight) } : part,
  )
  const shelves = [...placedBeforeLate, ...lateBays]
    .map((shelf) => cutAroundPages(shelf, columns, pages))
    .sort((a, b) => a.yBottom - b.yBottom || (a.columnIndex ?? -1) - (b.columnIndex ?? -1))
  const missedBay = input.fixedShelves.findIndex(
    (spec, index) => shelfFillsOpening(spec) && !shelves.some((shelf) => shelf.specIndex === index),
  )
  const missedBayError =
    missedBay >= 0 ? `Няма страна ${input.fixedShelves[missedBay]?.bayPath ?? ''} за фиксирания рафт.` : null
  const clashError = fixedShelfClash(shelves, columns, innerW, [
    ...cappedPartitions.map((page) => ({ xLeft: page.xLeft, xRight: page.xRight, y0: 0, y1: page.riseMm ?? input.innerH })),
    ...pages.map((page) => ({ xLeft: page.xLeft, xRight: page.xRight, y0: page.y0 ?? 0, y1: (page.y0 ?? 0) + page.height })),
  ])
  const zoned = shelves.length > 0 || cappedPartitions.length > 0 || allPartials.length > 0
  const doorSpan: DoorSpan = zoned ? input.doorSpan : 'full'
  const cabinetRails = parseClothesRails(input.clothesRails, input.hasClothesRail)

  const zones: LaidOutZone[] = rawZones.map((z) => {
    if (!zoned) {
      const movableShelves = input.movableShelves ?? []
      const shelfCount = movableShelves.length > 0 ? movableShelves.length : input.shelfCount
      const keepout = railKeepoutsForShelves(cabinetRails, z.y0, z.y1, z.innerH, T, movableShelves)
      const movable = resolveMovableShelves(
        movableShelves,
        z.innerH,
        T,
        shelfCount,
        {
          closedBottom: !z.isFirst,
          closedTop: !z.isLast,
        },
        keepout,
      )
      return {
        ...z,
        shelfCount,
        movableShelves,
        doorCount: input.doorCount,
        drawerFrontHeights: input.drawerFrontHeights,
        cutFromOneBoard: input.cutFromOneBoard,
        clothesRails: cabinetRails,
        hasClothesRail: cabinetRails.length > 0,
        movable,
        rails: resolveClothesRails(cabinetRails, z.y0, z.y1, movable),
      }
    }
    const f = zoneFittingsOf(input.zones, z.id)
    const shelfCount = shelfCountFromFittings(f)
    const movableShelves = f.movableShelves ?? []
    const clothesRails = parseClothesRails(f.clothesRails, f.hasClothesRail)
    const keepout = railKeepoutsForShelves(clothesRails, z.y0, z.y1, z.innerH, T, movableShelves)
    const movable = resolveMovableShelves(
      movableShelves,
      z.innerH,
      T,
      shelfCount,
      {
        closedBottom: !z.isFirst,
        closedTop: !z.isLast,
      },
      keepout,
    )
    return {
      ...z,
      ...f,
      shelfCount,
      movableShelves,
      clothesRails,
      hasClothesRail: clothesRails.length > 0,
      doorCount: doorSpan === 'zones' ? f.doorCount : 0,
      movable,
      rails: resolveClothesRails(clothesRails, z.y0, z.y1, movable),
    }
  })
  joinAdjacentZoneFronts(zones)
  joinAdjacentColumnFronts(zones, { doors: input.innerDoors, drawers: input.innerDrawerFronts })

  const insetFrontH = Math.max(0, input.innerH - (input.fasciaH ?? 0) - gapUnder(0))
  const fullDoorCount = zoned && doorSpan === 'full' ? input.doorCount : 0
  let fullDrawerFrontHeights = zoned ? input.drawerFrontHeights.filter((h) => h > 0) : []
  // Fronts that reach the board under them give up the gap from the lowest one. Under a door the door does.
  if (input.innerDrawerFronts) {
    for (const zone of zones) {
      if (zone.doorCount === 0 && zone.frontRise) zone.drawerFrontHeights = withBottomGap(zone.drawerFrontHeights, zoneInsetFrontHeight(zone))
    }
    if (fullDoorCount === 0 && gapUnder(0) > 0) fullDrawerFrontHeights = withBottomGap(fullDrawerFrontHeights, insetFrontH)
  }

  return {
    shelves,
    partitions: cappedPartitions,
    partialPartitions: pages,
    fasciaH: input.fasciaH ?? 0,
    insetFrontH,
    columns,
    zones,
    doorSpan,
    fullDoorCount,
    fullDrawerFrontHeights,
    error:
      shelfError ??
      spanError ??
      partitionError ??
      partialError ??
      bayError ??
      openingSpanError ??
      latePartialError ??
      lateBayError ??
      missedBayError ??
      clashError,
  }
}

/**
 * The openings right under the top, left to right: what goes there (rails, a top between the sides)
 * is one piece in each. A page that ends lower, under a shelf over two sides, does not divide it.
 * `hanging` is a fascia: it comes down into the opening, so a page standing on a shelf divides it too.
 */
export function topBays(
  layout: Pick<InteriorLayout, 'partitions' | 'partialPartitions'>,
  innerW: number,
  innerH: number,
  hanging = false,
): { x0: number; x1: number; innerW: number }[] {
  const pages = [
    ...layout.partitions.filter((part) => part.riseMm == null),
    ...(hanging ? layout.partialPartitions.filter((part) => (part.y0 ?? 0) + part.height >= innerH - 0.5) : []),
  ].sort((a, b) => a.xLeft - b.xLeft)
  const starts = [0, ...pages.map((page) => page.xRight)]
  const ends = [...pages.map((page) => page.xLeft), innerW]
  return starts.map((x0, i) => ({ x0, x1: ends[i]!, innerW: Math.max(0, ends[i]! - x0) }))
}

/** The same before anything is said about doors and drawers: only the shelves and the pages count. */
export function topBaysOf(
  p: { thickness: number; fixedShelves?: FixedShelfSpec[]; partitions?: PartitionSpec[]; topStyle: string },
  innerW: number,
  innerH: number,
): ReturnType<typeof topBays> {
  const layout = layoutInterior({
    innerH,
    innerW,
    thickness: p.thickness,
    fixedShelves: p.fixedShelves ?? [],
    partitions: p.partitions ?? [],
    doorSpan: 'full',
    doorCount: 0,
    shelfCount: 0,
    drawerFrontHeights: [],
    cutFromOneBoard: false,
    hasClothesRail: false,
  })
  return topBays(layout, innerW, innerH, p.topStyle === 'fascia')
}

export function layoutCounts(layout: InteriorLayout): {
  fixedShelves: number
  partitions: number
  shelfCount: number
  doorCount: number
  drawerCount: number
  clothesRailCount: number
} {
  let shelfCount = 0
  let doorCount = layout.fullDoorCount
  let drawerCount = layout.fullDrawerFrontHeights.length
  let clothesRailCount = 0
  for (const z of layout.zones) {
    shelfCount += z.shelfCount
    doorCount += z.doorCount
    drawerCount += z.drawerFrontHeights.length
    clothesRailCount += z.clothesRails.length
  }
  return {
    fixedShelves: layout.shelves.length,
    partitions:
      layout.partitions.filter((part) => part.riseMm == null).length + layout.partialPartitions.length,
    shelfCount,
    doorCount,
    drawerCount,
    clothesRailCount,
  }
}

export function allDrawerFrontHeights(layout: InteriorLayout): number[] {
  return [...layout.fullDrawerFrontHeights, ...layout.zones.flatMap((z) => z.drawerFrontHeights)]
}

/** Each drawer stack with the carcass opening it sits in (full cabinet or one column). */
export function drawerOpenings(
  layout: InteriorLayout,
  cabinetWidth: number,
  thickness: number,
): { frontHeight: number; innerCarcassW: number; label: string }[] {
  const fullInner = cabinetWidth - 2 * thickness
  const out: { frontHeight: number; innerCarcassW: number; label: string }[] = []
  for (const frontHeight of layout.fullDrawerFrontHeights) {
    out.push({ frontHeight, innerCarcassW: fullInner, label: 'Цял шкаф' })
  }
  for (const zone of layout.zones) {
    const innerCarcassW = zone.innerW > 0 ? zone.innerW : fullInner
    for (const frontHeight of zone.drawerFrontHeights) {
      out.push({ frontHeight, innerCarcassW, label: zone.label })
    }
  }
  return out
}

export function uniqueDrawerBoxes(
  layout: InteriorLayout,
  opts: { width: number; thickness: number; slideLength: number; slideKind: SlideKind },
): { frontHeight: number; frontHeights: number[]; box: DrawerBoxRails; count: number; label: string }[] {
  const soft = isSoftCloseSlide(opts.slideKind)
  const byKey = new Map<string, { frontHeight: number; frontHeights: number[]; box: DrawerBoxRails; count: number; labels: string[] }>()
  for (const opening of drawerOpenings(layout, opts.width, opts.thickness)) {
    const box = drawerBoxRails(
      opts.width,
      opts.thickness,
      opening.frontHeight,
      opts.slideLength,
      soft,
      opening.innerCarcassW,
    )
    if (!box) continue
    // The same box is the same drawer, whatever its front: a front 1 mm lower gives the same rails.
    const key = [box.drawerOuterW, box.outer.width, box.outer.height, box.inner.width, box.inner.height]
      .map((mm) => Math.round(mm * 10))
      .join(':')
    const existing = byKey.get(key)
    if (existing) {
      existing.count += 1
      if (!existing.frontHeights.includes(opening.frontHeight)) existing.frontHeights.push(opening.frontHeight)
      if (!existing.labels.includes(opening.label)) existing.labels.push(opening.label)
      continue
    }
    byKey.set(key, {
      frontHeight: opening.frontHeight,
      frontHeights: [opening.frontHeight],
      box,
      count: 1,
      labels: [opening.label],
    })
  }
  return [...byKey.values()].map((v) => ({
    frontHeight: v.frontHeight,
    frontHeights: [...v.frontHeights].sort((a, b) => b - a),
    box: v.box,
    count: v.count,
    label: v.labels.length === 1 ? v.labels[0]! : v.labels.join(', '),
  }))
}

/**
 * An outer drawer front behind sliding doors, in inner-left coordinates. It covers the dividers, but the
 * outer sides stand further forward than it: next to them it stops 3 mm before the side.
 * Without columns (`frontX1` is 0) it goes from side to side.
 */
export function slidingFrontSpan(front: { frontX0: number; frontX1: number }, innerW: number): { x0: number; x1: number } {
  const beside = INNER_DRAWER_SIDE_GAP_EACH - DOOR_SIDE_GAP_EACH
  const whole = !(front.frontX1 > front.frontX0)
  return {
    x0: whole || front.frontX0 < 0 ? beside : front.frontX0,
    x1: whole || front.frontX1 > innerW ? innerW - beside : front.frontX1,
  }
}

export function zoneFrontBox(
  zone: ResolvedZone,
  opts: { innerFloorY: number; carcassTopY: number; carcassBotY: number; thickness: number },
): { y: number; h: number } {
  if (zone.isFirst && zone.isLast) {
    return { y: opts.carcassTopY, h: Math.max(1, opts.carcassBotY - opts.carcassTopY) }
  }
  const y = opts.innerFloorY - zone.frontY1
  return { y, h: Math.max(1, zone.frontHeight) }
}

/** How much the lowest of these fronts gives up for the gap under it: only what the gap itself takes. */
export function lowestFrontGives(heights: number[], openingH: number): number {
  if (!heights.some((h) => h > 0)) return 0
  const over = -remainingFrontHeight(openingH, heights, false)
  return over > 0 && over <= INNER_FRONT_BOTTOM_GAP ? over : 0
}

function withBottomGap(heights: number[], openingH: number): number[] {
  const give = lowestFrontGives(heights, openingH)
  const lowest = heights.findLastIndex((h) => h > 0)
  return give > 0 ? heights.map((h, i) => (i === lowest ? h - give : h)) : heights
}

/** What the fronts between the sides have in this part: under the fascia, with a gap at the bottom. */
export function zoneInsetFrontHeight(zone: { innerH: number; frontDrop?: number; frontRise?: number }): number {
  return zone.innerH - (zone.frontDrop ?? 0) - (zone.frontRise ?? 0)
}

/**
 * Inner door / drawer opening: underside of the board above to the top of the
 * board below. Does not cover the front edge of the top, bottom, or a shelf.
 */
export function zoneInsetFrontBox(
  zone: ResolvedZone,
  opts: { innerFloorY: number },
): { y: number; h: number } {
  const drop = zone.frontDrop ?? 0
  return { y: opts.innerFloorY - zone.y1 + drop, h: Math.max(1, zoneInsetFrontHeight(zone)) }
}

/** Some opening of the cabinet has a hinged door and drawer fronts, one over the other. */
export function doorUnderDrawers(p: {
  doorStyle?: string
  doorCount: number
  doorSpan?: DoorSpan
  drawerFrontHeights: number[]
  fixedShelves?: FixedShelfSpec[]
  partitions?: PartitionSpec[]
  zones?: Partial<Record<CabinetZoneId, ZoneFittings>>
}): boolean {
  if (p.doorStyle === 'sliding') return false
  const both = (doorCount: number, fronts: number[]) => doorCount > 0 && fronts.some((h) => h > 0)
  const split = (p.fixedShelves?.length ?? 0) > 0 || (p.partitions?.length ?? 0) > 0
  if (!split || p.doorSpan !== 'zones') return both(p.doorCount, p.drawerFrontHeights)
  return Object.values(p.zones ?? {}).some((zone) => zone != null && both(zone.doorCount, zone.drawerFrontHeights))
}

/**
 * A door under drawers stands in one line with them: when either goes between the sides, both do.
 * Every type of cabinet is read through this, so the cut, the drawings and the dialog agree.
 */
export function frontsInOneLine<P extends Parameters<typeof doorUnderDrawers>[0] & { innerDoors?: boolean; innerDrawerFronts?: boolean }>(p: P): P {
  if (p.innerDoors === p.innerDrawerFronts || !doorUnderDrawers(p)) return p
  return { ...p, innerDoors: true, innerDrawerFronts: true }
}

/** Overlay opening, or the inner cavity when the fronts sit between the sides. */
export function frontStackOpeningHeight(
  overlayHeight: number,
  innerHeight: number,
  opts: {
    insetDrawers?: boolean
    insetDoors?: boolean
    hasDrawers: boolean
    hasDoors: boolean
  },
): number {
  const drawersInset = opts.hasDrawers ? opts.insetDrawers === true : true
  const doorsInset = opts.hasDoors ? opts.insetDoors === true : true
  return drawersInset && doorsInset ? innerHeight : overlayHeight
}

export function zoneStackOpeningHeight(
  z: { frontHeight: number; innerH: number; frontDrop?: number; frontRise?: number; drawerFrontHeights: number[]; doorCount: DoorCount },
  insetDrawers: boolean,
  insetDoors: boolean,
): number {
  return frontStackOpeningHeight(z.frontHeight, zoneInsetFrontHeight(z), {
    insetDrawers,
    insetDoors,
    hasDrawers: z.drawerFrontHeights.some((h) => h > 0),
    hasDoors: z.doorCount > 0,
  })
}

export interface StackedFront {
  kind: 'drawer' | 'door'
  yFromFrontTop: number
  height: number
  index: number
  doorIndex?: number
  doorCount?: DoorCount
}

/** Finished front rectangles inside a zone (or the whole carcass), top → bottom. */
export function stackFronts(input: {
  frontHeight: number
  doorCount: DoorCount
  drawerFrontHeights: number[]
  clearanceBottom?: number
  /** Hang the drawers under the top. The empty height stays below them. */
  fromTop?: boolean
}): StackedFront[] {
  const drawers = input.drawerFrontHeights.filter((h) => h > 0)
  const hasDoor = input.doorCount > 0
  const bottom = input.clearanceBottom ?? 0
  const out: StackedFront[] = []
  let y = DOOR_CLEARANCE_TOP
  if (!hasDoor && drawers.length > 0 && !input.fromTop) {
    const leftover = remainingFrontHeight(input.frontHeight, drawers, false, bottom)
    if (leftover > 0) y += leftover
  }
  drawers.forEach((h, i) => {
    out.push({ kind: 'drawer', yFromFrontTop: y, height: h, index: i })
    y += h + DRAWER_DOOR_GAP
  })
  if (hasDoor) {
    const leftover = remainingFrontHeight(input.frontHeight, drawers, true, bottom)
    if (leftover > 0) {
      out.push({
        kind: 'door',
        yFromFrontTop: y,
        height: leftover,
        index: 0,
        doorCount: input.doorCount,
      })
    }
  }
  return out
}

export function validateZoneFronts(
  layout: InteriorLayout,
  carcassFrontHeight: number,
  clearanceBottom = 0,
  inset?: { drawers?: boolean; doors?: boolean; innerH?: number },
): string | null {
  if (layout.error) return layout.error
  const insetDrawers = inset?.drawers === true
  const insetDoors = inset?.doors === true
  for (const z of layout.zones) {
    const bottom = z.y0 <= 0.5 ? clearanceBottom : 0
    const opening = zoneStackOpeningHeight(z, insetDrawers, insetDoors)
    const leftover = remainingFrontHeight(opening, z.drawerFrontHeights, z.doorCount > 0, bottom)
    if (leftover < 0) {
      return `${z.label}: челата не събират във височината.`
    }
    if (z.doorCount > 0 && leftover < 80) {
      return `${z.label}: останалата височина за вратата е твърде малка.`
    }
  }
  if (layout.fullDoorCount > 0 || layout.fullDrawerFrontHeights.length > 0) {
    const opening = frontStackOpeningHeight(carcassFrontHeight, inset?.innerH ?? carcassFrontHeight, {
      insetDrawers,
      insetDoors,
      hasDrawers: layout.fullDrawerFrontHeights.length > 0,
      hasDoors: layout.fullDoorCount > 0,
    })
    const leftover = remainingFrontHeight(
      opening,
      layout.fullDrawerFrontHeights,
      layout.fullDoorCount > 0,
      clearanceBottom,
    )
    if (leftover < 0) return 'Челата на целия шкаф не събират във височината.'
    if (layout.fullDoorCount > 0 && leftover < 80) return 'Височината за вратите на целия шкаф е твърде малка.'
  }
  return null
}

export function fittingsCountsFromParams(p: {
  fixedShelves?: FixedShelfSpec[]
  partitions?: PartitionSpec[]
  doorSpan?: DoorSpan
  doorCount: DoorCount
  shelfCount: number
  movableShelves?: MovableShelfSpec[]
  drawerFrontHeights: number[]
  hasClothesRail?: boolean
  clothesRails?: ClothesRailSpec[]
  zones?: Partial<Record<CabinetZoneId, ZoneFittings>>
}): {
  fixedShelves: number
  partitions: number
  shelfCount: number
  doorCount: number
  drawerCount: number
  clothesRailCount: number
} {
  const fixed = p.fixedShelves?.length ?? 0
  const parts = p.partitions?.length ?? 0
  if (fixed === 0 && parts === 0) {
    const movable = p.movableShelves ?? []
    return {
      fixedShelves: 0,
      partitions: 0,
      shelfCount: movable.length > 0 ? movable.length : p.shelfCount,
      doorCount: p.doorCount,
      drawerCount: p.drawerFrontHeights.length,
      clothesRailCount: parseClothesRails(p.clothesRails, p.hasClothesRail).length,
    }
  }
  let shelfCount = 0
  let doorCount = p.doorSpan === 'full' ? p.doorCount : 0
  let drawerCount = p.drawerFrontHeights.length
  let clothesRailCount = 0
  for (const z of Object.values(p.zones ?? {})) {
    if (!z) continue
    shelfCount += shelfCountFromFittings(z)
    if (p.doorSpan !== 'full') doorCount += z.doorCount
    drawerCount += z.drawerFrontHeights.length
    clothesRailCount += parseClothesRails(z.clothesRails, z.hasClothesRail).length
  }
  return { fixedShelves: fixed, partitions: parts, shelfCount, doorCount, drawerCount, clothesRailCount }
}

export function zoneSplitRuleSection(): RuleSection {
  return {
    id: 'zones',
    title: 'Части по рафт',
    blocks: [
      {
        title: 'Долна, средна и горна част',
        lines: [
          `Долна част: от долната страна на дъното до горната страна на рафта, после ${DOOR_CLEARANCE_TOP} мм фуга горе.`,
          `Горна част: от долната страна на рафта до горната точка на отвора, после ${DOOR_CLEARANCE_TOP} мм фуга горе.`,
          `Средна част: от долната страна на долния рафт до горната страна на горния, със същата фуга ${DOOR_CLEARANCE_TOP} мм.`,
          'Съседните чела се срещат на горната страна на рафта и не се застъпват върху него.',
          '„На целия шкаф“ е върху целия корпус, без да се реже на части.',
        ],
      },
      {
        title: 'Колони',
        lines: [
          `Разделителна страница дели шкафа отляво надясно: ${columnLabel(0, 3)}, ${columnLabel(1, 3)}, ${columnLabel(2, 3)}.`,
          '„На равни части“ слага страниците в избраната страна с еднакъв отвор. 3 равни части са 2 страници.',
          'Първата разделителна страница прави Страна 1 и Страна 2. Страна 1 на 3 равни става Страна 1.1, Страна 1.2 и Страна 1.3. Страна 2 си остава.',
          'Ако рафтът в страна 1 остава цял, горната част е Страна 1, а долните отвори са Страна 1.1, Страна 1.2 и Страна 1.3.',
          'Фиксиран рафт в страна 1.1 е широк колкото този отвор. Съседни страни, например 1.1 и 1.2, могат да носят един рафт: едно парче през двете, а разделителят между тях остава само отдолу. Мястото над срязаната страница е Страна 1. Ако над него вече има рафт със Страна 1, горното става Страна 1 горе, а срязаното — Страна 1 долу.',
          'Ако в страната има фиксиран рафт, равните страници стигат до него и не продължават до плота. Рафтът остава цял.',
          'Страница в долната част под фиксиран рафт стига само до рафта. Не продължава до горе на шкафа. Рафтът над нея остава цял.',
          'Хоризонталните части остават Долна, Средна и Горна. Заедно се четат „Страна 1 · Долна част“.',
        ],
      },
    ],
  }
}
