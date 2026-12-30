import { hoodDrop, KITCHEN_WALL_TYPE_ID, parseKitchenWallParams } from '@/lib/cabinets/kitchen-wall'
import { resizeCabinet } from '@/lib/cabinets/resize'
import { isWorktopType, parseWorktopParams } from '@/lib/cabinets/worktop'
import { flushCarcassDepth, frontDoorOverhang } from '@/lib/cabinets/types'
import type { RoomPlan } from '@/lib/room'
import { columnOf } from '@/lib/room-place'
import { splashUpOf } from '@/lib/splash'
import type { StandingCabinet } from '@/lib/worktops'

/**
 * Where a cabinet with a hood stands: `over` is from the worktop to its lowest point (the hood or, for a
 * built-in one, the cabinet). Over a low cabinet the splashback starts `up` higher, level with the other worktops.
 */
export type HoodSeat = { over: number; up: number; splashTop: number }

/** The worktop under this wall cabinet and the top edge of the splashback on it. Null: no worktop under it. */
export function hoodSeat(row: StandingCabinet, standing: StandingCabinet[], splashMm: number): HoodSeat | null {
  let top: StandingCabinet | null = null
  for (const other of standing) {
    if (!isWorktopType(other.typeId) || other.lift + other.h > row.lift + 1) continue
    if (other.x >= row.x + row.w - 1 || other.x + other.w <= row.x + 1 || other.y >= row.y + row.d - 1 || other.y + other.d <= row.y + 1) continue
    if (!top || other.lift + other.h > top.lift + top.h) top = other
  }
  if (!top) return null
  const base = top.lift + top.h
  const tops = standing.flatMap((other) => (isWorktopType(other.typeId) ? [{ params: parseWorktopParams(other.params), piece: other }] : []))
  const own = tops.find((other) => other.piece === top)!
  const worktop = own.params
  const up = splashUpOf(own, tops)
  return { over: row.lift - hoodDrop(row.typeId, row.params) - base, up, splashTop: base + up + (worktop.splash ? worktop.splashHeight : splashMm) }
}

/** What the height of a seated cabinet was worked out from. */
export type HoodSeen = Map<string, string>

export type HoodPlan = { cabinetId: string; params: Record<string, unknown>; lifts: Map<string, number> }

/**
 * A cabinet with a hood always stands with its lowest back edge on the top edge of the splashback.
 * Moved up or down, it comes back there. With another hood, splashback or height its top stays level
 * and the cabinet gets shorter or taller. Null: all of them stand right. `seen` remembers those.
 */
export function planHoodSeat(room: Pick<RoomPlan, 'height'>, standing: StandingCabinet[], splashMm: number, seen: HoodSeen): HoodPlan | null {
  for (const row of standing) {
    if (row.typeId !== KITCHEN_WALL_TYPE_ID || !parseKitchenWallParams(row.params).hasHood || columnOf(row.id, standing).length > 1) continue
    const seat = hoodSeat(row, standing, splashMm)
    if (!seat) {
      seen.delete(row.id)
      continue
    }
    const drop = hoodDrop(row.typeId, row.params)
    const from = [drop, seat.splashTop, row.h].join('|')
    const lift = seat.splashTop + drop
    if (Math.abs(lift - row.lift) < 1) {
      seen.set(row.id, from)
      continue
    }
    const top = Math.min(room.height, seen.get(row.id) === from ? lift + row.h : row.lift + row.h)
    const height = Math.round(top - lift)
    const result = Math.abs(height - row.h) < 1 ? { params: row.params } : resizeCabinet(row.typeId, row.params, { h: height })
    if ('error' in result) continue
    const lifts = new Map([[row.id, lift]])
    // The same cabinet hung elsewhere keeps its top too.
    for (const other of standing) {
      if (other.cabinetId === row.cabinetId && other.id !== row.id) lifts.set(other.id, Math.max(0, other.lift + row.h - height))
    }
    return { cabinetId: row.cabinetId, params: result.params, lifts }
  }
  return null
}

/** The depth of the cabinet's sides, however it was typed. */
function carcassDepth(params: Record<string, unknown>): number {
  const p = parseKitchenWallParams(params)
  return flushCarcassDepth(p.depth, p.thickness, params.depthMode)
}

/** The front of a hood under the cabinet is level with its doors, so the hood is as deep as the cabinet with them. */
export function hoodDepthOf(params: Record<string, unknown>): number {
  return carcassDepth(params) + frontDoorOverhang(parseKitchenWallParams(params).thickness)
}

/** What to type as this cabinet's depth, so that its doors are level with a hood this deep. */
export function depthForHood(params: Record<string, unknown>, hoodMm: number): number {
  return params.depthMode === 'with-door' ? hoodMm : hoodMm - frontDoorOverhang(parseKitchenWallParams(params).thickness)
}

/** The hood that says how deep all the wall cabinets are: only one under its cabinet does. */
export function leadingHood(standing: StandingCabinet[]): StandingCabinet | undefined {
  return standing.find((row) => hoodDrop(row.typeId, row.params) > 0)
}

export type DepthPlan = { changes: { cabinetId: string; params: Record<string, unknown> }[]; spots: Map<string, { x: number; y: number }> }

/** All the wall cabinets, made as deep as this hood needs. Their backs stay where they are. Null: they are already. */
export function planHoodDepth(standing: StandingCabinet[], hoodMm: number): DepthPlan | null {
  const changes = new Map<string, Record<string, unknown>>()
  const spots: DepthPlan['spots'] = new Map()
  for (const row of standing) {
    if (row.typeId !== KITCHEN_WALL_TYPE_ID || columnOf(row.id, standing).length > 1) continue
    const by = hoodMm - hoodDepthOf(row.params)
    if (Math.abs(by) < 1) continue
    if (!changes.has(row.cabinetId)) {
      const result = resizeCabinet(row.typeId, row.params, { d: depthForHood(row.params, hoodMm) })
      if ('error' in result) continue
      changes.set(row.cabinetId, result.params)
    }
    spots.set(row.id, { x: row.turn === 1 ? row.x - by : row.x, y: row.turn === 0 ? row.y - by : row.y })
  }
  return changes.size > 0 ? { changes: [...changes].map(([cabinetId, params]) => ({ cabinetId, params })), spots } : null
}
