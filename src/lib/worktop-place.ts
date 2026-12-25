import { generateCabinet } from '@/lib/cabinets'
import { DISHWASHER_TYPE_ID } from '@/lib/cabinets/dishwasher'
import { appliancePlaces } from '@/lib/cabinets/appliances'
import { itemSize, sinkBowl, type WorktopHob, type WorktopItem, type WorktopSink } from '@/lib/cabinets/worktop-items'
import type { RoomPiece } from '@/lib/room'
import type { Standing } from '@/lib/room-place'
import type { StandingCabinet } from '@/lib/worktops'

/** A worktop where it lies: its corner in the room, which way it faces and how long it is. */
export type TopSeat = { x: number; y: number; turn: RoomPiece['turn']; length: number }

/** At least this much worktop is left at its ends, and between a hob and a sink. */
const END_MM = 50
const BETWEEN_MM = 20
const SIDE_MM = 18

const alongOf = (turn: number): 'x' | 'y' => (turn % 2 === 0 ? 'x' : 'y')
/** Seen from the front, the left end is the low one for turns 0 and 3. */
const leftIsLow = (turn: number) => turn === 0 || turn === 3

/** A place along the wall, as a distance from the worktop's left end; and back. */
const fromLeft = (seat: TopSeat, room: number) => {
  const start = seat[alongOf(seat.turn)]
  return leftIsLow(seat.turn) ? room - start : start + seat.length - room
}
/** The cabinet's middle from the worktop's left end. */
const middleOf = (seat: TopSeat, base: Standing) => {
  const [along, len] = seat.turn % 2 === 0 ? (['x', 'w'] as const) : (['y', 'd'] as const)
  return fromLeft(seat, base[along] + base[len] / 2)
}
const widthOf = (seat: TopSeat, base: Standing) => (seat.turn % 2 === 0 ? base.w : base.d)

export function spotOf(seat: TopSeat, base: Standing, from: number): number {
  return Math.round(middleOf(seat, base) + from)
}

/** The cabinet under this place (the nearest one, over a gap). */
export function anchorAt(seat: TopSeat, under: Standing[], at: number): { on: string; from: number } {
  let best: { on: string; from: number } = { on: '', from: 0 }
  let near = Infinity
  for (const base of under) {
    const from = at - middleOf(seat, base)
    const out = Math.max(0, Math.abs(from) - widthOf(seat, base) / 2)
    if (out < near) {
      near = out
      best = { on: base.id, from: Math.round(from) }
    }
  }
  return best
}

/** The free place nearest to `at` for a thing this wide, or null when there is none. */
function freeSpot(at: number, width: number, others: WorktopItem[], length: number): number | null {
  if (width > length - 20) return null
  const end = Math.min(END_MM, (length - width) / 2)
  const low = width / 2 + end
  const high = length - width / 2 - end
  const blocks = others.map((other) => {
    const reach = (itemSize(other).w + width) / 2 + BETWEEN_MM
    return [other.at - reach, other.at + reach] as const
  })
  const spots = [Math.max(low, Math.min(high, at)), low, high, ...blocks.flat()]
    .filter((spot) => spot >= low - 0.01 && spot <= high + 0.01 && blocks.every(([from, to]) => spot <= from + 0.01 || spot >= to - 0.01))
    .sort((a, b) => Math.abs(a - at) - Math.abs(b - at))
  return spots.length > 0 ? Math.round(spots[0]!) : null
}

/** Kept on the worktop and off one another. One with no room left stays in place, and is warned about. */
export function settleItems(items: WorktopItem[], length: number): WorktopItem[] {
  const done: WorktopItem[] = []
  for (const item of items) {
    const width = itemSize(item).w
    const spot = freeSpot(item.at, width, done, length)
    const inside = Math.max(Math.min(width, length) / 2, Math.min(length - Math.min(width, length) / 2, item.at))
    done.push({ ...item, at: spot ?? Math.round(inside) })
  }
  return done
}

/** The same thing at another place, typed or dragged (`snap`); null when nothing is free. */
export function movedItem(seat: TopSeat, under: Standing[], items: WorktopItem[], item: WorktopItem, at: number, snap = false): WorktopItem | null {
  const others = items.filter((other) => other.id !== item.id)
  // Close to the middle of a cabinet it goes right in the middle.
  const middle = snap ? under.map((base) => middleOf(seat, base)).find((mid) => Math.abs(mid - at) <= 15) : undefined
  const spot = freeSpot(middle ?? at, itemSize(item).w, others, seat.length)
  return spot == null ? null : { ...item, at: spot, ...anchorAt(seat, under, spot) }
}

const hasDrawers = (base: StandingCabinet) =>
  base.typeId !== DISHWASHER_TYPE_ID && generateCabinet(base.typeId, base.params).panels.some((panel) => panel.role === 'drawer-front')

const hasAppliance = (base: StandingCabinet) => !!base.params.appliances && appliancePlaces(base.typeId, base.params).some((place) => place.kind)

/**
 * Where a new hob or sink goes (`over`: only over this cabinet). A sink looks for a cabinet with
 * room for the bowl and no drawers, first one with nothing in it; a hob goes over the oven. Neither goes over a dishwasher.
 */
export function placeItem(
  seat: TopSeat,
  under: StandingCabinet[],
  items: WorktopItem[],
  what: WorktopHob | WorktopSink,
  id: string,
  over?: string,
): WorktopItem | null {
  const width = itemSize(what).w
  const taken = items.filter((item) => item.id !== id)
  const inside = what.kind === 'sink' ? sinkBowl(what).w : width
  const score = (base: StandingCabinet) => {
    if (base.id === over) return -100
    let bad = 0
    if (base.typeId === DISHWASHER_TYPE_ID) bad += 20
    if (base.params.bottlePullout === true) bad += 20
    if (widthOf(seat, base) < inside + 2 * SIDE_MM) bad += 10
    if (taken.some((item) => item.on === base.id)) bad += 8
    if (hasAppliance(base)) bad += what.kind === 'sink' ? 20 : -15
    if (what.kind === 'sink') {
      if (hasDrawers(base)) bad += 6
      if (base.params.hasBack !== false) bad += 2
      if (Number(base.params.shelfCount) > 0) bad += 1
    } else if (base.params.hasBack === false) bad += 1
    if (widthOf(seat, base) < width) bad += 1
    return bad
  }
  const bases = [...under].sort((a, b) => score(a) - score(b))
  for (const base of bases) {
    let at = middleOf(seat, base)
    // Wider than the cabinet: the bowl is over its middle and the side for the dishes goes past it.
    if (what.kind === 'sink' && widthOf(seat, base) < width) {
      const bowl = sinkBowl(what)
      at -= bowl.x + bowl.w / 2 - width / 2
    }
    const spot = freeSpot(at, width, taken, seat.length)
    if (spot == null) return null
    // Pushed off this cabinet by the other one: the next cabinet first.
    if (Math.abs(spot - at) > 150 && base !== bases.at(-1) && !over) continue
    return { ...what, id, at: spot, ...anchorAt(seat, under, spot) }
  }
  return null
}

/** What is wrong with where it is, in a few words each. */
export function itemWarnings(seat: TopSeat, under: StandingCabinet[], items: WorktopItem[], item: WorktopItem): string[] {
  const out: string[] = []
  const size = itemSize(item)
  const from = item.at - size.w / 2
  if (from < -0.5 || from + size.w > seat.length + 0.5 || items.some((other) => other.id !== item.id && Math.abs(other.at - item.at) < (itemSize(other).w + size.w) / 2)) {
    out.push('Няма достатъчно място на плота.')
  }
  const cut = item.kind === 'sink' ? { x: from + sinkBowl(item).x, w: sinkBowl(item).w } : { x: from, w: size.w }
  const name = item.kind === 'sink' ? 'Коритото' : 'Котлоните'
  const met = under.filter((base) => {
    const mid = middleOf(seat, base)
    const half = widthOf(seat, base) / 2
    return cut.x < mid + half - 1 && cut.x + cut.w > mid - half + 1
  })
  if (met.some((base) => base.typeId === DISHWASHER_TYPE_ID)) out.push(`${name} са над миялната машина.`.replace('Коритото са', 'Коритото е'))
  if (item.kind === 'sink') {
    if (met.some((base) => base.params.bottlePullout === true)) out.push('Коритото е над шкафа за бутилки.')
    if (met.some(hasAppliance)) out.push('Коритото е над фурната.')
    if (met.some(hasDrawers)) out.push('Под коритото има чекмеджета: горното ще опре в него.')
    const onSide = met.some((base) => {
      const mid = middleOf(seat, base)
      const half = widthOf(seat, base) / 2
      return [mid - half, mid + half - SIDE_MM].some((side) => cut.x < side + SIDE_MM - 1 && cut.x + cut.w > side + 1)
    })
    if (onSide) out.push('Коритото пада върху страница на шкаф.')
  }
  return out
}
