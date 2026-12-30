import type { CabinetFrame } from '@/components/cabinet-preview/logic/openings'
import { CLOTHES_RAIL_SECTION_MM, SLIDING_UPPER_TRACK_HEIGHT_MM, type InteriorLayout } from '@/lib/cabinets'

type Rail = InteriorLayout['zones'][number]['rails'][number]

/**
 * Where a clothes rail is drawn. The 3D has it where it hangs, in the middle of the depth. On the
 * paper the depth lifts it up behind the shelf over it, so there it is at the front edge, where it
 * shows, and behind sliding doors under their upper track (`drop`).
 */
export function railPlace({ layout, pageZ, sliding }: CabinetFrame, depth: number, model: boolean, rail: Rail): { z: number; drop: number } {
  if (model) return { z: pageZ + Math.max(0, (depth - CLOTHES_RAIL_SECTION_MM) / 2), drop: 0 }
  const top = Math.max(0, ...layout.zones.map((zone) => zone.y1))
  return { z: pageZ, drop: sliding && rail.from === 'top' && rail.openingY1 >= top - 0.5 ? SLIDING_UPPER_TRACK_HEIGHT_MM : 0 }
}
