import { shopStrip } from '@/lib/cabinets/strip-stock'
import { PLAIN_STRIP_END, splashBehind, splashThickness, type SplashCut, type StripEnd, type WorktopParams } from '@/lib/cabinets/worktop'
import type { RoomPiece, RoomPlan } from '@/lib/room'
import { DRAFT_OPENING_ID, isFixture, openingsIn, type RoomWall } from '@/lib/room-openings'
import { LOW_CABINET_MM } from '@/lib/room-place'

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

/** Seen from the front, the left end is the low one for turns 0 and 3. */
const leftIsLow = (turn: RoomPiece['turn']) => turn === 0 || turn === 3

/** How far one end of this worktop is from the wall beside it, and the worktop that fills that corner up to the wall. */
function endOf(room: Pick<RoomPlan, 'width' | 'depth'>, { piece, ...top }: Laid, others: Laid[], low: boolean): { gap: number; corner?: Laid } {
  const box = boxOf({ piece, ...top })
  const [along, len, cross, deep] = piece.turn % 2 === 0 ? (['x', 'w', 'y', 'd'] as const) : (['y', 'd', 'x', 'w'] as const)
  const total = piece.turn % 2 === 0 ? room.width : room.depth
  const edge = low ? box[along] : box[along] + box[len]
  const gap = low ? edge : total - edge
  if (gap < 5) return { gap: 0 }
  const corner = others.find((other) => {
    if (other.piece.turn % 2 === piece.turn % 2 || Math.abs(other.piece.lift - piece.lift) > 1) return false
    const that = boxOf(other)
    const touches = low ? Math.abs(that[along] + that[len] - edge) <= 2 : Math.abs(that[along] - edge) <= 2
    const back = piece.turn < 2 ? box[cross] + box[deep] : box[cross]
    return touches && that[cross] - 2 <= back && that[cross] + that[deep] + 2 >= back && Math.abs(that[len] - gap) <= 30
  })
  return { gap, corner }
}

/** What the splashback of the worktop in the corner takes from the wall behind this one. */
const splashIn = (room: Pick<RoomPlan, 'width' | 'depth'>, corner: Laid) => (corner.params.splash && backOnWall(room, corner) ? splashThickness(corner.params) : 0)

/**
 * How the water strip ends on both sides. In a corner the strip at the back goes on over the end of the
 * worktop that lies there, up to that one's own strip, unless that one has a strip along this end itself.
 * `blocked`: something higher than the worktop stands at this end.
 */
export function stripShape(room: Pick<RoomPlan, 'width' | 'depth'>, top: Laid, others: Laid[], blocked: (low: boolean) => boolean): Pick<WorktopParams, 'stripEnds'> {
  const { piece, params } = top
  const end = (side: 'left' | 'right'): StripEnd => {
    const low = (side === 'left') === leftIsLow(piece.turn)
    if (side === 'left' ? params.stripLeft : params.stripRight) {
      // The worktop that comes to its front along the same wall.
      const beside: RoomPiece['turn'] = piece.turn % 2 === 0 ? (low ? 3 : 1) : low ? 2 : 0
      const goesOn = others.some((other) => other.params.stripBack && other.piece.turn === beside && [true, false].some((at) => endOf(room, other, [top], at).corner))
      return { at: goesOn ? 'on' : 'wall', past: 0 }
    }
    if (!params.stripBack) return PLAIN_STRIP_END
    const { gap, corner } = endOf(room, top, others, low)
    if (corner) {
      const theirLow = piece.turn >= 2
      if (theirLow === leftIsLow(corner.piece.turn) ? corner.params.stripLeft : corner.params.stripRight) return { at: 'on', past: 0 }
      const own = corner.params.stripBack ? shopStrip(corner.params.stripId).deep : 0
      return { at: corner.params.stripBack ? 'turn' : 'wall', past: Math.round(gap - splashBehind(corner.params) - own) }
    }
    return { at: gap < 30 || blocked(low) ? 'wall' : 'open', past: 0 }
  }
  return { stripEnds: { left: end('left'), right: end('right') } }
}

/** A worktop this high is for working at: the splashback starts from there. */
const WORKING_HEIGHT_MM = [750, 1000] as const

const topEdge = ({ params, piece }: { params: Pick<WorktopParams, 'height'>; piece: Pick<RoomPiece, 'lift'> }) => piece.lift + params.height

/** The level the splashback starts at: the top of the usual worktops, those that are longest together. */
function splashLevel(tops: Laid[]): number {
  const long = new Map<number, number>()
  for (const top of tops) long.set(Math.round(topEdge(top)), (long.get(Math.round(topEdge(top))) ?? 0) + top.params.width)
  const levels = [...long]
  const working = levels.filter(([level]) => level >= WORKING_HEIGHT_MM[0] && level <= WORKING_HEIGHT_MM[1])
  return (working.length > 0 ? working : levels).sort((a, b) => b[1] - a[1] || b[0] - a[0])[0]?.[0] ?? 0
}

/** How far over this worktop the splashback starts: 0, or up to the level of the others when it is a low one. `tops`: all in the room. */
export function splashUpOf(top: Laid, tops: Laid[]): number {
  const up = Math.round(splashLevel(tops) - topEdge(top))
  return up >= LOW_CABINET_MM ? up : 0
}

type SplashShape = Pick<WorktopParams, 'splash' | 'splashHeight' | 'splashUp' | 'splashBy' | 'splashFinishId' | 'splashColor' | 'splashLeft' | 'splashRight' | 'splashCuts'>

/**
 * The splashbacks behind these worktops, in the same order. Those side by side get one board from the left
 * to the right, all of it at the level of the usual worktops. It is of the longest of them there; the others
 * only say whose it is and take its height and colour.
 */
export function splashShapes(room: RoomPlan, tops: Laid[]): SplashShape[] {
  const none = { splashUp: 0, splashBy: '', splashLeft: 0, splashRight: 0, splashCuts: [] }
  const look = ({ params }: Laid) => ({ splashHeight: params.splashHeight, splashFinishId: params.splashFinishId, splashColor: params.splashColor })
  const shapes = tops.map((top): SplashShape => ({ ...none, ...look(top), splash: top.params.splash && backOnWall(room, top) }))
  const spanOf = (top: Laid) => {
    const box = boxOf(top)
    const from = top.piece.turn % 2 === 0 ? box.x : box.y
    return { from, to: from + top.params.width }
  }
  const startOf = (top: Laid) => topEdge(top) + splashUpOf(top, tops)
  const rows: Laid[][] = []
  for (const top of tops.filter((_, index) => shapes[index]!.splash).sort((a, b) => spanOf(a).from - spanOf(b).from)) {
    const row = rows.find((list) => {
      const last = list[list.length - 1]!
      const gap = spanOf(top).from - spanOf(last).to
      return last.piece.turn === top.piece.turn && gap > -2 && gap <= 30 && Math.abs(startOf(last) - startOf(top)) <= 1
    })
    if (row) row.push(top)
    else rows.push([top])
  }
  for (const row of rows) {
    const holder = row.reduce((best, top) => {
      const [low, bestLow] = [splashUpOf(top, tops) > 0, splashUpOf(best, tops) > 0]
      return low === bestLow ? (top.params.width > best.params.width ? top : best) : low ? best : top
    })
    const { from, to } = { from: spanOf(row[0]!).from, to: spanOf(row[row.length - 1]!).to }
    const { turn } = holder.piece
    const start = startOf(holder)
    // As if one worktop lay there, at the level of the board.
    const whole: Laid = {
      params: { ...holder.params, width: to - from },
      piece: { ...holder.piece, ...(turn % 2 === 0 ? { x: from } : { y: from }), lift: start - holder.params.height },
    }
    const board = boardOf(room, whole, tops.filter((top) => !row.includes(top)), start)
    const [left, right] = leftIsLow(turn) ? [spanOf(holder).from - from, to - spanOf(holder).to] : [to - spanOf(holder).to, spanOf(holder).from - from]
    for (const top of row) {
      shapes[tops.indexOf(top)] = {
        splash: true,
        ...none,
        ...look(holder),
        splashUp: splashUpOf(top, tops),
        ...(top === holder
          ? { splashLeft: Math.round(board.left + left), splashRight: Math.round(board.right + right), splashCuts: board.cuts }
          : { splashBy: holder.params.over[0] ?? '' }),
      }
    }
  }
  return shapes
}

/** How far a splashback goes past its worktop into the corners (over the end of the worktop that lies there), and what is cut out of it for the windows and sockets behind it. */
function boardOf(room: RoomPlan, top: Laid, others: Laid[], base: number): { left: number; right: number; cuts: SplashCut[] } {
  const { piece, params } = top
  const box = boxOf(top)
  const past = (low: boolean) => {
    const { gap, corner } = endOf(room, top, others, low)
    return corner ? Math.round(gap - splashIn(room, corner)) : 0
  }
  const lowLeft = leftIsLow(piece.turn)
  const left = past(lowLeft)
  const right = past(!lowLeft)
  const long = params.width + left + right
  const start = (piece.turn % 2 === 0 ? box.x : box.y) - (lowLeft ? left : right)
  const cuts = openingsIn(room).flatMap((opening): SplashCut[] => {
    if (opening.wall !== WALL_BEHIND[piece.turn] || opening.id === DRAFT_OPENING_ID) return []
    if (!isFixture(opening.kind) && !['window', 'door', 'niche'].includes(opening.kind)) return []
    const bottom = Math.max(0, opening.sill - (opening.kind === 'window' ? SILL_BOARD_MM : 0) - base)
    const up = Math.min(params.splashHeight, opening.sill + opening.height - base)
    const from = Math.max(0, opening.along - start)
    const to = Math.min(long, opening.along + opening.span - start)
    if (up - bottom < 1 || to - from < 1) return []
    return [{ x: Math.round(lowLeft ? from : long - to), up: Math.round(bottom), w: Math.round(to - from), h: Math.round(up - bottom) }]
  })
  return { left, right, cuts }
}
