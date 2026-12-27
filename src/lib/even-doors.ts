import { KITCHEN_WALL_TYPE_ID, parseKitchenWallParams } from '@/lib/cabinets/kitchen-wall'
import { isDishwasherType } from '@/lib/cabinets/dishwasher'
import { followsCabinets } from '@/lib/cabinets/kick'
import type { RoomPiece, RoomPlan } from '@/lib/room'
import { openingsIn, type RoomWall } from '@/lib/room-openings'
import { columnOf } from '@/lib/room-place'
import type { StandingCabinet } from '@/lib/worktops'

/** Wall cabinets this close side by side are one row; the gap goes away. A wider one is left (a hood, a window). */
const SAME_ROW_GAP_MM = 50
/** Between base cabinets a place for a machine can be left. */
const BASE_GAP_MM = 650
const WALL_BEHIND: Record<RoomPiece['turn'], RoomWall> = { 0: 'back', 1: 'right', 2: 'front', 3: 'left' }

export type EvenPart = {
  pieceId: string
  cabinetId: string
  width: number
  /** How many doors stand side by side. 0: the cabinet keeps its width. */
  doors: number
  /** Why it keeps its width. */
  why?: string
}

export type EvenSpan = { from: number; to: number }

export type EvenRow = {
  id: string
  axis: 'x' | 'y'
  parts: EvenPart[]
  now: EvenSpan
  /** As far as it can go on both sides: a wall, another cabinet, a window. */
  free: EvenSpan
  /** Where the base cabinets under it begin and end, when that is another width. */
  base: EvenSpan | null
}

/** The doors are cut to `width / count` less the same gaps, so equal shares make equal doors. */
function partOf(row: StandingCabinet, standing: StandingCabinet[], inRow: Set<string>): EvenPart {
  const p = parseKitchenWallParams(row.params)
  const why =
    p.doorCount === 0 || p.doorSpan === 'zones' || p.doorStyle === 'sliding' || p.innerDoors
      ? 'без обикновени врати'
      : p.hasHood
        ? 'с абсорбатор'
        : columnOf(row.id, standing).length > 1
          ? 'в колона'
          : standing.some((other) => other.cabinetId === row.cabinetId && !inRow.has(other.id))
            ? 'стои и другаде'
            : undefined
  return { pieceId: row.id, cabinetId: row.cabinetId, width: row.turn % 2 === 0 ? row.w : row.d, doors: why ? 0 : p.doorCount, ...(why ? { why } : {}) }
}

/** The rows of wall cabinets in the room, each with the lengths it could have. */
export function evenRows(room: RoomPlan, standing: StandingCabinet[]): EvenRow[] {
  const solid = standing.filter((row) => !followsCabinets(row.typeId))
  const rows: StandingCabinet[][] = []
  for (const turn of [0, 1, 2, 3] as const) {
    const [along, len] = turn % 2 === 0 ? (['x', 'w'] as const) : (['y', 'd'] as const)
    const open: StandingCabinet[][] = []
    for (const piece of solid.filter((row) => row.typeId === KITCHEN_WALL_TYPE_ID && row.turn === turn).sort((a, b) => a[along] - b[along])) {
      const row = open.find((list) => {
        const last = list[list.length - 1]!
        const gap = piece[along] - last[along] - last[len]
        return gap > -2 && gap <= SAME_ROW_GAP_MM && Math.abs(backOf(last) - backOf(piece)) <= 30
      })
      if (row) row.push(piece)
      else open.push([piece])
    }
    rows.push(...open)
  }
  return rows.flatMap((row): EvenRow[] => {
    const inRow = new Set(row.map((piece) => piece.id))
    const parts = row.map((piece) => partOf(piece, solid, inRow))
    if (parts.every((part) => part.doors === 0)) return []
    const { turn } = row[0]!
    const [along, len, cross, deep] = turn % 2 === 0 ? (['x', 'w', 'y', 'd'] as const) : (['y', 'd', 'x', 'w'] as const)
    const last = row[row.length - 1]!
    const now = { from: row[0]![along], to: last[along] + last[len] }
    const low = Math.min(...row.map((piece) => piece.lift))
    const high = Math.max(...row.map((piece) => piece.lift + piece.h))
    const near = Math.min(...row.map((piece) => piece[cross]))
    const far = Math.max(...row.map((piece) => piece[cross] + piece[deep]))
    const inHeight = (from: number, h: number) => from < high - 1 && from + h > low + 1
    const stops: EvenSpan[] = [
      ...solid
        .filter((piece) => !inRow.has(piece.id) && inHeight(piece.lift, piece.h) && piece[cross] < far - 1 && piece[cross] + piece[deep] > near + 1)
        .map((piece) => ({ from: piece[along], to: piece[along] + piece[len] })),
      ...openingsIn(room)
        .filter((opening) => opening.wall === WALL_BEHIND[turn] && ['window', 'door', 'bump'].includes(opening.kind) && inHeight(opening.sill, opening.height))
        .map((opening) => ({ from: opening.along, to: opening.along + opening.span })),
    ]
    const free = {
      from: Math.min(now.from, Math.max(0, ...stops.filter((stop) => stop.to <= now.from + 2).map((stop) => stop.to))),
      to: Math.max(now.to, Math.min(turn % 2 === 0 ? room.width : room.depth, ...stops.filter((stop) => stop.from >= now.to - 2).map((stop) => stop.from))),
    }
    return [{ id: parts[0]!.pieceId, axis: along, parts, now, free, base: baseUnder(row, rows, solid, now, free) }]
  })
}

const backOf = (p: StandingCabinet) => (p.turn === 0 ? p.y + p.d : p.turn === 1 ? p.x + p.w : p.turn === 2 ? p.y : p.x)

/** The base cabinets under this row. Null when they are as long, or when another row hangs over them too. */
function baseUnder(row: StandingCabinet[], rows: StandingCabinet[][], solid: StandingCabinet[], now: EvenSpan, free: EvenSpan): EvenSpan | null {
  const first = row[0]!
  const [along, len] = first.turn % 2 === 0 ? (['x', 'w'] as const) : (['y', 'd'] as const)
  const carries = (piece: StandingCabinet) => solid.some((other) => other.on === piece.id)
  const runs: EvenSpan[] = []
  for (const piece of solid
    .filter((item) => (item.typeId === 'kitchen-base' || isDishwasherType(item.typeId)) && !carries(item) && item.turn === first.turn && Math.abs(backOf(item) - backOf(first)) <= 60)
    .sort((a, b) => a[along] - b[along])) {
    const run = runs[runs.length - 1]
    const to = piece[along] + piece[len]
    if (run && piece[along] - run.to <= BASE_GAP_MM) run.to = Math.max(run.to, to)
    else runs.push({ from: piece[along], to })
  }
  const over = (span: EvenSpan, run: EvenSpan) => span.from < run.to - 1 && span.to > run.from + 1
  const run = runs.find((item) => over(now, item))
  if (!run) return null
  const shared = rows.some((other) => {
    if (other === row || other[0]!.turn !== first.turn) return false
    const end = other[other.length - 1]!
    return over({ from: other[0]![along], to: end[along] + end[len] }, run)
  })
  const span = { from: Math.max(free.from, run.from), to: Math.min(free.to, run.to) }
  if (shared || (Math.abs(span.from - now.from) < 2 && Math.abs(span.to - now.to) < 2)) return null
  return span
}

export type EvenResult = {
  /** The share of the width for one door, whole mm. */
  door: number
  /** What is left at the end, so all the doors are the very same. */
  spare: number
  parts: { pieceId: string; cabinetId: string; width: number; at: number }[]
}

/** The row laid out between these two ends with all its doors the same. Null: it does not fit. */
export function layEven(row: EvenRow, span: EvenSpan): EvenResult | null {
  const doors = row.parts.reduce((sum, part) => sum + part.doors, 0)
  const kept = row.parts.reduce((sum, part) => sum + (part.doors === 0 ? part.width : 0), 0)
  const total = Math.floor(span.to - span.from + 0.01)
  const door = Math.floor((total - kept) / doors)
  if (door < 100) return null
  const spare = Math.round(total - kept - door * doors)
  // The few mm left go to the open end: a row that ends at a wall or a cabinet stays against it.
  const touchesEnd = Math.abs(row.free.to - span.to) <= 2
  const touchesStart = Math.abs(row.free.from - span.from) <= 2
  let at = Math.round(touchesEnd && !touchesStart ? span.to - total + spare : span.from)
  const parts = row.parts.map((part) => {
    const width = part.doors === 0 ? part.width : door * part.doors
    const spot = { pieceId: part.pieceId, cabinetId: part.cabinetId, width, at }
    at += width
    return spot
  })
  return { door, spare, parts }
}

/** A row of this length: from where it starts, and moved back when it would pass its free end. */
export function spanOf(row: EvenRow, length: number): EvenSpan {
  const most = row.free.to - row.free.from
  const long = Math.min(length, most)
  const touchesEnd = Math.abs(row.free.to - row.now.to) <= 2 && Math.abs(row.free.from - row.now.from) > 2
  const from = Math.max(row.free.from, Math.min(touchesEnd ? row.now.to - long : row.now.from, row.free.to - long))
  return { from, to: from + long }
}
