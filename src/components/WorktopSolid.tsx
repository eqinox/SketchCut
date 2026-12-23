import type { WorktopParams } from '@/lib/cabinets/worktop'
import { useCaptureSolid } from '@/lib/cabinets/scene-solids'

/** The worktop in 3D: one board. It has no drawing of its own. */
export function WorktopSolid({ params }: { params: WorktopParams }) {
  useCaptureSolid({ kind: 'box', x: 0, y: 0, z: 0, w: params.width, h: params.height, d: params.depth, color: params.color, piece: 'worktop' })
  return null
}
