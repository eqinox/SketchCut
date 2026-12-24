import { parseColorVariants, type ColorVariant } from '@/lib/color-variants'
import { obstacleBoxes, openingsIn, parseOpenings, type BumpBox, type RoomOpening, type RoomWall } from '@/lib/room-openings'

/** A room the project cabinets are arranged in. Sizes are the clear opening, in mm. */

export interface RoomPiece {
  id: string
  cabinetId: string
  /** Clear mm from the left wall to the piece's left side. */
  x: number
  /** Clear mm from the front wall to the piece's front side. */
  y: number
  /** Clear mm from the floor to the bottom of the piece, legs included. */
  lift: number
  /** Quarter turns clockwise, seen from above. */
  turn: 0 | 1 | 2 | 3
  /** The piece under it, when the two make one column: they are moved and widened together. */
  on?: string
}

export interface RoomPlan {
  width: number
  depth: number
  height: number
  floorColor: string
  wallColor: string
  /** Missing: the usual off-white. */
  ceilingColor?: string
  /**
   * A picture laid over the walls, the floor or the ceiling, repeated every metre (wallpaper,
   * tiles, parquet…). A small JPEG data URL. Missing: the plain colour.
   */
  wallImage?: string
  floorImage?: string
  ceilingImage?: string
  /** The skirting board along the floor: 'oak' (the photo decor), 'wenge' or a colour. Missing: white. */
  skirting?: string
  pieces: RoomPiece[]
  /**
   * Windows, doors and niches. Missing means the original left-wall window.
   * An empty list means the walls are plain.
   */
  openings?: RoomOpening[]
  /** Ready colour variants for the client, saved with the project and sent with the link. */
  variants?: ColorVariant[]
}

export const DEFAULT_ROOM: RoomPlan = {
  width: 4000,
  depth: 3500,
  height: 2600,
  floorColor: '#c4a574',
  wallColor: '#f3efe6',
  pieces: [],
}

export const DEFAULT_CEILING = '#f6f4f0'

/** Ready decors that come with the program (the laminate from the user's floor photo). */
export const LAMINATE_OAK = '/textures/laminate-oak.jpg'
export const SKIRTING_OAK = '/textures/oak-skirting.jpg'

/** A room picture must be a small JPEG or PNG data URL, or one of the ready decors. */
export function roomImageOf(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  if (/^\/textures\/[a-z0-9-]+\.(jpg|png)$/.test(value)) return value
  return /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(value) && value.length < 400_000 ? value : undefined
}

/** The skirting board's look: 'oak', 'wenge' or a colour; white when missing. */
export function skirtingOf(value: unknown): string {
  if (value === 'oak' || value === 'wenge') return value
  return typeof value === 'string' && HEX.test(value) ? value.toLowerCase() : '#f7f4ef'
}

/** Drawn wall thickness on the plan. The typed size stays the clear opening. */
export const ROOM_WALL_MM = 120

const HEX = /^#[0-9a-fA-F]{6}$/

function whole(value: unknown, fallback: number, min: number, max: number): number {
  const n = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(n)) return fallback
  return Math.max(min, Math.min(max, Math.round(n)))
}

function colorOf(value: unknown, fallback: string): string {
  return typeof value === 'string' && HEX.test(value) ? value : fallback
}

export function parseRoomPlan(raw: unknown): RoomPlan {
  const rec = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
  const pieces = Array.isArray(rec.pieces)
    ? rec.pieces.flatMap((item) => {
        if (!item || typeof item !== 'object') return []
        const row = item as Record<string, unknown>
        if (typeof row.id !== 'string' || typeof row.cabinetId !== 'string') return []
        const turn = whole(row.turn, 0, 0, 3) as 0 | 1 | 2 | 3
        return [
          {
            id: row.id,
            cabinetId: row.cabinetId,
            x: whole(row.x, 0, -5000, 20000),
            y: whole(row.y, 0, -5000, 20000),
            lift: whole(row.lift, 0, 0, 5000),
            turn,
            ...(typeof row.on === 'string' && row.on !== row.id ? { on: row.on } : {}),
          },
        ]
      })
    : []
  const width = whole(rec.width, DEFAULT_ROOM.width, 1000, 20000)
  const depth = whole(rec.depth, DEFAULT_ROOM.depth, 1000, 20000)
  const height = whole(rec.height, DEFAULT_ROOM.height, 1800, 5000)
  const openings = Object.prototype.hasOwnProperty.call(rec, 'openings') ? parseOpenings(rec.openings) : undefined
  return {
    width,
    depth,
    height,
    floorColor: colorOf(rec.floorColor, DEFAULT_ROOM.floorColor),
    wallColor: colorOf(rec.wallColor, DEFAULT_ROOM.wallColor),
    ...(typeof rec.ceilingColor === 'string' && HEX.test(rec.ceilingColor) ? { ceilingColor: rec.ceilingColor } : {}),
    ...(roomImageOf(rec.wallImage) ? { wallImage: roomImageOf(rec.wallImage) } : {}),
    ...(roomImageOf(rec.floorImage) ? { floorImage: roomImageOf(rec.floorImage) } : {}),
    ...(roomImageOf(rec.ceilingImage) ? { ceilingImage: roomImageOf(rec.ceilingImage) } : {}),
    ...(rec.skirting === 'oak' || rec.skirting === 'wenge' || (typeof rec.skirting === 'string' && HEX.test(rec.skirting))
      ? { skirting: skirtingOf(rec.skirting) }
      : {}),
    pieces,
    ...(openings !== undefined ? { openings } : {}),
    ...(parseColorVariants(rec.variants).length > 0 ? { variants: parseColorVariants(rec.variants) } : {}),
  }
}

export function pieceSpan(turn: number, width: number, depth: number): { w: number; d: number } {
  return turn % 2 === 1 ? { w: depth, d: width } : { w: width, d: depth }
}

/** Base cabinets 820, a 38 worktop and 600 clear over it. */
export const DEFAULT_WALL_LIFT_MM = 1458

/** A wall cabinet hangs, its bottom `hangMm` from the floor. Everything else stands on the floor. */
export function defaultLift(typeId: string, height: number, roomHeight: number, hangMm = DEFAULT_WALL_LIFT_MM): number {
  if (typeId !== 'kitchen-wall') return 0
  return Math.max(0, Math.min(hangMm, roomHeight - height))
}

type RoomBox = Pick<RoomPlan, 'width' | 'depth' | 'height' | 'openings'>

/** One solid part of a cabinet. Fronts share v = 0. z grows up from the floor. */
export interface NicheBlock {
  u0: number
  u1: number
  v0: number
  v1: number
  z0: number
  z1: number
}

function nichesIn(room: RoomBox): RoomOpening[] {
  return openingsIn(room).filter((opening) => opening.kind === 'niche')
}

function overlap(a0: number, a1: number, b0: number, b1: number): number {
  return Math.min(a1, b1) - Math.max(a0, b0)
}

/** A part in the footprint, measured from the piece's left-front corner. */
function blockRoom(turn: number, width: number, depth: number, block: NicheBlock) {
  const { u0, u1, v0, v1 } = block
  if (turn === 1) return { x0: v0, x1: v1, y0: width - u1, y1: width - u0 }
  if (turn === 2) return { x0: width - u1, x1: width - u0, y0: depth - v1, y1: depth - v0 }
  if (turn === 3) return { x0: depth - v1, x1: depth - v0, y0: u0, y1: u1 }
  return { x0: u0, x1: u1, y0: v0, y1: v1 }
}

/** Empty millimetres between this part and the face that meets the wall. */
function gapToWall(wall: RoomWall, turn: number, width: number, depth: number, block: NicheBlock, foot: { w: number; d: number }) {
  const box = blockRoom(turn, width, depth, block)
  if (wall === 'front') return box.y0
  if (wall === 'back') return foot.d - box.y1
  if (wall === 'left') return box.x0
  return foot.w - box.x1
}

function alongRange(wall: RoomWall, turn: number, width: number, depth: number, block: NicheBlock) {
  const box = blockRoom(turn, width, depth, block)
  return wall === 'front' || wall === 'back' ? { a0: box.x0, a1: box.x1 } : { a0: box.y0, a1: box.y1 }
}

function blockFitsOpening(block: NicheBlock, lift: number, opening: RoomOpening) {
  const bottom = lift + block.z0
  const top = lift + block.z1
  return bottom >= opening.sill - 1 && top <= opening.sill + opening.height + 1 && block.z1 - block.z0 <= opening.height + 1
}

/**
 * How far the outer face may pass the wall.
 * A part enters only while its whole height sits in the opening.
 * The empty step behind a shallower cabinet does not count as solid.
 */
function intrusionLimit(
  blocks: NicheBlock[],
  wall: RoomWall,
  turn: number,
  width: number,
  depth: number,
  foot: { w: number; d: number },
  lift: number,
  opening: RoomOpening,
) {
  const limits = blocks.map((block) => {
    const gap = Math.max(0, gapToWall(wall, turn, width, depth, block, foot))
    const along = alongRange(wall, turn, width, depth, block)
    const fits = blockFitsOpening(block, lift, opening) && along.a1 - along.a0 <= opening.span + 1
    return fits ? gap + opening.depth : gap
  })
  let allowed = Math.min(...limits)
  const placeable = (into: number) => {
    let lo = Number.NEGATIVE_INFINITY
    let hi = Number.POSITIVE_INFINITY
    for (const block of blocks) {
      const gap = Math.max(0, gapToWall(wall, turn, width, depth, block, foot))
      if (gap >= into - 0.5) continue
      if (!blockFitsOpening(block, lift, opening)) return null
      const along = alongRange(wall, turn, width, depth, block)
      lo = Math.max(lo, opening.along - along.a0)
      hi = Math.min(hi, opening.along + opening.span - along.a1)
    }
    return hi >= lo - 1 ? { lo, hi } : null
  }
  if (placeable(allowed)) return allowed
  let lo = 0
  let hi = Math.max(0, allowed)
  for (let step = 0; step < 24; step += 1) {
    const mid = (lo + hi) / 2
    if (placeable(mid)) lo = mid
    else hi = mid
  }
  return lo
}

function alongSlot(
  blocks: NicheBlock[],
  wall: RoomWall,
  turn: number,
  width: number,
  depth: number,
  foot: { w: number; d: number },
  lift: number,
  opening: RoomOpening,
  into: number,
  alongStart: number,
) {
  let lo = Number.NEGATIVE_INFINITY
  let hi = Number.POSITIVE_INFINITY
  let crosses = false
  for (const block of blocks) {
    const gap = Math.max(0, gapToWall(wall, turn, width, depth, block, foot))
    if (gap >= into - 0.5) continue
    if (!blockFitsOpening(block, lift, opening)) return null
    crosses = true
    const along = alongRange(wall, turn, width, depth, block)
    lo = Math.max(lo, opening.along - along.a0)
    hi = Math.min(hi, opening.along + opening.span - along.a1)
  }
  if (!crosses) return alongStart
  if (hi < lo - 1) return null
  return Math.max(lo, Math.min(hi, alongStart))
}

function sinkIntoNiche(
  room: RoomBox,
  piece: RoomPiece,
  w: number,
  d: number,
  h: number,
  lift: number,
  blocks: NicheBlock[],
  width: number,
  depth: number,
): { x: number; y: number; lift: number } | null {
  const x = Math.round(piece.x)
  const y = Math.round(piece.y)
  const cuts: { wall: RoomWall; intrusion: number }[] = [
    { wall: 'front', intrusion: Math.max(0, -y) },
    { wall: 'back', intrusion: Math.max(0, y + d - room.depth) },
    { wall: 'left', intrusion: Math.max(0, -x) },
    { wall: 'right', intrusion: Math.max(0, x + w - room.width) },
  ]
  cuts.sort((a, b) => b.intrusion - a.intrusion)
  const side = cuts[0]
  if (!side || side.intrusion < 1) return null
  const alongStart = side.wall === 'front' || side.wall === 'back' ? x : y
  const alongSize = side.wall === 'front' || side.wall === 'back' ? w : d
  const foot = { w, d }
  const turn = ((piece.turn % 4) + 4) % 4
  const seated = (opening: RoomOpening, at: number) => {
    const roomLift = Math.max(0, Math.min(room.height - h, Math.round(at)))
    const into = intrusionLimit(blocks, side.wall, turn, width, depth, foot, roomLift, opening)
    return into >= 1 ? { lift: roomLift, into } : null
  }
  let niche: RoomOpening | null = null
  let best = 0
  let chosen = { lift, into: 0 }
  for (const opening of nichesIn(room)) {
    if (opening.wall !== side.wall) continue
    const covered = overlap(alongStart, alongStart + alongSize, opening.along, opening.along + opening.span)
    if (covered < Math.min(80, Math.max(alongSize, 1) * 0.25) || covered <= best) continue
    const atLift = seated(opening, lift) ?? seated(opening, opening.sill)
    if (!atLift) continue
    best = covered
    niche = opening
    chosen = atLift
  }
  if (!niche || chosen.into < 1) return null
  const into = Math.min(side.intrusion, chosen.into)
  const along = alongSlot(blocks, side.wall, turn, width, depth, foot, chosen.lift, niche, into, alongStart)
  if (along == null) return null
  if (side.wall === 'front' || side.wall === 'back') {
    const nextY = side.wall === 'front' ? -into : room.depth - d + into
    return { x: Math.round(along), y: Math.round(nextY), lift: chosen.lift }
  }
  const nextX = side.wall === 'left' ? -into : room.width - w + into
  return { x: Math.round(nextX), y: Math.round(along), lift: chosen.lift }
}

export function clampPiece(
  room: RoomBox,
  piece: RoomPiece,
  size: { w: number; d: number; h: number },
  blocks?: NicheBlock[],
  /** Where the cabinet stood before this move: out of a bump it goes back toward there, as off a wall. */
  from?: { x: number; y: number },
): RoomPiece {
  const box = pieceSpan(piece.turn, size.w, size.d)
  const lift = Math.max(0, Math.min(room.height - size.h, Math.round(piece.lift)))
  const solid = blocks && blocks.length > 0 ? blocks : [{ u0: 0, u1: size.w, v0: 0, v1: size.d, z0: 0, z1: size.h }]
  const sunk = sinkIntoNiche(room, piece, box.w, box.d, size.h, lift, solid, size.w, size.d)
  if (sunk) return { ...piece, ...sunk }
  const inRoom = (x: number, y: number) => ({
    x: Math.max(0, Math.min(Math.max(0, room.width - box.w), Math.round(x))),
    y: Math.max(0, Math.min(Math.max(0, room.depth - box.d), Math.round(y))),
  })
  // A bump is part of the wall: a cabinet that would stand in it is pushed out to its face.
  const spot = pushOutOfBumps(room, inRoom(piece.x, piece.y), box, bumpsAt(room, lift, size.h), from)
  return { ...piece, ...inRoom(spot.x, spot.y), lift }
}

/** The bumps a cabinet standing from `lift` up `h` mm would run into. */
export function bumpsAt(room: RoomBox, lift: number, h: number): BumpBox[] {
  // Bumps and radiators: a cabinet stops at either as at a wall.
  return obstacleBoxes(room, openingsIn(room)).filter((b) => b.z0 < lift + h - 1 && b.z1 > lift + 1)
}

/**
 * Moves a cabinet out of any bump it stands in, keeping it in the room. With `from` (where it
 * was before the move) it goes back toward there, so a cabinet slid along a wall stops at the
 * bump's face as at a wall, instead of jumping out in front of it. Without, the shortest way.
 */
export function pushOutOfBumps(
  room: Pick<RoomBox, 'width' | 'depth'>,
  start: { x: number; y: number },
  box: { w: number; d: number },
  bumps: BumpBox[],
  from?: { x: number; y: number },
): { x: number; y: number } {
  // A start that is itself inside a bump is no guide.
  const inside = (p: { x: number; y: number }) =>
    bumps.some((b) => p.x < b.x1 - 1 && p.x + box.w > b.x0 + 1 && p.y < b.y1 - 1 && p.y + box.d > b.y0 + 1)
  const toward = from && !inside(from) ? from : null
  let spot = { ...start }
  for (let round = 0; round < 4 && bumps.length > 0; round++) {
    const hit = bumps.find((b) => spot.x < b.x1 - 1 && spot.x + box.w > b.x0 + 1 && spot.y < b.y1 - 1 && spot.y + box.d > b.y0 + 1)
    if (!hit) break
    const tries = [
      { x: hit.x0 - box.w, y: spot.y },
      { x: hit.x1, y: spot.y },
      { x: spot.x, y: hit.y0 - box.d },
      { x: spot.x, y: hit.y1 },
    ].filter((t) => t.x >= -1 && t.y >= -1 && t.x + box.w <= room.width + 1 && t.y + box.d <= room.depth + 1)
    if (tries.length === 0) break
    const goal = toward ?? spot
    spot = tries.reduce((a, b) => (Math.hypot(a.x - goal.x, a.y - goal.y) <= Math.hypot(b.x - goal.x, b.y - goal.y) ? a : b))
  }
  return { x: Math.round(spot.x), y: Math.round(spot.y) }
}

/**
 * While a cabinet is dragged: close to a wall or to a bump's face (within `pull` mm) it is pulled
 * onto it, as a bump is wall too. It never ends up inside a bump.
 */
export function pullToWallsAndBumps(
  room: RoomBox,
  spot: { x: number; y: number },
  box: { w: number; d: number },
  lift: number,
  h: number,
  pull = 80,
  /** Also pull onto the room's own walls and keep it inside. Off when the caller does the walls. */
  walls = true,
  /** Where the cabinet was a moment ago in the drag: out of a bump it goes back that way. */
  from?: { x: number; y: number },
): { x: number; y: number } {
  const bumps = bumpsAt(room, lift, h)
  let { x, y } = pushOutOfBumps(room, spot, box, bumps, from)
  // Faces the cabinet's sides could meet: the walls, and each bump's faces it lines up with.
  const xs: number[] = walls ? [0, room.width - box.w] : []
  const ys: number[] = walls ? [0, room.depth - box.d] : []
  for (const b of bumps) {
    const besideY = y < b.y1 - 1 && y + box.d > b.y0 + 1
    const besideX = x < b.x1 - 1 && x + box.w > b.x0 + 1
    if (besideY) xs.push(b.x0 - box.w, b.x1)
    if (besideX) ys.push(b.y0 - box.d, b.y1)
  }
  const nearest = (value: number, list: number[]) => {
    let best = value
    let gap = pull + 1
    for (const at of list) {
      const d = Math.abs(at - value)
      if (d <= pull && d < gap) {
        best = at
        gap = d
      }
    }
    return best
  }
  x = nearest(x, xs)
  y = nearest(y, ys)
  const out = pushOutOfBumps(room, { x, y }, box, bumps, from)
  if (!walls) return out
  return {
    x: Math.max(0, Math.min(Math.max(0, room.width - box.w), out.x)),
    y: Math.max(0, Math.min(Math.max(0, room.depth - box.d), out.y)),
  }
}

/**
 * The faces a cabinet is measured from on each side: the walls, or a bump that stands between
 * the cabinet and the wall (at its height, and level with it). The flags say a bump gives it.
 */
export function pieceLimits(
  room: RoomBox,
  spot: { x: number; y: number },
  box: { w: number; d: number },
  lift: number,
  h: number,
): {
  left: number
  right: number
  front: number
  back: number
  leftBump: boolean
  rightBump: boolean
  frontBump: boolean
  backBump: boolean
  leftWhat: string
  rightWhat: string
  frontWhat: string
  backWhat: string
} {
  const out = {
    left: 0,
    right: room.width,
    front: 0,
    back: room.depth,
    leftBump: false,
    rightBump: false,
    frontBump: false,
    backBump: false,
    /** What stands on each side when it is not the wall: 'издатината' or 'радиатора'. */
    leftWhat: '',
    rightWhat: '',
    frontWhat: '',
    backWhat: '',
  }
  const what = (b: BumpBox) => (b.radiator ? 'радиатора' : 'издатината')
  for (const b of bumpsAt(room, lift, h)) {
    const besideY = spot.y < b.y1 - 1 && spot.y + box.d > b.y0 + 1
    const besideX = spot.x < b.x1 - 1 && spot.x + box.w > b.x0 + 1
    if (besideY && b.x1 <= spot.x + 1 && b.x1 > out.left) {
      out.left = b.x1
      out.leftBump = true
      out.leftWhat = what(b)
    }
    if (besideY && b.x0 >= spot.x + box.w - 1 && b.x0 < out.right) {
      out.right = b.x0
      out.rightBump = true
      out.rightWhat = what(b)
    }
    if (besideX && b.y1 <= spot.y + 1 && b.y1 > out.front) {
      out.front = b.y1
      out.frontBump = true
      out.frontWhat = what(b)
    }
    if (besideX && b.y0 >= spot.y + box.d - 1 && b.y0 < out.back) {
      out.back = b.y0
      out.backBump = true
      out.backWhat = what(b)
    }
  }
  return out
}

/**
 * Where the back of a cabinet touches a bump's face: the face's position (x for a side face, y
 * for a front or back face), or null. Turn 0 has its back toward the back wall.
 */
export function bumpBehind(
  bumps: BumpBox[],
  spot: { x: number; y: number },
  box: { w: number; d: number },
  turn: number,
): { axis: 'x' | 'y'; at: number; from: number; to: number } | null {
  const near = (a: number, b: number) => Math.abs(a - b) < 1.5
  for (const b of bumps) {
    const besideX = spot.x < b.x1 - 1 && spot.x + box.w > b.x0 + 1
    const besideY = spot.y < b.y1 - 1 && spot.y + box.d > b.y0 + 1
    const fromX = Math.max(spot.x, b.x0)
    const toX = Math.min(spot.x + box.w, b.x1)
    const fromY = Math.max(spot.y, b.y0)
    const toY = Math.min(spot.y + box.d, b.y1)
    if (turn === 0 && besideX && near(spot.y + box.d, b.y0)) return { axis: 'y', at: b.y0, from: fromX, to: toX }
    if (turn === 2 && besideX && near(spot.y, b.y1)) return { axis: 'y', at: b.y1, from: fromX, to: toX }
    if (turn === 1 && besideY && near(spot.x + box.w, b.x0)) return { axis: 'x', at: b.x0, from: fromY, to: toY }
    if (turn === 3 && besideY && near(spot.x, b.x1)) return { axis: 'x', at: b.x1, from: fromY, to: toY }
  }
  return null
}

export function boxesOverlap(
  a: { x: number; y: number; w: number; d: number },
  b: { x: number; y: number; w: number; d: number },
): boolean {
  return a.x < b.x + b.w - 1 && a.x + a.w > b.x + 1 && a.y < b.y + b.d - 1 && a.y + a.d > b.y + 1
}

/** Stations along one axis. Consecutive gaps add up to the clear size. */
export function chainStations(spans: { a: number; b: number }[], total: number): number[] {
  const pts = [0, Math.round(total)]
  for (const span of spans) {
    const a = Math.round(Math.max(0, Math.min(span.a, span.b)))
    const b = Math.round(Math.min(total, Math.max(span.a, span.b)))
    if (b > a) {
      pts.push(a, b)
    }
  }
  return [...new Set(pts)].sort((a, b) => a - b)
}
