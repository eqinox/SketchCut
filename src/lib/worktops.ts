import { parseWorktopParams, WORKTOP_TYPE_ID, type WorktopParams } from '@/lib/cabinets/worktop'
import { followsCabinets } from '@/lib/cabinets/kick'
import { isFillerType, parseFillerParams } from '@/lib/cabinets/filler'
import { DISHWASHER_TYPE_ID } from '@/lib/cabinets/dishwasher'
import type { WorktopItem } from '@/lib/cabinets/worktop-items'
import { splashShapes, stripShape } from '@/lib/splash'
import { anchorAt, settleItems, spotOf } from '@/lib/worktop-place'
import { clampPiece, type RoomPiece, type RoomPlan } from '@/lib/room'
import { worktopRuns, type Standing } from '@/lib/room-place'

/** A cabinet of the project standing in the room. */
export type StandingCabinet = Standing & { cabinetId: string; typeId: string; params: Record<string, unknown> }

export type WorktopPlan = {
  /** With a `cabinetId`: an old worktop in its new place and size. Without: a new one. */
  lay: { cabinetId?: string; typeId?: string; params: WorktopParams | Record<string, unknown>; piece: Omit<RoomPiece, 'cabinetId'> }[]
  /** Worktops whose cabinets are gone. */
  remove: string[]
  /** Cabinets that move with it (a filler put between them and the wall). */
  spots?: Map<string, { x: number; y: number }>
}

/**
 * How the worktops should lie now. Each keeps to the row of cabinets it is on; `everywhere` also
 * lays one on the rows that have none. Null when nothing changes.
 */
export function planWorktops(room: RoomPlan, standing: StandingCabinet[], everywhere: boolean, newId: () => string): WorktopPlan | null {
  const tops = standing.filter((row) => row.typeId === WORKTOP_TYPE_ID).map((row) => ({ row, params: parseWorktopParams(row.params) }))
  if (tops.length === 0 && !everywhere) return null
  // The lower cabinet of a column carries the upper one: no worktop there, and the row beside it ends at it.
  const carries = (row: StandingCabinet) => standing.some((other) => other.on === row.id)
  // The worktop goes over the board between its cabinet and the wall too.
  const isBase = (row: StandingCabinet): boolean => {
    if (isFillerType(row.typeId)) return standing.some((host) => host.id === parseFillerParams(row.params).by && host.typeId === 'kitchen-base' && !carries(host))
    return (row.typeId === 'kitchen-base' || row.typeId === DISHWASHER_TYPE_ID) && !carries(row)
  }
  const bases = standing.filter(isBase)
  const others = standing.filter((row) => !isBase(row) && !followsCabinets(row.typeId))
  const share = (top: (typeof tops)[number], over: string[]) => top.params.over.filter((id) => over.includes(id)).length
  const bestFor = (over: string[], from: typeof tops) =>
    from.reduce<(typeof tops)[number] | null>((best, top) => (share(top, over) > (best ? share(best, over) : 0) ? top : best), null)
  const runs = worktopRuns(room, bases, others, (over) => (bestFor(over, tops) ?? tops[0])?.params.depth ?? parseWorktopParams({}).depth)
  const free = new Set(tops)
  /** The hobs and sinks for this run: those over its cabinets, and its own that lost theirs. */
  const itemsFor = (own: (typeof tops)[number] | null, seat: { x: number; y: number; turn: RoomPiece['turn']; length: number; over: string[] }): WorktopItem[] => {
    const under = bases.filter((base) => seat.over.includes(base.id))
    const known = new Set(runs.flatMap((run) => run.over))
    const list = tops.flatMap((top) =>
      top.params.items.flatMap((item): WorktopItem[] => {
        const base = under.find((row) => row.id === item.on)
        if (base) return [{ ...item, at: spotOf(seat, base, item.from) }]
        // Its cabinet is gone: it stays where it was, over the one that is there now.
        if (top !== own || known.has(item.on)) return []
        const along = seat.turn % 2 === 0 ? 'x' : 'y'
        const left = seat.turn === 0 || seat.turn === 3
        const start = left ? top.row[along] : top.row[along] + top.params.width
        const at = left ? start + item.at - seat[along] : seat[along] + seat.length - (start - item.at)
        return [{ ...item, at, ...anchorAt(seat, under, at) }]
      }),
    )
    return settleItems(list, seat.length)
  }
  const laid: { own: (typeof tops)[number] | null; params: WorktopParams; piece: WorktopPlan['lay'][number]['piece'] }[] = []
  for (const run of runs) {
    const like = bestFor(run.over, tops)
    if (!like && !everywhere) continue
    const own = bestFor(run.over, [...free])
    if (own) free.delete(own)
    // A new one is as thick and of the same colour as those already there.
    const params: WorktopParams = { ...(own ?? like ?? tops[0])?.params ?? parseWorktopParams({}), width: run.length, depth: run.depth, over: run.over }
    const seated = clampPiece(
      room,
      { id: own?.row.id ?? newId(), cabinetId: '', x: run.x, y: run.y, lift: run.lift, turn: run.turn },
      { w: run.length, d: run.depth, h: params.height },
    )
    const piece = { id: seated.id, x: seated.x, y: seated.y, lift: seated.lift, turn: seated.turn }
    params.items = itemsFor(own, { x: piece.x, y: piece.y, turn: piece.turn, length: run.length, over: run.over })
    laid.push({ own, params, piece })
  }
  /** Something higher than the worktop stands at this end of it: a tall cabinet, a fridge. */
  const blocked = ({ params, piece }: (typeof laid)[number]) => (low: boolean) => {
    const flat = piece.turn % 2 === 0
    const [from, back] = flat ? [piece.x, piece.y] : [piece.y, piece.x]
    const edge = low ? from : from + params.width
    // The side of a higher base cabinet too, beside a low one.
    return [...others, ...bases].some((row) => {
      const [a, len, c, deep] = flat ? [row.x, row.w, row.y, row.d] : [row.y, row.d, row.x, row.w]
      const near = low ? a + len > edge - 30 && a < edge - 1 : a < edge + 30 && a + len > edge + 1
      const top = piece.lift + params.height
      return near && row.lift < top + 10 && row.lift + row.h > top + 10 && Math.min(c + deep, back + params.depth) - Math.max(c, back) > 100
    })
  }
  // The splashbacks and the water strips last: in a corner each one needs to know where the other worktop lies.
  let changed = false
  const shapes = splashShapes(room, laid)
  const shaped = laid.map((top, index) => ({ ...top, params: { ...top.params, ...shapes[index]! } }))
  const lay = shaped.map((top): WorktopPlan['lay'][number] => {
    const { own, piece } = top
    const rest = shaped.filter((other) => other !== top)
    const params = { ...top.params, ...stripShape(room, top, rest, blocked(top)) }
    const same =
      own &&
      JSON.stringify(own.params) === JSON.stringify(params) &&
      own.row.x === piece.x &&
      own.row.y === piece.y &&
      own.row.lift === piece.lift &&
      own.row.turn === piece.turn
    if (!same) changed = true
    return { ...(own ? { cabinetId: own.row.cabinetId } : {}), params, piece }
  })
  const remove = [...free].map((top) => top.row.cabinetId)
  return changed || remove.length > 0 ? { lay, remove } : null
}
