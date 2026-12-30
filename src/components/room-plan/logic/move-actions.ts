import { clampCabinet, isOutside, overFloorOf, type Placed, sizeOfCabinet, turnedPlacement, whyHeld, withSeats } from '@/components/room-plan/logic/pieces'
import type { RoomBase } from '@/components/room-plan/logic/room-base'
import { followsCabinets } from '@/lib/cabinets/kick'
import { clampPiece, pieceSpan, type RoomPiece } from '@/lib/room'
import { columnBox, columnOf, dragSpot, isFree, seatColumn, settleSpot } from '@/lib/room-place'
import type { StandingCabinet } from '@/lib/worktops'

const TAKEN = 'Там вече има мебел.'

/** Moving, lifting and turning. */
export function moveActions({ room, cabinets, byId, placed, standing, solidOthers, onChange, setNote }: RoomBase) {
  /** The cabinets of a column go together, whichever of them is moved, lifted or turned. */
  const patchColumn = (column: StandingCabinet[], row: Placed, patch: Partial<RoomPiece>) => {
    const box = columnBox(column)
    const by = (key: 'x' | 'y' | 'lift') => box[key] + (patch[key] ?? row.piece[key]) - row.piece[key]
    const next =
      patch.turn != null && patch.turn !== box.turn
        ? { ...box, ...turnedPlacement({ ...row, piece: { ...row.piece, x: box.x, y: box.y }, w: box.w, d: box.d }) }
        : { ...box, x: by('x'), y: by('y'), lift: by('lift') }
    const native = pieceSpan(box.turn, box.w, box.d)
    const seated = clampPiece(room, { id: box.id, cabinetId: '', x: next.x, y: next.y, lift: next.lift, turn: next.turn }, { ...native, h: box.h }, undefined, box)
    const span = pieceSpan(seated.turn, native.w, native.d)
    const whole = { ...box, ...span, x: seated.x, y: seated.y, lift: seated.lift, turn: seated.turn }
    if (!isFree(whole, whole, solidOthers(row.piece.id))) {
      setNote(TAKEN)
      return
    }
    setNote('')
    const flip = (seated.turn - box.turn) % 2 !== 0
    const seats = seatColumn(whole, column.map((piece) => (flip ? { ...piece, w: piece.d, d: piece.w } : piece)))
    onChange({ ...room, pieces: withSeats(room.pieces, seats) })
  }

  const patchPiece = (id: string, patch: Partial<RoomPiece>) => {
    const current = placed.find((row) => row.piece.id === id)
    if (!current) return
    const column = columnOf(id, standing)
    if (column.length > 1) {
      patchColumn(column, current, patch)
      return
    }
    const next = { ...current.piece, ...patch }
    const cabinet = byId.get(next.cabinetId)
    const size = sizeOfCabinet(cabinet, cabinets)
    if (!cabinet || !size) return
    const seated = clampCabinet(room, next, cabinet, cabinets, { x: current.piece.x, y: current.piece.y })
    const box = pieceSpan(seated.turn, size.w, size.d)
    // Two pieces clash only when they share floor area and height too: a wall cabinet can hang above a base one.
    const hit = placed.some(
      (row) =>
        row.piece.id !== id &&
        !followsCabinets(byId.get(row.piece.cabinetId)?.typeId ?? '') &&
        overFloorOf(row, { x: seated.x, y: seated.y, ...box }) &&
        seated.lift < row.piece.lift + row.h &&
        row.piece.lift < seated.lift + size.h,
    )
    if (hit) {
      setNote(TAKEN)
      return
    }
    const isPast = ({ x, y }: RoomPiece) => isOutside(room, { x, y, ...box })
    setNote(isPast(next) && !isPast(seated) ? 'Шкафът не влиза в нишата. Частта, която опира в стената, трябва да се събере в отвора.' : '')
    onChange({ ...room, pieces: room.pieces.map((piece) => (piece.id === id ? seated : piece)) })
  }

  /** A cabinet dragged by hand. On the plan each step starts where it stands, so it never goes through another. */
  const movePiece = (id: string, x: number, y: number, step = false) => {
    const row = standing.find((item) => item.id === id)
    if (!row) return
    const held = whyHeld(row.typeId)
    if (held) {
      setNote(held)
      return
    }
    const others = solidOthers(id)
    // The 3D has already kept it clear and beside its neighbour: there it stays.
    const box = columnBox(columnOf(id, standing))
    const want = { x: box.x + x - row.x, y: box.y + y - row.y }
    const spot = step ? dragSpot(room, box, want, box, others) : isFree(want, box, others) ? want : settleSpot(room, want, box, others)
    if (spot) patchPiece(id, { x: row.x + spot.x - box.x, y: row.y + spot.y - box.y })
    else setNote(TAKEN)
  }

  return { patchPiece, movePiece }
}
