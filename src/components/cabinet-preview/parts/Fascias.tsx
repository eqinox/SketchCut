import { FASCIA_SETBACK_MM, type topBays } from '@/lib/cabinets'
import { BETWEEN_FACES, Board, type DrawCam } from '@/lib/cabinets/draw-3d'

/** The fascia hanging from the top, one piece in each opening under it. */
export function Fascias({ bays, T, y, z = 0, h, color, cam }: {
  bays: ReturnType<typeof topBays>
  T: number
  y: number
  /** The front edge of the sides. */
  z?: number
  h: number
  color: string
  cam: DrawCam
}) {
  return bays.map((bay, i) => (
    <Board key={i} x={T + bay.x0} y={y} z={z + FASCIA_SETBACK_MM} w={bay.innerW} h={h} d={T} color={color} pick={`fascia-${i}`} cam={cam} faces={BETWEEN_FACES} />
  ))
}
