import type { ReactNode } from 'react'
import { useFittings, usePicture } from '@/components/cabinet-preview/contexts'
import { frontsInOrder, type LaidFront } from '@/components/cabinet-preview/logic/drawing-order'
import { FRONT_FILL, scaledDimFont } from '@/components/cabinet-preview/logic/look'
import { doorLeafLayout, openingsOf, type CabinetFrame } from '@/components/cabinet-preview/logic/openings'
import { BottleRack } from '@/components/cabinet-preview/parts/BottleRack'
import { DoorLeaf } from '@/components/cabinet-preview/parts/DoorLeaf'
import { DrawerFront } from '@/components/cabinet-preview/parts/DrawerFront'
import { DOOR_GAP_X, DRAWER_DOOR_GAP, INNER_DRAWER_GAP_X, INNER_DRAWER_SIDE_GAP_EACH } from '@/lib/cabinets'
import { DimText } from '@/lib/cabinets/draw-3d'
import { formatMm } from '@/lib/utils'

/** The doors and the drawer fronts, with their heights when an opening has more than one. */
export function FrontsOnCabinet({ frame, layer, zoneId, openDoors, color }: {
  frame: CabinetFrame
  /** The ones between the sides, or the ones that go over them. */
  layer: 'inset' | 'overlay'
  /** Only the fronts in this opening; `full` is what covers the whole cabinet. */
  zoneId?: string
  /** Stand the doors beside the cabinet so the inside stays visible. */
  openDoors: boolean
  color?: string
}) {
  const { marks, model, hideDoors } = usePicture()
  const fittings = useFittings()
  const { cam, T, pageZ, innerDrawerFronts, innerDoors, rackDepth } = frame
  const inset = layer === 'inset'
  const fill = color || FRONT_FILL
  const laid: LaidFront[] = []
  const labels: ReactNode[] = []
  const writeHeight = (key: string, { x, y, w, h }: { x: number; y: number; w: number; h: number }) => {
    if (!marks || !(h > 24 && w > 40)) return
    const at = cam.proj(x + w / 2, y + h / 2, 0)
    const fontSize = scaledDimFont(Math.max(22, Math.min(h * 0.28, w * 0.14, 52)), frame.fontScale)
    labels.push(<DimText key={key} x={at.x} y={at.y} label={formatMm(h)} fontSize={fontSize} rotate={-90} />)
  }

  for (const opening of openingsOf(frame, fittings)) {
    if (zoneId && opening.id !== zoneId) continue
    const across = inset
      ? { x: opening.x + INNER_DRAWER_SIDE_GAP_EACH, w: Math.max(0, opening.w - INNER_DRAWER_GAP_X) }
      : { x: opening.outer.x, w: opening.outer.w }
    for (const front of opening.fronts) {
      const box = { ...across, y: front.y, h: front.height }
      if (front.kind === 'drawer') {
        if (innerDrawerFronts !== inset) continue
        const key = `${opening.id}-${front.index}`
        // Behind sliding doors the outer fronts stand on the edge of the dividers.
        const z = inset ? pageZ + frame.drawers.setback : frame.sliding ? pageZ - T : 0
        laid.push({
          ...box,
          node: <DrawerFront key={`df-${key}`} frame={frame} box={box} z={z} opening={opening} index={front.index} color={fill} />,
        })
        if (opening.fronts.length > 1) writeHeight(`df-${key}-h`, box)
        continue
      }
      if (hideDoors || !front.doorCount || !(box.h > 4) || innerDoors !== inset) continue
      const doorKey = `door-${opening.id}`
      // An inner door stands on the edge of the sides, also when a drawer front beside it covers them.
      const z = inset ? pageZ : 0
      if (rackDepth && (openDoors || model)) {
        laid.push({
          ...box,
          node: <BottleRack key={doorKey} box={box} z={z} depth={rackDepth} thickness={T} color={fill} cam={cam} pulledOut={!model} pick={doorKey} />,
        })
        continue
      }
      const leaves = doorLeafLayout(box.x, box.w, front.doorCount, inset ? DRAWER_DOOR_GAP : DOOR_GAP_X)
      leaves.forEach((leaf, i) => {
        const id = leaves.length === 1 ? doorKey : `${doorKey}-${i}`
        const leafBox = { ...box, x: leaf.x, w: leaf.w }
        laid.push({
          ...leafBox,
          node: <DoorLeaf key={id} id={id} box={leafBox} z={z} side={leaf.side} inset={inset} hinged={openDoors || model} thickness={T} color={fill} cam={cam} />,
        })
        if (opening.fronts.length > 1 && !openDoors && !model) writeHeight(`${id}-h`, leafBox)
      })
    }
  }

  // Open doors stand beside the cabinet, each in its own place.
  return <>{openDoors ? laid.map((front) => front.node) : frontsInOrder(laid)}{labels}</>
}
