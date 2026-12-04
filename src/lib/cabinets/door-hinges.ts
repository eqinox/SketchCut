import type { MirrorSpec } from './mirror'

/**
 * Small door rules shared by the drawing, the 3D and the price. Kept apart from `mirror.ts` and
 * `fronts.ts` so either can use them without pulling the other in.
 */

/** Which side of a door its hinges are on. The handle is on the other side. */
export type HingeSide = 'left' | 'right'

/** The hinge side chosen for each door, by door key. Doors not listed keep the usual side. */
export type DoorHinges = Record<string, HingeSide>

export function parseDoorHinges(raw: unknown): DoorHinges {
  if (!raw || typeof raw !== 'object') return {}
  const out: DoorHinges = {}
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (value === 'left' || value === 'right') out[key] = value
  }
  return out
}

/**
 * The usual hinge side of door `index` of `count` side by side: the outer doors hinge on the
 * outside. A door over two joined cabinets hinges on the left unless it is the last one.
 */
export function usualHingeSide(index: number, count: number, span: boolean): HingeSide {
  if (count <= 1 || index === 0) return 'left'
  if (index === count - 1) return 'right'
  if (span) return 'left'
  return index < count / 2 ? 'right' : 'left'
}

/** Whether the glass is on this door. */
export function mirrorOnDoor(spec: MirrorSpec, id: string): boolean {
  if (!spec.enabled) return false
  if (!spec.on) return true
  return spec.on.includes(id)
}

/** A handle needs this much bare board beside the glass. */
export const MIRROR_PULL_ROOM_MM = 40

/**
 * Whether a door with this glass has no handle: when asked, or when the glass runs the door's
 * whole width and leaves no board for one.
 */
export function mirrorLeavesNoPull(spec: MirrorSpec): boolean {
  if (!spec.enabled) return false
  if (spec.noPull === true) return true
  return mirrorFillsWidth(spec)
}

/** The glass is as wide as the door (or near enough that a handle will not fit beside it). */
export function mirrorFillsWidth(spec: MirrorSpec): boolean {
  if (!spec.enabled) return false
  return spec.mode === 'full' || Math.max(spec.left, spec.right) < MIRROR_PULL_ROOM_MM
}
