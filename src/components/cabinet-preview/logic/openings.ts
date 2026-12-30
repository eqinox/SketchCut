import type { Fittings } from '@/components/cabinet-preview/contexts'
import {
  drawerBoxRails, isSoftCloseSlide, slidingFrontSpan, stackFronts, zoneFrontBox, zoneInsetFrontBox, zoneInVanityKnee,
  type DrawerBoxRails, type InteriorLayout, type KitchenBaseParams, type StackedFront,
} from '@/lib/cabinets'
import { doorRowHingeLines, drawerFillersFor } from '@/lib/cabinets/door-hinges'
import type { DrawCam } from '@/lib/cabinets/draw-3d'
import { innerDrawerFit } from '@/lib/cabinets/fronts'

/** The drawers of this cabinet: their runners, their colours and how far back they stand. */
type DrawerHardware = {
  slideLength: number
  soft: boolean
  sideColor: string
  /** The drawer's hardboard bottom: the same as the cabinet's back (white in the coloured picture). */
  bottomColor: string
  /** How far behind the front edge of the sides inner drawer fronts sit, mm (so a handle misses the door). */
  setback: number
}

/**
 * The cabinet with the slides that go into it: inner drawers behind doors sit back and get the
 * longest one that fits, as in the parts list. Every view starts from this.
 */
export function withFittingSlides<P extends Parameters<typeof innerDrawerFit>[0] & { thickness: number }>(p: P, layout: InteriorLayout, sideD: number) {
  const { slideLength, setback } = innerDrawerFit(p, layout, sideD, p.thickness)
  return { ...p, slideLength, drawerSetback: setback }
}
export type FittedSlides = { slideLength: number; drawerSetback: number }

export function drawerHardware(
  p: FittedSlides & { slideKind: KitchenBaseParams['slideKind']; colors: { side: string } },
  bottomColor: string,
): DrawerHardware {
  return { slideLength: p.slideLength, setback: p.drawerSetback, soft: isSoftCloseSlide(p.slideKind), sideColor: p.colors.side, bottomColor }
}

/** The cabinet as its fronts and its runners see it: what they need to find their place. */
export type CabinetFrame = {
  layout: InteriorLayout
  cam: DrawCam
  W: number
  T: number
  innerFloorY: number
  /** What fronts over the sides cover, from top to bottom. */
  frontTopY: number
  frontBotY: number
  /** What fronts between the sides stand in. */
  innerTopY: number
  /** Front edge of the pages the inner fronts and the runners start from. */
  pageZ: number
  /** Behind sliding doors: an outer front covers the dividers, not the outer sides. */
  sliding?: boolean
  /** Drawers stay this much over the bottom: the lower track of the sliding doors is there. */
  clearanceBottom?: number
  /** Opening for the legs, in inner-left coordinates. Drawers there hang from the top. */
  knee?: { x0: number; x1: number } | null
  innerDrawerFronts: boolean
  innerDoors: boolean
  drawers: DrawerHardware
  /** Of the whole front of a bottle cabinet: how deep the rack behind it is. */
  rackDepth?: number
  fontScale: number
}

type Box = { x: number; y: number; w: number; h: number }

/** One opening with the doors and the drawers in it; `full` is what goes over all of them together. */
export type Opening = {
  id: string
  /** Its clear width, without the fillers beside inner drawers. */
  x: number
  w: number
  fillers: { left: number; right: number }
  /** From the board under it to the board over it. */
  clear: { y: number; h: number }
  /** What its fronts cover when they go over the sides. */
  outer: Box
  /** Its height for fronts between the sides. */
  inner: { y: number; h: number }
  /** Its drawers and its door, from the top down, each with the height of its front's top edge. The runners go by the same. */
  fronts: (StackedFront & { y: number })[]
}

/** Every opening that has a door or a drawer, first the one over the whole cabinet. */
export function openingsOf(frame: CabinetFrame, fittings: Fittings): Opening[] {
  const { layout, W, T, innerFloorY, frontTopY, frontBotY, innerTopY, clearanceBottom = 0 } = frame
  const innerW = Math.max(0, W - 2 * T)
  // Inner drawers beside a board that carries a door hinge: a filler on that side, slides on it.
  const fillers = frame.innerDrawerFronts
    ? drawerFillersFor(layout.zones, [...doorRowHingeLines(W, layout.fullDoorCount, fittings.doorHinges, 'door-full'), ...fittings.spanHingeLines], T)
    : {}
  const out: Opening[] = []
  const add = (opening: Omit<Opening, 'fronts'>, stack: Omit<Parameters<typeof stackFronts>[0], 'frontHeight'>) => {
    // They share the height between the sides only when all of them stand there.
    const betweenSides =
      (frame.innerDrawerFronts || !stack.drawerFrontHeights.some((h) => h > 0)) && (frame.innerDoors || stack.doorCount === 0)
    const { y, h } = betweenSides ? opening.inner : opening.outer
    out.push({ ...opening, fronts: stackFronts({ ...stack, frontHeight: h }).map((front) => ({ ...front, y: y + front.yFromFrontTop })) })
  }
  if (layout.fullDoorCount > 0 || layout.fullDrawerFrontHeights.length > 0) {
    const between = frame.sliding ? slidingFrontSpan({ frontX0: 0, frontX1: 0 }, innerW) : null
    add({
      id: 'full',
      x: T,
      w: innerW,
      fillers: { left: 0, right: 0 },
      clear: { y: innerTopY, h: Math.max(1, innerFloorY - innerTopY) },
      outer: { x: between ? T + between.x0 : 0, w: between ? between.x1 - between.x0 : W, y: frontTopY, h: Math.max(1, frontBotY - frontTopY) },
      inner: { y: innerTopY + layout.fasciaH, h: Math.max(1, layout.insetFrontH) },
    }, { doorCount: layout.fullDoorCount, drawerFrontHeights: layout.fullDrawerFrontHeights, clearanceBottom })
  }
  for (const zone of layout.zones) {
    if (zone.doorCount === 0 && zone.drawerFrontHeights.length === 0) continue
    const span = frame.sliding ? slidingFrontSpan(zone, innerW) : null
    const beside = fillers[zone.id] ?? { left: 0, right: 0 }
    const clearW = zone.innerW > 0 ? zone.innerW : innerW
    add({
      id: zone.id,
      x: T + zone.x0 + beside.left,
      w: clearW - beside.left - beside.right,
      fillers: beside,
      clear: { y: innerFloorY - zone.y1, h: Math.max(1, zone.innerH) },
      outer: {
        x: span ? T + span.x0 : zone.frontWidth <= 0 ? T + zone.x0 : T + zone.frontX0,
        w: span ? span.x1 - span.x0 : zone.frontWidth > 0 ? zone.frontWidth : zone.innerW > 0 ? zone.innerW : W,
        ...zoneFrontBox(zone, { innerFloorY, carcassTopY: frontTopY, carcassBotY: frontBotY, thickness: T }),
      },
      inner: zoneInsetFrontBox(zone, { innerFloorY }),
    }, {
      doorCount: zone.doorCount,
      drawerFrontHeights: zone.drawerFrontHeights,
      clearanceBottom: zone.y0 <= 0.5 ? clearanceBottom : 0,
      // For the legs: they hang from the top and the empty height stays under them.
      fromTop: zoneInVanityKnee(zone, frame.knee),
    })
  }
  return out
}

/** The upper edge of a drawer box is this much under the edge of its front. */
const BOX_UNDER_FRONT_TOP = 16

/**
 * The box behind a front in this opening, and where it stands. Its runners go by `bottom` too: both
 * halves, the one on the cabinet and the one on the drawer, or they do not meet.
 */
export function drawerBoxFor(frame: CabinetFrame, front: { y: number; h: number }, openingW: number): (DrawerBoxRails & { top: number; bottom: number }) | null {
  const { slideLength, soft } = frame.drawers
  const box = drawerBoxRails(frame.W, frame.T, front.h, slideLength, soft, openingW)
  if (!box) return null
  const top = front.y + Math.min(BOX_UNDER_FRONT_TOP, Math.max(0, front.h - box.outer.height))
  return { ...box, top, bottom: top + box.outer.height }
}

/**
 * Equal leaves in one opening.
 * The outer left hinges on the left side, the outer right on the right side.
 * Inner leaves hinge on the edge toward the middle, so they meet in pairs.
 */
export function doorLeafLayout(
  x: number,
  w: number,
  count: number,
  betweenGap: number,
): { x: number; w: number; side: 'left' | 'right' }[] {
  const n = count === 2 || count === 3 || count === 4 ? count : 1
  const gaps = n - 1
  const dw = gaps > 0 ? (w - betweenGap * gaps) / n : w
  return Array.from({ length: n }, (_, i) => {
    const side: 'left' | 'right' =
      n === 1 || i === 0 ? 'left' : i === n - 1 ? 'right' : i < n / 2 ? 'right' : 'left'
    return { x: x + i * (dw + betweenGap), w: dw, side }
  })
}

/** The columns with drawers in them. */
export function columnsWithDrawers(layout: InteriorLayout): Set<number> {
  const out = new Set<number>()
  if (layout.fullDrawerFrontHeights.length > 0) {
    layout.columns.forEach((_, i) => out.add(i))
  }
  for (const z of layout.zones) {
    if (z.drawerFrontHeights.length > 0) out.add(z.colIndex ?? 0)
  }
  return out
}
