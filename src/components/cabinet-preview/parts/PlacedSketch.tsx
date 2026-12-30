import React, { type ReactNode } from 'react'
import { ApplianceSolids } from '@/components/ApplianceSolid'
import { DrawFrameContext, useFittings } from '@/components/cabinet-preview/contexts'
import type { CabinetFrame } from '@/components/cabinet-preview/logic/openings'
import type { Sheet } from '@/components/cabinet-preview/logic/sheet'
import { InsideNames } from '@/components/cabinet-preview/parts/InsideNames'
import type { InteriorLayout } from '@/lib/cabinets'
import { SketchSvg } from '@/lib/cabinets/draw-3d'
import { DrawPlaceContext } from '@/lib/cabinets/scene-solids'

/** How high the drawing is on the screen, and how wide on a phone, px. */
const SHOWN_H = 460
const PHONE_W = 360
/** The letters of a name on a phone, px. The same on every cabinet, however large its paper is. */
const NAME_PX = 13

/** The paper with the cabinet on it. It tells a larger drawing where on it the cabinet stands. */
export function PlacedSketch({ sheet, frame, below, feet = 0, frontZ = 0, label = '3D изглед отпред', appliances, children }: {
  sheet: Sheet
  frame: CabinetFrame
  /** Room under the cabinet, mm. */
  below: number
  /** Height of the drawn feet that stand under the box. */
  feet?: number
  /** How far behind the doors the front edge of the sides is. */
  frontZ?: number
  label?: string
  /** Where the appliances in the openings stand. */
  appliances: { layout: InteriorLayout; floor: number; front: number; depth: number }
  children: ReactNode
}) {
  const report = React.useContext(DrawFrameContext)
  const place = React.useContext(DrawPlaceContext)
  const { appliances: own } = useFittings()
  const { ox, topY, W, H, vbW } = sheet
  const vbH = sheet.vbH(below)
  const { x: frontDx, y: frontDy } = sheet.view.depthDelta(frontZ)
  React.useLayoutEffect(() => {
    report?.({ ox, top: topY, w: W, h: H, feet, vbW, vbH, frontDx, frontDy })
  }, [report, ox, topY, W, H, feet, vbW, vbH, frontDx, frontDy])
  return (
    <DrawPlaceContext.Provider value={{ x: place.x, y: place.y, localLeft: 0, localTop: topY }}>
      <SketchSvg vbW={vbW} vbH={vbH} height={SHOWN_H} label={label}>
        {children}
        <InsideNames frame={frame} fontSize={NAME_PX * Math.max(vbW / PHONE_W, vbH / SHOWN_H)} />
        {own && <ApplianceSolids typeId={own.typeId} params={own.params} {...appliances} />}
      </SketchSvg>
    </DrawPlaceContext.Provider>
  )
}
