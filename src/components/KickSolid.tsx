import { parseKickParams } from '@/lib/cabinets/kick'
import { kickPaint, shopKick } from '@/lib/cabinets/kick-stock'
import { useCaptureSolid } from '@/lib/cabinets/scene-solids'

function Part({ x, z, w, h, d, color, metal }: { x: number; z: number; w: number; h: number; d: number; color: string; metal: boolean }) {
  useCaptureSolid({ kind: 'box', x, y: 0, z, w, h, d, color, metal })
  return null
}

/** The plinth under a row of base cabinets. Only for the 3D. */
export function KickSolid({ params }: { params: Record<string, unknown> }) {
  const p = parseKickParams(params)
  const T = p.thickness
  const own = { h: p.height, ...kickPaint(shopKick(p.kickId)) }
  return (
    <>
      {p.boards.map((w, i) => (
        <Part key={i} x={p.boards.slice(0, i).reduce((sum, mm) => sum + mm, 0)} z={0} w={w} d={T} {...own} />
      ))}
      {p.left && <Part x={0} z={T} w={T} d={p.depth - T} {...own} />}
      {p.right && <Part x={p.width - T} z={T} w={T} d={p.depth - T} {...own} />}
    </>
  )
}
