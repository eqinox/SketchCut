import { isDishwasherType, parseDishwasherParams } from '@/lib/cabinets/dishwasher'
import type { RoomPlan } from '@/lib/room'
import { isFree, type Standing } from '@/lib/room-place'
import type { StandingCabinet } from '@/lib/worktops'

export type EndLegPlan = {
  cabinetId: string
  params: Record<string, unknown>
  /** Where the pieces stand after that: the dishwasher, and the cabinets that close up to it. */
  spots: Map<string, { x: number; y: number }>
}

/** A cabinet or a wall this close stands beside the machine: no leg fits, nor is one needed. */
const BESIDE_MM = 20

/**
 * The leg under the worktop's end beside a dishwasher: one on each side where nothing stands, or
 * as the user has chosen. The machine stays where it is; when a leg gives way to a cabinet, the two
 * close up. Null when every dishwasher is as it should be. `standing` is without the worktops.
 */
export function planEndLegs(room: RoomPlan, standing: StandingCabinet[]): EndLegPlan | null {
  for (const row of standing) {
    if (!isDishwasherType(row.typeId)) continue
    // The same one in two places cannot have a leg in the one and none in the other.
    if (standing.some((other) => other !== row && other.cabinetId === row.cabinetId)) continue
    const p = parseDishwasherParams(row.params)
    const T = p.thickness
    const along: 'x' | 'y' = row.turn % 2 === 0 ? 'x' : 'y'
    const cross = along === 'x' ? 'y' : 'x'
    const len = along === 'x' ? 'w' : 'd'
    const deep = along === 'x' ? 'd' : 'w'
    const total = along === 'x' ? room.width : room.depth
    // Seen from the front, the left end is the low one for turns 0 and 3.
    const leftIsLow = row.turn === 0 || row.turn === 3
    const others = standing.filter((other) => other !== row)
    const shares = (a: Standing, b: Standing) =>
      Math.min(a[cross] + a[deep], b[cross] + b[deep]) - Math.max(a[cross], b[cross]) > 100 &&
      Math.min(a.lift + a.h, b.lift + b.h) - Math.max(a.lift, b.lift) > 100
    /** How far the next thing is on this side; the cabinet, when it is one. */
    const next = (piece: Standing, low: boolean, from = others) => {
      const edge = low ? piece[along] : piece[along] + piece[len]
      let gap = low ? edge : total - edge
      let what: StandingCabinet | null = null
      for (const other of from) {
        if (!shares(piece, other)) continue
        const mm = low ? edge - (other[along] + other[len]) : other[along] - edge
        if (mm > -2 && mm <= gap + 0.5) {
          gap = mm
          what = other
        }
      }
      return { gap, what }
    }
    const now = { low: leftIsLow ? p.legLeft : p.legRight, high: leftIsLow ? p.legRight : p.legLeft }
    const wants = (low: boolean) => {
      if (p.leg === 'auto') return next(row, low).gap > BESIDE_MM
      return p.leg === 'both' || p.leg === (low === leftIsLow ? 'left' : 'right')
    }
    const want = { low: wants(true), high: wants(false) }
    // A leg that has no room (chosen by hand, against a cabinet) is left out.
    for (const side of ['low', 'high'] as const) {
      if (want[side] && !now[side] && next(row, side === 'low').gap < T - 0.5) want[side] = false
    }
    if (want.low === now.low && want.high === now.high) continue
    const step = (side: 'low' | 'high') => (Number(want[side]) - Number(now[side])) * T
    let from = row[along] - step('low')
    const to = row[along] + row[len] + step('high')
    const spots = new Map<string, { x: number; y: number }>()
    const size = to - from
    let rest = others
    for (const side of ['low', 'high'] as const) {
      if (step(side) >= 0) continue
      const low = side === 'low'
      const touching = next(row, low)
      if (touching.gap > 2) continue
      const toward = low ? -T : T
      const box = { ...row, [along]: from, [len]: size }
      // Toward the cabinet when the other end is free, else the cabinets on this side come closer.
      if (next(box, !low).gap > 2) {
        from += toward
        continue
      }
      if (!touching.what) continue
      const moved = new Set<string>()
      let last: Standing = row
      for (let other: StandingCabinet | null = touching.what; other && !moved.has(other.id); ) {
        moved.add(other.id)
        last = other
        const after = next(last, low)
        other = after.gap <= 2 ? after.what : null
      }
      const end = next(last, low)
      // Up to a wall already: a gap of one board stays beside the machine instead of at the wall.
      if (end.gap <= 2) continue
      for (let grew = true; grew; ) {
        grew = false
        for (const other of others) {
          if (other.on && moved.has(other.on) && !moved.has(other.id)) {
            moved.add(other.id)
            grew = true
          }
        }
      }
      const shifted = rest.map((other) => (moved.has(other.id) ? { ...other, [along]: other[along] - toward } : other))
      const still = shifted.filter((other) => !moved.has(other.id))
      if (!shifted.filter((other) => moved.has(other.id)).every((other) => isFree(other, other, still))) continue
      rest = shifted
      for (const other of shifted) if (moved.has(other.id)) spots.set(other.id, { x: other.x, y: other.y })
    }
    spots.set(row.id, { x: row.x, y: row.y, [along]: from })
    return {
      cabinetId: row.cabinetId,
      params: {
        ...row.params,
        width: size,
        legLeft: leftIsLow ? want.low : want.high,
        legRight: leftIsLow ? want.high : want.low,
      },
      spots,
    }
  }
  return null
}
