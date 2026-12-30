import type { InteriorLayout } from '@/lib/cabinets'
import { DRAW_STROKE } from '@/lib/cabinets/draw-3d'

export const SLIDE_STROKE_COLOR = DRAW_STROKE
export const CLOTHES_RAIL_COLOR = '#94a3b8'
export const SHELF_PIN_COLOR = '#6b7280'
/** Doors and drawer fronts with no colour chosen. */
export const FRONT_FILL = '#c4a06a'

/** A letter's size, bigger or smaller as the user asked for. */
export function scaledDimFont(base: number, scale: number) {
  const s = Number.isFinite(scale) && scale > 0 ? scale : 1
  return Math.max(8, base * s)
}

/** The cabinet itself has a door or a drawer front. Sliding leaves count too. */
export function layoutHasFronts(layout: InteriorLayout, slidingDoors = false): boolean {
  if (slidingDoors) return true
  if (layout.fullDoorCount > 0 || layout.fullDrawerFrontHeights.length > 0) return true
  return layout.zones.some((z) => z.doorCount > 0 || z.drawerFrontHeights.some((h) => h > 0))
}
