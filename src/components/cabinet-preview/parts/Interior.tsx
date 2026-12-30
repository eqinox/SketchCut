import React from 'react'
import { usePicture } from '@/components/cabinet-preview/contexts'
import { railPlace } from '@/components/cabinet-preview/logic/clothes-rails'
import { inDrawingOrder, type PlacedPiece } from '@/components/cabinet-preview/logic/drawing-order'
import { CLOTHES_RAIL_COLOR } from '@/components/cabinet-preview/logic/look'
import type { CabinetFrame } from '@/components/cabinet-preview/logic/openings'
import { DrawerSlidesOnCabinet } from '@/components/cabinet-preview/parts/DrawerSlides'
import { FrontsOnCabinet } from '@/components/cabinet-preview/parts/Fronts'
import { PanelHoleMark } from '@/components/cabinet-preview/parts/Holes'
import { ShelfPins, ShelfPinSet3D } from '@/components/cabinet-preview/parts/ShelfPins'
import { CLOTHES_RAIL_SECTION_MM, fixedShelfBoards, type InteriorLayout, type PanelHole } from '@/lib/cabinets'
import { BETWEEN_FACES, Board, BOX_FACES, ClothesRailBar } from '@/lib/cabinets/draw-3d'

type Zone = InteriorLayout['zones'][number]
type Depth = { z: number; d: number }
type Inside = {
  frame: CabinetFrame
  /** How deep the fixed shelves and the pages are. They begin at the frame's `pageZ`. */
  depth: number
  /** Where the movable shelves stand. */
  movable: Depth
  shelfHole?: PanelHole
  colors: { shelf: string; side: string }
}

/**
 * Everything between the sides: pages, fixed shelves, the pages that end at a shelf or stand on it,
 * and what is in each opening. One place decides the order for every cabinet, so a new
 * arrangement needs nothing said about what covers what.
 */
export function InteriorInOrder({ page: pageAt, others = [], runnersTo, fronts, paperH, ...inside }: Inside & {
  /** Where a page from the bottom to the top of the cabinet stands. */
  page: (specIndex: number) => { y: number; h: number } & Depth
  /** Boards of this cabinet that stand among them: rails, bottoms of a vanity's cupboards. */
  others?: PlacedPiece[]
  /** Where the runners of the drawers end: at the hardboard. */
  runnersTo: number
  /** The fronts between the sides. */
  fronts: { openDoors: boolean; color?: string } | null
  /** Height of the paper: the marks of the shelf pins go by it. */
  paperH: number
}) {
  const { frame, depth, shelfHole, colors } = inside
  const { layout, cam, T, innerFloorY, pageZ: z } = frame
  if (layout.columns.length === 0) return null

  const page = (key: string, specIndex: number, x: number, at: { y: number; h: number } & Depth): PlacedPiece => {
    const box = { x: T + x, w: T, ...at }
    return { key, ...box, node: <Board {...box} color={colors.side} pick={`divider-${specIndex}`} cam={cam} faces={BOX_FACES} /> }
  }
  const pieces: PlacedPiece[] = [
    ...layout.partitions
      .filter((part) => part.riseMm == null)
      .map((part) => page(`divider-${part.specIndex}`, part.specIndex, part.xLeft, pageAt(part.specIndex))),
    ...layout.partialPartitions.map((part) =>
      page(`partial-${part.specIndex}-${Math.round(part.y0 ?? 0)}`, part.specIndex, part.xLeft, {
        y: innerFloorY - (part.y0 ?? 0) - part.height,
        z,
        h: part.height,
        d: depth,
      }),
    ),
    // The same height in every column: a board in each of them.
    ...layout.shelves.flatMap((shelf) =>
      fixedShelfBoards(shelf, layout.columns).map((span): PlacedPiece => {
        const box = { x: T + span.x0, y: innerFloorY - shelf.yTop, z, w: span.x1 - span.x0, h: T, d: depth }
        return {
          key: `shelf-${shelf.specIndex}-${Math.round(span.x0)}`,
          ...box,
          node: (
            <>
              <Board {...box} color={colors.shelf} pick={`shelf-${shelf.specIndex}`} cam={cam} faces={BETWEEN_FACES} />
              {shelfHole && <PanelHoleMark {...box} hole={shelfHole} cam={cam} />}
            </>
          ),
        }
      }),
    ),
    // The runners first, so the shelves and rails over them are drawn on top and hide what goes
    // behind them, as on a real cabinet; then the fronts.
    ...layout.zones.map((zone) => ({
      key: `zone-${zone.id}`,
      x: T + zone.x0,
      y: innerFloorY - zone.y1,
      z,
      w: zone.x1 - zone.x0,
      h: zone.y1 - zone.y0,
      d: depth,
      node: (
        <>
          <DrawerSlidesOnCabinet frame={frame} backZ={runnersTo} zoneId={zone.id} />
          <ClothesRails zone={zone} frame={frame} depth={depth} />
          <MovableShelves {...inside} zone={zone} paperH={paperH} />
          {fronts && <FrontsOnCabinet frame={frame} layer="inset" zoneId={zone.id} {...fronts} />}
        </>
      ),
    })),
    ...others,
  ]
  return (
    <>
      <DrawerSlidesOnCabinet frame={frame} backZ={runnersTo} zoneId="full" />
      {inDrawingOrder(pieces).map((piece) => (
        <React.Fragment key={piece.key}>{piece.node}</React.Fragment>
      ))}
      {fronts && <FrontsOnCabinet frame={frame} layer="inset" zoneId="full" {...fronts} />}
    </>
  )
}

/**
 * The clothes rails of a compartment. They hang under a shelf, further back than its front edge,
 * so they are drawn before the shelves: the shelf above covers them, as it does in the cabinet.
 */
function ClothesRails({ zone, frame, depth }: { zone: Zone; frame: CabinetFrame; depth: number }) {
  const { model } = usePicture()
  const { cam, T, innerFloorY } = frame
  return (
    <g>
      {zone.rails.map((rail, index) => {
        const { z, drop } = railPlace(frame, depth, model, rail)
        return (
          <ClothesRailBar
            key={index}
            x={T + zone.x0}
            y={innerFloorY - rail.yTop + drop}
            w={zone.innerW}
            h={CLOTHES_RAIL_SECTION_MM}
            d={CLOTHES_RAIL_SECTION_MM}
            z0={z}
            z1={z}
            color={CLOTHES_RAIL_COLOR}
            cam={cam}
          />
        )
      })}
    </g>
  )
}

/** From the bottom up: a shelf hides the back of the one under it. */
function MovableShelves({ zone, frame, movable, shelfHole, colors, paperH }: Inside & { zone: Zone; paperH: number }) {
  const { marks } = usePicture()
  const { cam, T, innerFloorY } = frame
  const fromBottom = [...zone.movable.entries()].sort((a, b) => a[1].yBottom - b[1].yBottom)
  return fromBottom.map(([index, shelf]) => {
    const box = { x: T + zone.x0, y: innerFloorY - (zone.y0 + shelf.yBottom) - T, w: zone.innerW, h: T, ...movable }
    return (
      <g key={index}>
        <Board {...box} color={colors.shelf} pick={`shelf-${zone.id}-${index}`} cam={cam} faces={BETWEEN_FACES} />
        <ShelfPinSet3D box={box} />
        {marks && <ShelfPins box={box} cam={cam} paperH={paperH} />}
        {shelfHole && <PanelHoleMark {...box} hole={shelfHole} cam={cam} />}
      </g>
    )
  })
}
