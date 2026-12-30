import React from 'react'
import type { SolidBox } from '@/components/cabinet-preview/logic/slides'
import { CaptureOnly } from '@/components/cabinet-preview/parts/capture'
import { Board, BOX_FACES, type DrawCam } from '@/lib/cabinets/draw-3d'
import { PullChoiceContext } from '@/lib/cabinets/pulls'

/** The front of a bottle cabinet with the rack behind it: they slide out together. */
export function BottleRack({ box, z, depth, thickness, color, cam, pulledOut, pick }: {
  /** The front. */
  box: { x: number; y: number; w: number; h: number }
  z: number
  /** Of the cabinet's sides. */
  depth: number
  thickness: number
  color: string
  cam: DrawCam
  /** On a drawing with open doors: the front stands a little in front of the cabinet. */
  pulledOut: boolean
  pick: string
}) {
  const { x, y, w, h } = box
  const pulls = React.useContext(PullChoiceContext)
  const slideId = `bottles:${pick}`
  const sku = pulls?.skuFor(slideId) ?? 'none'
  const slide = { id: slideId, travel: Math.max(60, Math.round(depth * 0.8)), soft: true }
  const rod = 6
  const left = x + thickness + 12
  const width = Math.max(rod * 3, w - 2 * thickness - 24)
  const length = Math.max(100, depth - 70)
  const z0 = z + thickness
  const steel = (bx: number, by: number, bz: number, bw: number, bh: number, bd: number): SolidBox => ({
    kind: 'box',
    x: bx,
    y: by,
    z: bz,
    w: bw,
    h: bh,
    d: bd,
    color: '#c9ccd1',
    metal: true,
    slide,
    piece: 'bottle-rack',
  })
  const wires: SolidBox[] = []
  const shelves = [y + h - 70, y + h * 0.5]
  for (const at of shelves) {
    // The floor of the basket, and a rail that keeps the bottles from falling.
    for (const level of [at, at - 80]) {
      wires.push(steel(left, level, z0, rod, rod, length), steel(left + width - rod, level, z0, rod, rod, length))
      wires.push(steel(left, level, z0, width, rod, rod), steel(left, level, z0 + length - rod, width, rod, rod))
    }
    wires.push(steel(left + width / 2 - rod / 2, at, z0, rod, rod, length))
    for (let step = 1; step <= 3; step++) wires.push(steel(left, at, z0 + (length * step) / 4, width, rod, rod))
    for (const bx of [left, left + width - rod]) wires.push(steel(bx, at - 80, z0 + length - rod, rod, 80, rod))
  }
  // The upright frame behind the front carries both baskets.
  const top = shelves[1]! - 80
  for (const bx of [left, left + width - rod]) wires.push(steel(bx, top, z0, rod, shelves[0]! - top, rod))
  return (
    <>
      <Board
        {...box}
        z={pulledOut ? z - 120 : z}
        d={thickness}
        color={color}
        cam={cam}
        faces={BOX_FACES}
        opacity={0.92}
        slide={slide}
        pull={sku === 'none' ? undefined : { key: slideId, sku, upright: true }}
        pick={pick}
      />
      {wires.map((wire, index) => (
        <CaptureOnly key={`${slideId}-${index}`} solid={wire} />
      ))}
    </>
  )
}
