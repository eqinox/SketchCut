import React from 'react'
import { SHELF_PIN_COLOR } from '@/components/cabinet-preview/logic/look'
import { Board, type DrawCam } from '@/lib/cabinets/draw-3d'
import { useCaptureSolid } from '@/lib/cabinets/scene-solids'
import { SHELF_PIN_EDGE_MM, ShelfPinColorContext } from '@/lib/cabinets/shelf-pins'

/**
 * One shelf pin as it is in the cabinet: a seat under the shelf, a tab down the side and a rib
 * between them. The peg is in the side's hole and does not show. Only the 3D picture has it.
 */
function ShelfPin3D({ x, y, z, toRight }: { x: number; y: number; z: number; toRight: boolean }) {
  const color = React.useContext(ShelfPinColorContext)
  const seatW = 11
  const at = (w: number) => (toRight ? x : x - w)
  useCaptureSolid({ kind: 'box', x: at(seatW), y, z: z - 5, w: seatW, h: 2.5, d: 10, color, assembly: 'detail' })
  useCaptureSolid({ kind: 'box', x: at(2.5), y, z: z - 5, w: 2.5, h: 11, d: 10, color, assembly: 'detail' })
  useCaptureSolid({ kind: 'box', x: at(7), y: y + 2.5, z: z - 1, w: 7, h: 5, d: 2, color, assembly: 'detail' })
  return null
}

type Shelf = { x: number; y: number; z: number; w: number; h: number; d: number }

/** Four pins under a movable shelf: front and back on the left side, the same on the right. */
export function ShelfPinSet3D({ box: { x, y, z, w, h, d } }: { box: Shelf }) {
  const inset = Math.min(SHELF_PIN_EDGE_MM, d / 4)
  return (
    <>
      {[x, x + w].map((side) =>
        [z + inset, z + d - inset].map((at) => <ShelfPin3D key={`${side}-${at}`} x={side} y={y + h} z={at} toRight={side === x} />),
      )}
    </>
  )
}

/** The same pins on the drawing: two marks under the front edge. */
export function ShelfPins({ box: { x, y, z, w, h, d }, cam, paperH }: { box: Shelf; cam: DrawCam; paperH: number }) {
  const mark = Math.max(8, Math.min(32, paperH * (5 / 460)))
  const pinL = mark * 1.8
  const hangL = Math.min(mark * 0.55, w * 0.05)
  const hangR = Math.min(Math.max(mark * 5.2, pinL * 2.2), w * 0.18)
  const leftX = x + hangL
  const rightX = Math.max(leftX + pinL + pinL * 1.4, x + w - pinL - hangR)
  return (
    <>
      {[leftX, rightX].map((pinX) => (
        <Board
          key={pinX}
          x={pinX}
          y={y + h}
          z={z + Math.min(6, d * 0.02)}
          w={pinL}
          h={mark * 0.85}
          d={mark * 0.85}
          color={SHELF_PIN_COLOR}
          cam={cam}
          faces={{ front: true, top: true, [pinX === leftX ? 'right' : 'left']: true }}
          strokeWidth={1.6}
          capture={false}
        />
      ))}
    </>
  )
}
