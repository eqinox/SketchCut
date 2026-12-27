import { DEFAULT_FILLER_PARAMS, FILLER_LIMITS_MM, FILLER_TYPE_ID, isFillerType, parseFillerParams, type FillerParams, type FillerSide } from '@/lib/cabinets/filler'
import { followsCabinets } from '@/lib/cabinets/kick'
import type { RoomPlan } from '@/lib/room'
import { columnBox, columnOf, isFree, type Standing } from '@/lib/room-place'
import type { StandingCabinet, WorktopPlan } from '@/lib/worktops'

const backOf = (p: Standing) => (p.turn === 0 ? p.y + p.d : p.turn === 1 ? p.x + p.w : p.turn === 2 ? p.y : p.x)
/** Its worktops follow by themselves and are never in the way. */
const solidOf = (standing: StandingCabinet[]) => standing.filter((row) => !followsCabinets(row.typeId))

function axes(turn: Standing['turn'], side: FillerSide) {
  const flat = turn % 2 === 0
  return {
    along: flat ? ('x' as const) : ('y' as const),
    len: flat ? ('w' as const) : ('d' as const),
    cross: flat ? ('y' as const) : ('x' as const),
    deep: flat ? ('d' as const) : ('w' as const),
    // Seen from the front, the left end is the low one for turns 0 and 3.
    low: (side === 'left') === (turn === 0 || turn === 3),
  }
}

/** From this side of the box to the wall or to the first thing standing beside it. */
function gapBeside(room: RoomPlan, box: Standing, side: FillerSide, others: Standing[]): number {
  const { along, len, cross, deep, low } = axes(box.turn, side)
  const total = along === 'x' ? room.width : room.depth
  let gap = low ? box[along] : total - box[along] - box[len]
  for (const other of others) {
    const shared = Math.min(box[cross] + box[deep], other[cross] + other[deep]) - Math.max(box[cross], other[cross])
    const high = Math.min(box.lift + box.h, other.lift + other.h) - Math.max(box.lift, other.lift)
    if (shared < 50 || high < 50) continue
    const mm = low ? box[along] - other[along] - other[len] : other[along] - box[along] - box[len]
    if (mm > -2) gap = Math.min(gap, mm)
  }
  return Math.max(0, gap)
}

/** The board for this side of a column, and where it stands. It starts over the legs, like the doors. */
function fitted(column: StandingCabinet[], side: FillerSide, width: number) {
  const root = column[0]!
  const box = columnBox(column)
  const feet = root.typeId === 'kitchen-base' ? (typeof root.params.legHeight === 'number' ? root.params.legHeight : 100) : 0
  const { along, len, low } = axes(box.turn, side)
  const finish = root.params.frontFinishId || root.params.carcassFinishId
  const params: FillerParams & Record<string, unknown> = {
    ...DEFAULT_FILLER_PARAMS,
    width,
    height: box.h - feet,
    depth: box.turn % 2 === 0 ? box.d : box.w,
    by: root.id,
    side,
    carcassFinishId: typeof finish === 'string' ? finish : '',
  }
  const spot = { x: box.x, y: box.y, [along]: low ? box[along] - width : box[along] + box[len] }
  return { params, seat: { x: Math.round(spot.x), y: Math.round(spot.y), lift: Math.round(box.lift + feet), turn: box.turn } }
}

/** The fillers of this cabinet, or of the column it is in. */
export function fillersOf(standing: StandingCabinet[], pieceId: string): Partial<Record<FillerSide, StandingCabinet>> {
  const root = columnOf(pieceId, standing)[0]
  const out: Partial<Record<FillerSide, StandingCabinet>> = {}
  for (const row of standing) {
    if (!root || !isFillerType(row.typeId)) continue
    const p = parseFillerParams(row.params)
    if (p.by === root.id) out[p.side] = row
  }
  return out
}

/**
 * The fillers keep to their cabinets: moved, made higher or of another colour. One whose cabinet is
 * gone goes too, and where less room is left it gets narrower. Null when all are as they should be.
 */
export function planFillers(room: RoomPlan, standing: StandingCabinet[]): WorktopPlan | null {
  const lay: WorktopPlan['lay'] = []
  const remove: string[] = []
  const solid = solidOf(standing)
  for (const row of standing) {
    if (!isFillerType(row.typeId)) continue
    const p = parseFillerParams(row.params)
    const column = columnOf(p.by, standing)
    if (column.length === 0) {
      remove.push(row.cabinetId)
      continue
    }
    const others = solid.filter((other) => other !== row && !column.includes(other))
    const left = Math.floor(gapBeside(room, columnBox(column), p.side, others))
    const width = Math.min(p.width, left)
    if (width < FILLER_LIMITS_MM.min) {
      remove.push(row.cabinetId)
      continue
    }
    const next = fitted(column, p.side, width)
    const same =
      p.width === next.params.width &&
      p.height === next.params.height &&
      p.depth === next.params.depth &&
      (row.params.carcassFinishId ?? '') === (next.params.carcassFinishId ?? '') &&
      row.x === next.seat.x &&
      row.y === next.seat.y &&
      row.lift === next.seat.lift &&
      row.turn === next.seat.turn
    if (!same) lay.push({ cabinetId: row.cabinetId, typeId: FILLER_TYPE_ID, params: { ...row.params, ...next.params }, piece: { id: row.id, ...next.seat } })
  }
  return lay.length + remove.length > 0 ? { lay, remove } : null
}

/**
 * Puts a filler this wide on one side of a cabinet, or takes it away (`width` 0). What stands along
 * the same wall on the other side moves with the cabinet; when there is no room for that at the far
 * end, the gaps between the cabinets are used up first. A text: why it cannot be done.
 */
export function changeFiller(room: RoomPlan, standing: StandingCabinet[], pieceId: string, side: FillerSide, width: number, newId: () => string): WorktopPlan | string {
  const column = columnOf(pieceId, standing)
  if (column.length === 0) return 'Шкафът не е в стаята.'
  const own = fillersOf(standing, pieceId)[side]
  const solid = solidOf(standing).filter((row) => row !== own)
  const box = columnBox(column)
  const { along, len, low } = axes(box.turn, side)
  const had = own ? parseFillerParams(own.params).width : 0
  const free = gapBeside(room, box, side, solid.filter((row) => !column.includes(row)))
  // The empty place is taken first. A narrower one at the wall: the cabinet closes up to it.
  const by = width > had ? Math.max(0, width - free) : free - had < 2 ? width - had : 0
  const shift = low ? by : -by
  const total = along === 'x' ? room.width : room.depth
  const moved = new Map<string, number>()
  if (by !== 0) {
    const inRow = solid.filter(
      (row) => row.turn === box.turn && Math.abs(backOf(row) - backOf(box)) <= 60 && (low ? row[along] >= box[along] - 1 : row[along] + row[len] <= box[along] + box[len] + 1),
    )
    const at = (row: StandingCabinet) => ({ x: row.x, y: row.y, [along]: row[along] + (moved.get(row.id) ?? 0) })
    const fits = () =>
      solid.every((row) => {
        if (!moved.has(row.id)) return true
        const from = at(row)[along]
        const rest = solid.filter((other) => other !== row).map((other) => ({ ...other, ...at(other) }))
        return from >= -0.5 && from + row[len] <= total + 0.5 && isFree(at(row), row, rest)
      })
    for (const row of [...column, ...inRow]) moved.set(row.id, shift)
    if (!fits() && by > 0) {
      moved.clear()
      for (const row of column) moved.set(row.id, shift)
      for (let step = 0; step < 200 && !fits(); step++) {
        const hit = solid.flatMap((row) => (moved.has(row.id) ? inRow.filter((other) => other !== row && !column.includes(other) && !isFree(at(row), row, [{ ...other, ...at(other) }])).map((other) => ({ row, other })) : []))[0]
        if (!hit) break
        const edge = at(hit.row)[along]
        const need = low ? edge + hit.row[len] - hit.other[along] : edge - hit.other[along] - hit.other[len]
        if (Math.abs(need) <= Math.abs(moved.get(hit.other.id) ?? 0)) break
        moved.set(hit.other.id, need)
      }
      // The other cabinets of a column go with the one that was pushed.
      for (const [id, mm] of [...moved]) for (const mate of columnOf(id, solid)) if (Math.abs(moved.get(mate.id) ?? 0) < Math.abs(mm)) moved.set(mate.id, mm)
    }
    if (!fits()) {
      if (by > 0) return 'Няма място: шкафовете по тази стена не могат да се отместят толкова. Намали някой шкаф или избери по-тясно парче.'
      // Nothing to close up to: only the board changes.
      moved.clear()
    }
  }
  const spots = new Map(solid.filter((row) => moved.has(row.id)).map((row) => [row.id, { x: Math.round(row.x + (along === 'x' ? moved.get(row.id)! : 0)), y: Math.round(row.y + (along === 'y' ? moved.get(row.id)! : 0)) }]))
  if (width === 0) return { lay: [], remove: own ? [own.cabinetId] : [], spots }
  const next = fitted(column.map((row) => ({ ...row, ...spots.get(row.id) })), side, width)
  return {
    lay: [{ ...(own ? { cabinetId: own.cabinetId } : {}), typeId: FILLER_TYPE_ID, params: { ...own?.params, ...next.params }, piece: { id: own?.id ?? newId(), ...next.seat } }],
    remove: [],
    spots,
  }
}
