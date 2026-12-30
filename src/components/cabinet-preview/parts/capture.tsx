import { useCaptureSolid, type SceneSolid } from '@/lib/cabinets/scene-solids'

/** A piece only the 3D picture has: nothing is drawn for it. */
export function CaptureOnly({ solid }: { solid: SceneSolid }) {
  useCaptureSolid(solid)
  return null
}
