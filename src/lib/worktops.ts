import { parseWorktopParams, WORKTOP_TYPE_ID, type WorktopParams } from '@/lib/cabinets/worktop'
import { clampPiece, type RoomPiece, type RoomPlan } from '@/lib/room'
import { worktopRuns, type Standing } from '@/lib/room-place'

/** A cabinet of the project standing in the room. */
export type StandingCabinet = Standing & { cabinetId: string; typeId: string; params: Record<string, unknown> }

export type WorktopPlan = {
  /** With a `cabinetId`: an old worktop in its new place and size. Without: a new one. */
  lay: { cabinetId?: string; params: WorktopParams; piece: Omit<RoomPiece, 'cabinetId'> }[]
  /** Worktops whose cabinets are gone. */
  remove: string[]
}

/**
 * How the worktops should lie now. Each keeps to the row of cabinets it is on; `everywhere` also
 * lays one on the rows that have none. Null when nothing changes.
 */
export function planWorktops(room: RoomPlan, standing: StandingCabinet[], everywhere: boolean, newId: () => string): WorktopPlan | null {
  const tops = standing.filter((row) => row.typeId === WORKTOP_TYPE_ID).map((row) => ({ row, params: parseWorktopParams(row.params) }))
  if (tops.length === 0 && !everywhere) return null
  const bases = standing.filter((row) => row.typeId === 'kitchen-base')
  const others = standing.filter((row) => row.typeId !== 'kitchen-base' && row.typeId !== WORKTOP_TYPE_ID)
  const share = (top: (typeof tops)[number], over: string[]) => top.params.over.filter((id) => over.includes(id)).length
  const bestFor = (over: string[], from: typeof tops) =>
    from.reduce<(typeof tops)[number] | null>((best, top) => (share(top, over) > (best ? share(best, over) : 0) ? top : best), null)
  const runs = worktopRuns(room, bases, others, (over) => (bestFor(over, tops) ?? tops[0])?.params.depth ?? parseWorktopParams({}).depth)
  const free = new Set(tops)
  const lay: WorktopPlan['lay'] = []
  let changed = false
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
    const same =
      own &&
      own.params.width === params.width &&
      own.params.depth === params.depth &&
      own.params.over.join() === params.over.join() &&
      own.row.x === piece.x &&
      own.row.y === piece.y &&
      own.row.lift === piece.lift &&
      own.row.turn === piece.turn
    if (!same) changed = true
    lay.push({ ...(own ? { cabinetId: own.row.cabinetId } : {}), params, piece })
  }
  const remove = [...free].map((top) => top.row.cabinetId)
  return changed || remove.length > 0 ? { lay, remove } : null
}
