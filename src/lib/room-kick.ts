import { isDishwasherType, parseDishwasherParams, DISHWASHER_FRONT_FROM_FLOOR_MM } from '@/lib/cabinets/dishwasher'
import { isFillerType, parseFillerParams } from '@/lib/cabinets/filler'
import { isKickType, KICK_INSET_MM, KICK_TYPE_ID, followsCabinets, parseKickParams, type KickParams } from '@/lib/cabinets/kick'
import { DEFAULT_KICK_ID, KICK_THICK_MM, shopKick } from '@/lib/cabinets/kick-stock'
import type { RoomPlan } from '@/lib/room'
import type { StandingCabinet, WorktopPlan } from '@/lib/worktops'

/** One cabinet's share of the plinth, along the wall. */
type Part = { row: StandingCabinet; from: number; to: number; high: number; front: number; back: number }
type Run = { turn: StandingCabinet['turn']; parts: Part[]; from: number; to: number }

const JOIN_MM = 5

const legsOf = (row: StandingCabinet) => (typeof row.params.legHeight === 'number' ? row.params.legHeight : 100)

/** What the cabinet has to hide under it. Null: nothing (it stands on the floor, or is a machine of its own). */
function partOf(row: StandingCabinet, standing: StandingCabinet[]): Part | null {
  const flat = row.turn % 2 === 0
  let from = flat ? row.x : row.y
  let to = from + (flat ? row.w : row.d)
  const [low, high] = flat ? [row.y, row.y + row.d] : [row.x, row.x + row.w]
  const [front, back] = row.turn < 2 ? [low, high] : [high, low]
  const part = (tall: number): Part | null => (tall > 0 && to - from > 1 ? { row, from, to, high: tall, front, back } : null)
  if (row.typeId === 'kitchen-base') return row.lift < 1 ? part(legsOf(row)) : null
  if (isFillerType(row.typeId)) {
    const host = standing.find((other) => other.id === parseFillerParams(row.params).by)
    return host?.typeId === 'kitchen-base' && host.lift < 1 ? part(legsOf(host)) : null
  }
  if (isDishwasherType(row.typeId)) {
    const p = parseDishwasherParams(row.params)
    if (!p.builtIn || row.lift >= 1) return null
    // Its legs are boards down to the floor: the plinth ends at them.
    const leftIsLow = row.turn === 0 || row.turn === 3
    if (leftIsLow ? p.legLeft : p.legRight) from += p.thickness
    if (leftIsLow ? p.legRight : p.legLeft) to -= p.thickness
    return part(DISHWASHER_FRONT_FROM_FLOOR_MM)
  }
  return null
}

function kickRuns(standing: StandingCabinet[]): Run[] {
  const runs: Run[] = []
  const parts = standing.flatMap((row) => partOf(row, standing) ?? []).sort((a, b) => a.from - b.from)
  for (const part of parts) {
    const run = runs.find((item) => {
      const last = item.parts[item.parts.length - 1]!
      return item.turn === part.row.turn && Math.abs(part.from - item.to) <= JOIN_MM && Math.abs(last.high - part.high) < 1 && Math.abs(last.front - part.front) <= 10
    })
    if (run) {
      run.parts.push(part)
      run.to = part.to
    } else runs.push({ turn: part.row.turn, parts: [part], from: part.from, to: part.to })
  }
  return runs.filter((run) => run.parts.some((part) => !isFillerType(part.row.typeId)))
}

/** Pieces no longer than the one in the shop, as few as they can be, joined where two cabinets meet when that is possible. */
function boardsOf(run: Run, leftIsLow: boolean, long: number): number[] {
  const stops = run.parts.slice(1).map((part) => part.from)
  const out: number[] = []
  let at = run.from
  for (let left = Math.max(1, Math.ceil((run.to - at - 0.5) / long)); left > 0; left--) {
    const reach = stops.filter((mm) => mm > at + 1 && mm - at <= long && run.to - mm <= (left - 1) * long)
    const next = left === 1 ? run.to : reach.length > 0 ? Math.max(...reach) : at + long
    out.push(Math.round(next - at))
    at = next
  }
  return leftIsLow ? out : out.reverse()
}

/**
 * How the plinths should lie now: each keeps to its row of cabinets. `everywhere` also puts one on the
 * rows that have none. Null when nothing changes.
 */
export function planKicks(room: RoomPlan, standing: StandingCabinet[], everywhere: boolean, newId: () => string): WorktopPlan | null {
  const kicks = standing.filter((row) => isKickType(row.typeId)).map((row) => ({ row, params: parseKickParams(row.params) }))
  if (kicks.length === 0 && !everywhere) return null
  const T = KICK_THICK_MM
  const runs = kickRuns(standing)
  const solid = standing.filter((row) => !followsCabinets(row.typeId))
  const shared = (kick: (typeof kicks)[number], run: Run) => run.parts.filter((part) => kick.params.over.includes(part.row.id)).length
  const bestFor = (run: Run, from: typeof kicks) =>
    from.reduce<(typeof kicks)[number] | null>((best, kick) => (shared(kick, run) > (best ? shared(best, run) : 0) ? kick : best), null)

  // In a corner one row ends at the front of the other: their plinths meet there.
  const met = new Map<Run, { low: boolean; high: boolean; turns: number }>(runs.map((run) => [run, { low: false, high: false, turns: 0 }]))
  const own = runs.map((run) => ({ run, from: run.from, to: run.to }))
  for (const { run, from, to } of own) {
    for (const { run: other, from: a, to: b } of own) {
      if (other.turn % 2 === run.turn % 2) continue
      const face = other.parts[0]!.front
      const out = other.turn < 2 ? -1 : 1
      const line = run.parts[0]!.front
      // This row stands in front of the other one, with its end at that one's doors.
      if (run.turn < 2 ? run.parts[0]!.back < a - 60 || line > b + 1 : run.parts[0]!.back > b + 60 || line < a - 1) continue
      const end = out < 0 ? to : from
      if (Math.abs(end - face) > 60) continue
      const inner = face - out * KICK_INSET_MM
      if (out < 0) run.to = inner
      else run.from = inner
      met.get(run)![out < 0 ? 'high' : 'low'] = true
      met.get(run)!.turns++
      // The other row's plinth starts behind this one: nothing is seen of it further in.
      const hidden = run.turn < 2 ? line + KICK_INSET_MM + T : line - KICK_INSET_MM - T
      if (run.turn < 2 && hidden > other.from + 1 && hidden < other.to) {
        other.to = hidden
        met.get(other)!.high = true
      } else if (run.turn >= 2 && hidden < other.to - 1 && hidden > other.from) {
        other.from = hidden
        met.get(other)!.low = true
      }
    }
  }

  const free = new Set(kicks)
  const lay: WorktopPlan['lay'] = []
  let changed = false
  for (const run of runs) {
    const like = bestFor(run, kicks)
    if (!like && !everywhere) continue
    const mine = bestFor(run, [...free])
    if (mine) free.delete(mine)
    const flat = run.turn % 2 === 0
    const leftIsLow = run.turn === 0 || run.turn === 3
    const { front, back, high } = run.parts[0]!
    const total = flat ? room.width : room.depth
    /** Nothing stands at this end, so the legs are seen from the side. */
    const open = (low: boolean) => {
      if (met.get(run)![low ? 'low' : 'high']) return false
      const edge = low ? run.from : run.to
      if ((low ? edge : total - edge) < 30) return false
      return !solid.some((row) => {
        if (run.parts.some((part) => part.row === row) && !isDishwasherType(row.typeId)) return false
        const [a, b] = flat ? [row.x, row.x + row.w] : [row.y, row.y + row.d]
        const [c, d] = flat ? [row.y, row.y + row.d] : [row.x, row.x + row.w]
        const near = low ? b > edge - 30 && a < edge - 1 : a < edge + 30 && b > edge + 1
        return near && row.lift < high && Math.min(d, Math.max(front, back)) - Math.max(c, Math.min(front, back)) > 100
      })
    }
    const from = (mine ?? like)?.params
    const openLeft = open(leftIsLow)
    const openRight = open(!leftIsLow)
    const width = Math.round(run.to - run.from)
    const depth = Math.round(Math.abs(back - front) - KICK_INSET_MM)
    // A new row gets the plinth of the others.
    const kickId = (from ?? kicks[0]?.params)?.kickId ?? DEFAULT_KICK_ID
    const params: KickParams = {
      kickId,
      width,
      height: Math.round(high),
      depth,
      thickness: T,
      boards: boardsOf(run, leftIsLow, shopKick(kickId).long),
      openLeft,
      openRight,
      noLeft: from?.noLeft ?? false,
      noRight: from?.noRight ?? false,
      left: openLeft && !from?.noLeft,
      right: openRight && !from?.noRight,
      turns: met.get(run)!.turns,
      over: run.parts.map((part) => part.row.id),
    }
    const near = Math.round(run.turn < 2 ? front + KICK_INSET_MM : back)
    const start = Math.round(run.from)
    const piece = { id: mine?.row.id ?? newId(), x: flat ? start : near, y: flat ? near : start, lift: 0, turn: run.turn }
    const same =
      mine &&
      JSON.stringify(mine.params) === JSON.stringify(parseKickParams(params)) &&
      mine.row.x === piece.x &&
      mine.row.y === piece.y &&
      mine.row.lift === 0 &&
      mine.row.turn === piece.turn
    if (same) continue
    changed = true
    lay.push({ ...(mine ? { cabinetId: mine.row.cabinetId } : {}), typeId: KICK_TYPE_ID, params: { ...params }, piece })
  }
  const remove = [...free].map((kick) => kick.row.cabinetId)
  return changed || remove.length > 0 ? { lay, remove } : null
}
