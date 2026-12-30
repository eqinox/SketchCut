import type { PanelHole } from '@/lib/cabinets'
import { DRAW_STROKE, type DrawCam } from '@/lib/cabinets/draw-3d'
import type { Duct, DuctHole } from '@/lib/cabinets/duct'

/** A hole drawn as a line on the top face of a board, in the middle of it. */
export function PanelHoleMark({ x, y, z, w, d, hole, cam }: {
  x: number
  y: number
  z: number
  w: number
  d: number
  hole: PanelHole
  cam: DrawCam
}) {
  const cx = x + w / 2
  const cz = z + d / 2
  const edge =
    hole.kind === 'round'
      ? Array.from({ length: 28 }, (_, i) => {
          const a = (i / 28) * Math.PI * 2
          return [(Math.cos(a) * hole.diameter) / 2, (Math.sin(a) * hole.diameter) / 2] as const
        })
      : ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([sx, sz]) => [(sx * hole.width) / 2, (sz * hole.height) / 2] as const)
  const points = edge.map(([across, back]) => cam.proj(cx + across, y, cz + back))
  return <polygon points={points.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke={DRAW_STROKE} strokeWidth={1.6} />
}

/** The holes for a hood's pipe, each where it is on its own board. */
export function DuctHoleMarks({ duct, holes, floor, depth, cam }: { duct: Duct; holes: DuctHole[]; floor: number; depth: number; cam: DrawCam }) {
  const r = duct.dia / 2
  return (
    <>
      {holes.map(({ piece, at }, i) => {
        const points = Array.from({ length: 28 }, (_, step) => {
          const turn = (step / 28) * Math.PI * 2
          const [u, v] = [Math.cos(turn) * r, Math.sin(turn) * r]
          const [y, z] = [floor - at.y, depth - at.b]
          if (piece === 'back') return cam.proj(at.x + u, y + v, z)
          if (piece.startsWith('side') || piece.startsWith('divider')) return cam.proj(at.x, y + v, z + u)
          return cam.proj(at.x + u, y, z + v)
        })
        return <polygon key={i} points={points.map((point) => `${point.x},${point.y}`).join(' ')} fill="none" stroke={DRAW_STROKE} strokeWidth={1.6} />
      })}
    </>
  )
}
