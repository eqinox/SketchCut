import { parsePartColors } from '@/lib/cabinets/colors'
import { usePiecePaint } from '@/lib/cabinets/draw-3d'
import { fillerBoard, parseFillerParams } from '@/lib/cabinets/filler'
import { useCaptureSolid } from '@/lib/cabinets/scene-solids'

/** The board between a cabinet and the wall, in line with the doors. Only for the 3D. */
export function FillerSolid({ params }: { params: Record<string, unknown> }) {
  const p = parseFillerParams(params)
  const board = fillerBoard(p)
  const color = usePiecePaint('filler', parsePartColors(params.colors).side).color
  useCaptureSolid({
    kind: 'box',
    x: p.side === 'left' ? 0 : p.width - board.width,
    y: 0,
    z: -p.thickness - 2,
    w: board.width,
    h: board.height,
    d: p.thickness,
    color,
    piece: 'filler',
  })
  return null
}
