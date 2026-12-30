import { HARDBOARD_RAW_COLOR, type InteriorLayout } from '@/lib/cabinets'
import { Board, type DrawCam } from '@/lib/cabinets/draw-3d'
import { backNailGeometry } from '@/lib/cabinets/fronts'
import { BACK_EDGE_GAP_MM, DEFAULT_HARDBOARD_THICKNESS, planHardboardBack } from '@/lib/cabinets/materials'

/**
 * The back as it is nailed on: over the sides, the top and the bottom, 1 mm in from every edge, in
 * the same pieces as the cutting list (split on a divider, 1 mm short of its middle on each piece).
 */
export function NailedBack({ W, y, h, z, layout, T, color, cam }: {
  W: number
  y: number
  h: number
  z: number
  layout: InteriorLayout
  T: number
  color: string
  cam: DrawCam
}) {
  const plan = planHardboardBack({
    width: W,
    height: h,
    dividerCentersMm: backNailGeometry(layout, T).dividerCentersMm,
  })
  const starts = plan.pieces.map(
    (_, index) =>
      BACK_EDGE_GAP_MM +
      plan.pieces.slice(0, index).reduce((sum, piece) => sum + piece.width + 2 * BACK_EDGE_GAP_MM, 0),
  )
  return (
    <>
      {plan.pieces.map((piece, index) => {
        const at = starts[index]!
        return (
          <BackPiece
            key={index}
            x={at}
            y={y}
            z={z}
            w={piece.width}
            h={h}
            color={color}
            cam={cam}
            pick={plan.pieces.length > 1 ? `back-${index}` : 'back'}
          />
        )
      })}
    </>
  )
}

/** One piece of the hardboard, 1 mm short at the top and at the bottom of this height. */
export function BackPiece({ x, y, z, w, h, color, cam, pick }: {
  x: number
  y: number
  z: number
  w: number
  h: number
  color: string
  cam: DrawCam
  pick: string
}) {
  return (
    <Board
      x={x}
      y={y + BACK_EDGE_GAP_MM}
      z={z}
      w={Math.max(1, w)}
      h={Math.max(1, h - 2 * BACK_EDGE_GAP_MM)}
      d={DEFAULT_HARDBOARD_THICKNESS}
      color={color}
      rearColor={HARDBOARD_RAW_COLOR}
      cam={cam}
      faces={{ front: true }}
      strokeWidth={2.4}
      pick={pick}
    />
  )
}
