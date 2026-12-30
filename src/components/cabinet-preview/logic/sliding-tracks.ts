import type { PlacedPlinthBox } from '@/components/cabinet-preview/logic/plinth-box'
import { SLIDING_LOWER_TRACK_DEPTH_MM, SLIDING_LOWER_TRACK_INSET_MM, SLIDING_UPPER_TRACK_DEPTH_MM, slidingProfileMm, type SlidingDoorLeaf } from '@/lib/cabinets'

/** How far back a sliding door runs: of two the right one is in front, of three the middle one. */
export function slidingLeafZ({ p, zSide }: PlacedPlinthBox, { side }: SlidingDoorLeaf): number {
  const frontTrack = side === 'middle' || (p.slidingEdges.length < 3 && side === 'right')
  return zSide + SLIDING_LOWER_TRACK_INSET_MM + (frontTrack ? 0 : 32)
}

/** How far an aluminium profile stands out in front of its door. */
export const SLIDING_PROFILE_OUT_MM = 8

/** The front of a sliding door at one of its ends: of the profile there, or of the board, a hair before it. */
export function slidingLeafFront(box: PlacedPlinthBox, leaf: SlidingDoorLeaf, edge: 'left' | 'right'): number {
  return slidingLeafZ(box, leaf) - (slidingProfileMm(leaf.edges[edge]) > 0 ? SLIDING_PROFILE_OUT_MM : 1)
}

/** The sizes that go back into the cabinet at the tracks: how deep each is, and how far in the lower one lies. */
export function trackSizes({ T, m, zSide, innerTopY, bottomY }: PlacedPlinthBox) {
  const x = T + m.innerW * 0.72
  return {
    upper: { x, y: innerTopY + 12, z: zSide, d: SLIDING_UPPER_TRACK_DEPTH_MM },
    lower: { x, y: bottomY - 18, z: zSide + SLIDING_LOWER_TRACK_INSET_MM, d: SLIDING_LOWER_TRACK_DEPTH_MM },
    inset: { x: T + m.innerW * 0.55, y: bottomY - 8, z: zSide, d: SLIDING_LOWER_TRACK_INSET_MM },
  }
}
