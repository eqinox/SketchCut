import { splashThickness, type SplashCut, type WorktopParams } from '@/lib/cabinets/worktop'
import type { RoomPiece, RoomPlan } from '@/lib/room'
import { isFixture, openingsIn, type RoomWall } from '@/lib/room-openings'

/** A worktop laid in the room. */
type Laid = { params: WorktopParams; piece: Pick<RoomPiece, 'x' | 'y' | 'lift' | 'turn'> }

const WALL_BEHIND: Record<RoomPiece['turn'], RoomWall> = { 0: 'back', 1: 'right', 2: 'front', 3: 'left' }
/** The window's sill board is under the opening. */
const SILL_BOARD_MM = 24

const boxOf = ({ params, piece }: Laid) => ({
  x: piece.x,
  y: piece.y,
  w: piece.turn % 2 === 0 ? params.width : params.depth,
  d: piece.turn % 2 === 0 ? params.depth : params.width,
})

/** The splashback goes on a wall: a worktop in the middle of the room has nothing to hold it. */
export function backOnWall(room: Pick<RoomPlan, 'width' | 'depth'>, top: Laid): boolean {
  const box = boxOf(top)
  const gap = [room.depth - box.y - box.d, room.width - box.x - box.w, box.y, box.x][top.piece.turn]!
  return gap <= 30
}

/**
 * The splashback behind this worktop: how far it goes past its ends (into a corner, over the end of
 * the worktop that lies there) and what is cut out of it for the windows and sockets behind it.
 */
export function splashShape(room: RoomPlan, top: Laid, others: Laid[]): Pick<WorktopParams, 'splash' | 'splashLeft' | 'splashRight' | 'splashCuts'> {
  if (!top.params.splash || !backOnWall(room, top)) return { splash: false, splashLeft: 0, splashRight: 0, splashCuts: [] }
  const { piece, params } = top
  const box = boxOf(top)
  const [along, len, cross, deep] = piece.turn % 2 === 0 ? (['x', 'w', 'y', 'd'] as const) : (['y', 'd', 'x', 'w'] as const)
  const total = piece.turn % 2 === 0 ? room.width : room.depth
  const past = (low: boolean) => {
    const edge = low ? box[along] : box[along] + box[len]
    const gap = low ? edge : total - edge
    if (gap < 5) return 0
    const corner = others.find((other) => {
      if (other.piece.turn % 2 === piece.turn % 2 || Math.abs(other.piece.lift - piece.lift) > 1) return false
      const that = boxOf(other)
      const touches = low ? Math.abs(that[along] + that[len] - edge) <= 2 : Math.abs(that[along] - edge) <= 2
      const back = piece.turn < 2 ? box[cross] + box[deep] : box[cross]
      return touches && that[cross] - 2 <= back && that[cross] + that[deep] + 2 >= back && Math.abs(that[len] - gap) <= 30
    })
    if (!corner) return 0
    return Math.round(gap - (corner.params.splash && backOnWall(room, corner) ? splashThickness(corner.params) : 0))
  }
  // Seen from the front, the left end is the low one for turns 0 and 3.
  const leftIsLow = piece.turn === 0 || piece.turn === 3
  const splashLeft = past(leftIsLow)
  const splashRight = past(!leftIsLow)
  const long = params.width + splashLeft + splashRight
  const base = piece.lift + params.height
  const start = box[along] - (leftIsLow ? splashLeft : splashRight)
  const splashCuts = openingsIn(room).flatMap((opening): SplashCut[] => {
    if (opening.wall !== WALL_BEHIND[piece.turn] || opening.id === '__draft__') return []
    if (!isFixture(opening.kind) && !['window', 'door', 'niche'].includes(opening.kind)) return []
    const bottom = Math.max(0, opening.sill - (opening.kind === 'window' ? SILL_BOARD_MM : 0) - base)
    const up = Math.min(params.splashHeight, opening.sill + opening.height - base)
    const from = Math.max(0, opening.along - start)
    const to = Math.min(long, opening.along + opening.span - start)
    if (up - bottom < 1 || to - from < 1) return []
    return [{ x: Math.round(leftIsLow ? from : long - to), up: Math.round(bottom), w: Math.round(to - from), h: Math.round(up - bottom) }]
  })
  return { splash: true, splashLeft, splashRight, splashCuts }
}
