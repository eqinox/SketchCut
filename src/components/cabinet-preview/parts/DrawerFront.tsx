import React from 'react'
import { DRAWER_BOTTOM_MM } from '@/components/cabinet-preview/logic/drawers'
import { drawerBoxFor, type CabinetFrame, type Opening } from '@/components/cabinet-preview/logic/openings'
import { slideDrawerParts, type SolidBox } from '@/components/cabinet-preview/logic/slides'
import { CaptureOnly } from '@/components/cabinet-preview/parts/capture'
import { HARDBOARD_RAW_COLOR } from '@/lib/cabinets'
import { Board, BOX_FACES } from '@/lib/cabinets/draw-3d'
import { EdgeBandsContext, type EdgeBand } from '@/lib/cabinets/edge-bands'
import { PullChoiceContext } from '@/lib/cabinets/pulls'
import { edgeSideThickness } from '@/lib/cabinets/types'

/** Front plus the four rails. The rails are only in the 3D picture; the runners stay on the cabinet. */
export function DrawerFront({ frame, box: front, z, opening, index, color }: {
  frame: CabinetFrame
  box: { x: number; y: number; w: number; h: number }
  z: number
  opening: Opening
  /** Which drawer of the opening it is, from the top. */
  index: number
  color: string
}) {
  const pulls = React.useContext(PullChoiceContext)
  const edgePanels = React.useContext(EdgeBandsContext)
  const { T, drawers } = frame
  const slideId = `drawer:${opening.id}:${index}`
  const sku = pulls?.skuFor(slideId) ?? 'none'
  const box = drawerBoxFor(frame, front, opening.w)
  const reach = box ? Math.min(drawers.slideLength, box.outer.width) : drawers.slideLength
  // Stops with the box still on the runner. Closed (0) is the drawn front, not a generic plane.
  // Soft-closing slides pull the drawer in slowly at the end; roller ones let it run shut.
  const slide = { id: slideId, travel: Math.max(60, Math.round(reach * 0.86)), soft: drawers.soft }
  const parts: SolidBox[] = []
  if (box) {
    const z0 = z + T
    const left = opening.x + box.sideGapEach
    const { width: depth, height: sideH } = box.outer
    const { width: innerW, height: innerH } = box.inner
    const yBot = box.bottom
    // „Кант“ in 3D: the rails are edged on their top long side, as the pieces say.
    const rail = (role: 'drawer-side' | 'drawer-back', at: Pick<SolidBox, 'x' | 'y' | 'z' | 'w' | 'h' | 'd'>): SolidBox => {
      const edges = edgePanels?.find((panel) => panel.role === role)?.edges
      const bands: EdgeBand[] | undefined = edges?.top ? [{ face: 'y0', kind: edgeSideThickness(edges, 'top') }] : undefined
      return { kind: 'box', ...at, color: drawers.sideColor, slide, ...(bands ? { bands } : {}) }
    }
    const side = { y: box.top, z: z0, w: T, h: sideH, d: depth }
    const between = { x: left + T, y: yBot - innerH, w: innerW, h: innerH, d: T }
    const runner = { soft: drawers.soft, yBot, z: z0, length: depth }
    parts.push(
      rail('drawer-side', { ...side, x: left }),
      rail('drawer-side', { ...side, x: left + box.drawerOuterW - T }),
      rail('drawer-back', { ...between, z: z0 }),
      rail('drawer-back', { ...between, z: z0 + depth - T }),
      // The hardboard bottom, nailed on from below over the whole box (as in the assembly film).
      // White on top, the bare fibre underneath, as the sheet is nailed on.
      {
        kind: 'box', x: left, y: yBot, z: z0, w: box.drawerOuterW, h: DRAWER_BOTTOM_MM, d: depth,
        color: drawers.bottomColor, rearColor: HARDBOARD_RAW_COLOR, slide, assembly: 'detail',
      },
      // The drawer half of each slide.
      ...slideDrawerParts({ ...runner, sideX: opening.x, inward: 1 }, box.sideGapEach, T, slide),
      ...slideDrawerParts({ ...runner, sideX: opening.x + opening.w, inward: -1 }, box.sideGapEach, T, slide),
    )
  }
  return (
    <>
      <Board
        {...front}
        z={z}
        d={T}
        color={color}
        cam={frame.cam}
        faces={BOX_FACES}
        opacity={0.92}
        slide={slide}
        pull={sku === 'none' ? undefined : { key: slideId, sku }}
        pick={`drawer-front-${opening.id}-${index}`}
      />
      {parts.map((part, at) => (
        <CaptureOnly key={at} solid={part} />
      ))}
    </>
  )
}
