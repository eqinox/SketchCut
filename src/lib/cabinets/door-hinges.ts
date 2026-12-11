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

/**
 * Where the hinges of a row of `count` doors over the width `width` sit, measured from the
 * cabinet's outer left edge: the door edge on the hinge side. `keyStem` names the doors as in the
 * list of doors (`door-full` → `door-full-0`, `door-full-1`…; one door is `door-full`).
 */
export function doorRowHingeLines(
  width: number,
  count: number,
  hinges: DoorHinges,
  keyStem: string,
  span = false,
): number[] {
  const n = count === 2 || count === 3 || count === 4 ? count : count > 0 ? 1 : 0
  const leafW = n > 0 ? width / n : 0
  return Array.from({ length: n }, (_, i) => {
    const key = n === 1 ? keyStem : `${keyStem}-${i}`
    const side = hinges[key] ?? usualHingeSide(i, n, span)
    return side === 'left' ? i * leafW : (i + 1) * leafW
  })
}

/** How much board goes beside an inner drawer stack so its drawers miss the hinge plates, by zone. */
export type DrawerFillers = Record<string, { left: number; right: number }>

/**
 * The filler starts just behind the inner drawer fronts (18 mm front + 2 mm), so the whole slide
 * lies on it and it runs to the back.
 */
export const DRAWER_FILLER_FRONT_SETBACK_MM = 20

/**
 * Inner drawers sit right against the boards that bound them. When a door hinge is fixed to one of
 * those boards, its plate is in the drawer's way, so a filler of board thickness goes on that side
 * and the drawers and their fronts get narrower by as much.
 * `zones` are in inner coordinates (from the inner face of the left side); `hingeLines` in outer
 * ones (from the outer left edge).
 */
export function drawerFillersFor(
  zones: readonly { id: string; x0: number; x1: number; drawerFrontHeights: readonly number[] }[],
  hingeLines: readonly number[],
  thickness: number,
): DrawerFillers {
  const out: DrawerFillers = {}
  if (hingeLines.length === 0) return out
  const slack = 6
  const inner = hingeLines.map((x) => x - thickness)
  for (const zone of zones) {
    if (!zone.drawerFrontHeights.some((h) => h > 0)) continue
    const left = inner.some((x) => x >= zone.x0 - thickness - slack && x <= zone.x0 + slack)
    const right = inner.some((x) => x >= zone.x1 - slack && x <= zone.x1 + thickness + slack)
    if (left || right) out[zone.id] = { left: left ? thickness : 0, right: right ? thickness : 0 }
  }
  return out
}

/** Hinge lines of the doors over two cabinets, saved on the main cabinet. */
export function parseHingeLines(raw: unknown): number[] {
  if (!Array.isArray(raw)) return []
  return raw.filter((x): x is number => typeof x === 'number' && Number.isFinite(x))
}
