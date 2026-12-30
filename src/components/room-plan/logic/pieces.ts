import type { StripItem } from '@/components/CabinetStrip'
import { cabinetOuterSize, type CabinetSize, groupOuterSize, groupSolidBlocks } from '@/lib/cabinets/compose'
import { isFillerType } from '@/lib/cabinets/filler'
import { followsCabinets, isKickType } from '@/lib/cabinets/kick'
import { isWorktopType, type WorktopParams } from '@/lib/cabinets/worktop'
import { boxesOverlap, clampPiece, pieceSpan, type RoomPiece, type RoomPlan } from '@/lib/room'
import { columnOf, seatColumn } from '@/lib/room-place'
import type { Box } from '@/components/room-plan/logic/plan-geometry'
import type { CabinetInstance } from '@/types'

export type Turn = RoomPiece['turn']
/** Width, depth and height of a cabinet as it stands: the feet are in the height. */
export type BoxSize = { w: number; d: number; h: number }

/** A cabinet of the project where it stands in the room; `w` and `d` are after its turn. */
export interface Placed {
  piece: RoomPiece
  name: string
  w: number
  d: number
  h: number
  /** A kitchen worktop: lies over the cabinets. */
  worktop: boolean
  /** A plinth: under the cabinets, not drawn on the plan. */
  kick?: boolean
  /** Its length, depth and what is built into it. */
  top?: WorktopParams
}

export const standingSize = (outer: CabinetSize): BoxSize => ({ w: outer.w, d: outer.d, h: outer.h + outer.feet })

/** How big a cabinet (or a few joined ones) stands. Null: a joined one is missing from the project. */
export function sizeOfCabinet(cabinet: CabinetInstance | undefined, cabinets: CabinetInstance[]): BoxSize | null {
  const outer = cabinet ? groupOuterSize(cabinet, cabinets) : null
  return outer && standingSize(outer)
}

/** The piece kept inside the room, out of the walls and the bumps. */
export function clampCabinet(room: RoomPlan, piece: RoomPiece, cabinet: CabinetInstance, cabinets: CabinetInstance[], from?: { x: number; y: number }): RoomPiece {
  const size = sizeOfCabinet(cabinet, cabinets)
  return size ? clampPiece(room, piece, size, groupSolidBlocks(cabinet, cabinets) ?? undefined, from) : piece
}

/** All the pieces kept inside the room. Those whose cabinet is no longer in the project are left out. */
export function piecesInside(room: RoomPlan, byId: ReadonlyMap<string, CabinetInstance>, cabinets: CabinetInstance[]): RoomPiece[] {
  return room.pieces.flatMap((piece) => {
    const cabinet = byId.get(piece.cabinetId)
    return cabinet && sizeOfCabinet(cabinet, cabinets) ? [clampCabinet(room, piece, cabinet, cabinets)] : []
  })
}

/** This box takes some of the floor the cabinet stands on (or hangs over). */
export const overFloorOf = (row: Placed, box: Box) => boxesOverlap(box, { x: row.piece.x, y: row.piece.y, w: row.w, d: row.d })

/** Past a wall of the room by more than a millimetre. */
export const isOutside = (room: { width: number; depth: number }, box: Box) =>
  box.x < -1 || box.y < -1 || box.x + box.w > room.width + 1 || box.y + box.d > room.depth + 1

/** Cabinets one on another as one box: the widest, the deepest, and all the heights together. */
export function stackSize(sizes: BoxSize[]): BoxSize {
  return {
    w: Math.max(...sizes.map((size) => size.w)),
    d: Math.max(...sizes.map((size) => size.d)),
    h: sizes.reduce((sum, size) => sum + size.h, 0),
  }
}

/** How big a ready cabinet (or a whole column) stands in the room. */
export function stripSize(item: Pick<StripItem, 'cabinet' | 'column'>, cabinets: CabinetInstance[]): BoxSize | null {
  if (item.column) return stackSize(item.column.map((cabinet) => standingSize(cabinetOuterSize(cabinet.typeId, cabinet.params))))
  return sizeOfCabinet(item.cabinet, cabinets)
}

/** The pieces without these. What stood on one of them comes down to the floor. */
export function withoutPieces(pieces: RoomPiece[], gone: ReadonlySet<string>): RoomPiece[] {
  if (gone.size === 0) return pieces
  return pieces.flatMap((piece) => {
    if (gone.has(piece.id)) return []
    if (!piece.on || !gone.has(piece.on)) return [piece]
    const down: RoomPiece = { ...piece, lift: 0 }
    delete down.on
    return [down]
  })
}

export function withSeats(pieces: RoomPiece[], seats: { id: string; x: number; y: number; lift: number; turn: Turn }[]): RoomPiece[] {
  const byPiece = new Map(seats.map((seat) => [seat.id, seat]))
  return pieces.map((piece) => {
    const seat = byPiece.get(piece.id)
    return seat ? { ...piece, x: Math.round(seat.x), y: Math.round(seat.y), lift: Math.round(seat.lift), turn: seat.turn } : piece
  })
}

/** The pieces with these new places. */
export function withSpots(pieces: RoomPiece[], spots?: ReadonlyMap<string, Partial<RoomPiece>>): RoomPiece[] {
  return pieces.map((piece) => ({ ...piece, ...spots?.get(piece.id) }))
}

/** Every column put together again on its lowest cabinet. */
export function seatPieces(pieces: RoomPiece[], sizeOf: (piece: RoomPiece) => BoxSize): RoomPiece[] {
  if (!pieces.some((piece) => piece.on)) return pieces
  const rows = pieces.map((piece) => {
    const size = sizeOf(piece)
    return { ...piece, ...pieceSpan(piece.turn, size.w, size.d), h: size.h }
  })
  const seats = rows.flatMap((row) => {
    if (row.on && rows.some((other) => other.id === row.on)) return []
    const column = columnOf(row.id, rows)
    if (column.length < 2) return []
    // Turned by hand on its own (an older save): the sizes follow the lowest one's turn.
    return seatColumn(row, column.map((item) => (item.turn % 2 === row.turn % 2 ? item : { ...item, w: item.d, d: item.w })))
  })
  return withSeats(pieces, seats)
}

/** Next quarter turn, kept on the same spot on the floor. */
export function turnedPlacement(row: Placed): Partial<RoomPiece> {
  const nextTurn = ((row.piece.turn + 1) % 4) as Turn
  const nativeW = row.piece.turn % 2 === 1 ? row.d : row.w
  const nativeD = row.piece.turn % 2 === 1 ? row.w : row.d
  const after = pieceSpan(nextTurn, nativeW, nativeD)
  return {
    turn: nextTurn,
    x: row.piece.x + row.w / 2 - after.w / 2,
    y: row.piece.y + row.d / 2 - after.d / 2,
  }
}

/** Why this one is not moved by hand. Empty: it is. */
export function whyHeld(typeId: string): string {
  if (isWorktopType(typeId)) return 'Плотът следва шкафовете под него. Мести шкафовете.'
  if (isKickType(typeId)) return 'Цокълът следва шкафовете над него. Мести шкафовете.'
  if (isFillerType(typeId)) return 'Парчето следва шкафа до него. Мести шкафа.'
  return ''
}
/** Only in the room: laid by the cabinets beside it, and it leaves the project with them. */
export const isLaid = (typeId: string) => followsCabinets(typeId) || isFillerType(typeId)

export const FACING = ['към предната стена', 'към лявата стена', 'към задната стена', 'към дясната стена'] as const

/** The back goes to the nearest wall, so the doors face into the room. */
export function facingFor(sketch: Box, room: { width: number; depth: number }): Turn {
  const gaps: [number, Turn][] = [
    [room.depth - (sketch.y + sketch.d), 0],
    [room.width - (sketch.x + sketch.w), 1],
    [sketch.y, 2],
    [sketch.x, 3],
  ]
  gaps.sort((a, b) => a[0] - b[0])
  return gaps[0]![1]
}
