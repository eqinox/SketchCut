import { itemFront, itemSize, type WorktopItem } from '@/lib/cabinets/worktop-items'
import { ROOM_WALL_MM, type RoomPlan } from '@/lib/room'
import { isFixture, type RoomOpening, type RoomOpeningKind, openingsIn, type RoomWall } from '@/lib/room-openings'

/** Round the room on the plan there is place for the walls and the size lines. */
export const PAD_L = 520
const PAD_R = 160
export const PAD_T = 120
const PAD_B = 420
/** The room's back left corner on the plan. */
export const INNER_X = PAD_L + ROOM_WALL_MM
export const INNER_Y = PAD_T + ROOM_WALL_MM

type Size = { width: number; depth: number }
export type Box = { x: number; y: number; w: number; d: number }

/** Where a box standing in the room (x from the left wall, y from the front wall) is on the plan: its upper left corner. */
export function onPlan(room: { depth: number }, box: { x: number; y: number; d: number }) {
  return { x: INNER_X + box.x, y: INNER_Y + (room.depth - box.y - box.d) }
}
/** The other way: a point of the plan as a point in the room. */
export function inRoom(room: { depth: number }, point: { x: number; y: number }) {
  return { x: point.x - INNER_X, y: room.depth - (point.y - INNER_Y) }
}

/** Where on the drawing a point of the screen is. */
export function pointOnSvg(svg: SVGSVGElement | null, at: { clientX: number; clientY: number }) {
  const ctm = svg?.getScreenCTM()
  if (!svg || !ctm) return { x: 0, y: 0 }
  const point = svg.createSVGPoint()
  point.x = at.clientX
  point.y = at.clientY
  const local = point.matrixTransform(ctm.inverse())
  return { x: local.x, y: local.y }
}

/** How much of the drawing is seen: a deep niche goes out past its edge. */
export function planFrame(room: RoomPlan) {
  const width = PAD_L + ROOM_WALL_MM * 2 + room.width + PAD_R
  const past = { left: 0, right: 0, front: 0, back: 0 }
  for (const opening of openingsIn(room)) {
    if (opening.kind === 'niche') past[opening.wall] = Math.max(past[opening.wall], opening.depth)
  }
  const left = Math.max(0, past.left - PAD_L - ROOM_WALL_MM)
  const right = Math.max(0, past.right - PAD_R - ROOM_WALL_MM)
  const top = Math.max(0, past.back - PAD_T - ROOM_WALL_MM)
  const bottom = Math.max(0, past.front - PAD_B - ROOM_WALL_MM)
  const planHeight = PAD_T + ROOM_WALL_MM * 2 + room.depth + PAD_B
  return {
    width,
    /** Seen from above. */
    planView: `-${left} -${top} ${width + left + right} ${planHeight + top + bottom}`,
    /** Seen from the front. */
    frontView: `-${left} 0 ${width + left + right} ${PAD_T + room.height + PAD_B}`,
  }
}

export function openingRect(room: Size, opening: RoomOpening) {
  const { along, span, wall, kind } = opening
  // A socket or switch is a small mark on the inside of its wall; a bump or a radiator stands into the room.
  const inside = isFixture(kind) || kind === 'bump' || kind === 'radiator'
  const deep = inside
    ? kind === 'bump'
      ? Math.max(20, opening.depth)
      : kind === 'radiator'
        ? 135
        : 70
    : kind === 'niche'
      ? Math.max(ROOM_WALL_MM, opening.depth)
      : ROOM_WALL_MM
  const into = inside ? deep : 0
  if (wall === 'front') return { x: INNER_X + along, y: INNER_Y + room.depth - into, w: span, h: deep }
  if (wall === 'back') return { x: INNER_X + along, y: INNER_Y - deep + into, w: span, h: deep }
  const y = INNER_Y + room.depth - along - span
  if (wall === 'left') return { x: INNER_X - deep + into, y, w: deep, h: span }
  return { x: INNER_X + room.width - into, y, w: deep, h: span }
}

/** The wall at a point of the plan, or the nearest one and how far it is. */
export function wallAt(localX: number, localY: number, width: number, depth: number): { wall: RoomWall; dist: number } {
  const bands: { wall: RoomWall; x: number; y: number; w: number; h: number; dist: number }[] = [
    { wall: 'front', x: INNER_X, y: INNER_Y + depth, w: width, h: ROOM_WALL_MM, dist: Math.abs(localY - (INNER_Y + depth)) },
    { wall: 'back', x: INNER_X, y: PAD_T, w: width, h: ROOM_WALL_MM, dist: Math.abs(localY - INNER_Y) },
    { wall: 'left', x: PAD_L, y: INNER_Y, w: ROOM_WALL_MM, h: depth, dist: Math.abs(localX - INNER_X) },
    { wall: 'right', x: INNER_X + width, y: INNER_Y, w: ROOM_WALL_MM, h: depth, dist: Math.abs(localX - (INNER_X + width)) },
  ]
  const inside = bands.find(
    (band) => localX >= band.x && localX <= band.x + band.w && localY >= band.y && localY <= band.y + band.h,
  )
  if (inside) return { wall: inside.wall, dist: 0 }
  const nearest = bands.reduce((best, band) => (band.dist < best.dist ? band : best))
  return { wall: nearest.wall, dist: nearest.dist }
}

/** How a window, door, niche or bump starts when it is drawn on the plan. */
export function strokeOf(kind: RoomOpeningKind, roomHeight: number) {
  if (kind === 'door') return { height: Math.min(2100, Math.max(120, roomHeight - 40)), sill: 0, depth: 0 }
  if (kind === 'niche') return { height: 600, sill: 1100, depth: 220 }
  if (kind === 'bump') return { height: roomHeight, sill: 0, depth: 300 }
  return { height: 1400, sill: 900, depth: 0 }
}

/** How far along its wall a point of the plan is. */
export function pointerAlong(wall: RoomWall, point: { x: number; y: number }, depth: number) {
  if (wall === 'front' || wall === 'back') return point.x - INNER_X
  return INNER_Y + depth - point.y
}

/** A hob or sink on the plan, in room mm; `part` is a piece of it, measured from its left front corner. */
export function itemOnPlan(
  top: { x: number; y: number; turn: number },
  length: number,
  depth: number,
  item: WorktopItem,
  part?: { x: number; z: number; w: number; d: number },
): Box {
  const size = itemSize(item)
  const own = part ?? { x: 0, z: 0, ...size }
  const x = item.at - size.w / 2 + own.x
  const z = itemFront(item, depth) + own.z
  if (top.turn === 0) return { x: top.x + x, y: top.y + z, w: own.w, d: own.d }
  if (top.turn === 2) return { x: top.x + length - x - own.w, y: top.y + depth - z - own.d, w: own.w, d: own.d }
  if (top.turn === 1) return { x: top.x + z, y: top.y + length - x - own.w, w: own.d, d: own.w }
  return { x: top.x + depth - z - own.d, y: top.y + x, w: own.d, d: own.w }
}
