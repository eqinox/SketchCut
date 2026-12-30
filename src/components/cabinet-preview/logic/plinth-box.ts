import { withoutPlinth } from '@/components/cabinet-preview/logic/carcass'
import { scaledDimFont } from '@/components/cabinet-preview/logic/look'
import { drawerHardware, withFittingSlides, type CabinetFrame } from '@/components/cabinet-preview/logic/openings'
import { sheetFor } from '@/components/cabinet-preview/logic/sheet'
import type { ViewProps } from '@/components/cabinet-preview/props'
import {
  layoutSlidingDoors, measureNightstand, parseVanityParams, SLIDING_DRAWER_FROM_BOTTOM_MM, VANITY_MIRROR_BOARD_MM,
  vanityBackSpans, vanityOpening, type NightstandParams,
} from '@/lib/cabinets'
import { cabinetInterior, plinthParams, topBetweenSides } from '@/lib/cabinets/interior'

/** A vanity's opening for the legs, and the cupboards beside it: each is its own box. */
function legOpening(params: Record<string, unknown>) {
  const p = parseVanityParams(params)
  const opening = vanityOpening(p)
  if (!opening || opening.error) return null
  return {
    x: p.thickness + opening.x0,
    w: opening.knee,
    cupboards: opening.pedestals.map(({ x, w }) => ({ x, w })),
    backs: vanityBackSpans(p, opening),
    /** Height of the board at the back of the opening. */
    boardH: p.backRailHeight ?? 280,
    /** The first pages, beside the opening, are sides of the cupboards and reach the floor. */
    pagesToFloor: opening.dividers.length,
  }
}

/** A cabinet on a plinth, on legs or straight on the floor: its sizes and what is in it. */
export function plinthBox(typeId: string, params: Record<string, unknown>) {
  const topInner = topBetweenSides(typeId, params)
  const filled = plinthParams(typeId, params)
  const p: NightstandParams = typeId === 'box' ? withoutPlinth(filled) : filled
  const m = measureNightstand(p, topInner)
  const layout = cabinetInterior(typeId, p, { innerH: m.innerH, innerW: m.innerW, box: m })
  return {
    typeId,
    p: withFittingSlides(p, layout, m.partitionD),
    m,
    layout,
    topInner,
    knee: typeId === 'vanity' ? legOpening(params) : null,
    /** The leaves of the sliding doors. */
    leaves:
      m.sliding && p.doorCount === 2
        ? layoutSlidingDoors({ innerW: m.innerW, innerH: m.innerH, thickness: p.thickness, partitions: layout.partitions, edges: p.slidingEdges })
        : [],
    slidingDoors: m.sliding && p.doorCount === 2,
  }
}

/** The same cabinet on the paper: where each of its boards begins. */
export function placePlinthBox(box: ReturnType<typeof plinthBox>, view: ViewProps, paper: { marks: boolean; coveredTop: boolean }) {
  const { p, m, layout, knee, slidingDoors } = box
  const { thickness: T, width: W } = p
  const sheet = sheetFor({
    W, H: p.height, D: p.depth, layout, slidingDoors, openDoors: view.openDoors, fontScale: p.dimFontScale,
    boardAbove: knee ? VANITY_MIRROR_BOARD_MM : 0,
    ...paper,
  })
  const { topY, floor, fontBase, view: cam } = sheet
  const small = Math.max(40, fontBase * 0.55)
  const tall = p.height >= 1800
  /** The front and the back edge of the sides. */
  const zSide = m.frontOverhang
  const zBack = zSide + m.sideD
  const zPage = zBack - m.partitionD
  /** The top of the sides, and the underside of a board over or between them. */
  const sideY = m.coveringTop ? topY + T : topY
  const innerTopY = m.hasTopPanel ? topY + T : topY
  const bottomY = floor - m.supportH - T
  const frame: CabinetFrame = {
    layout, cam, W, T,
    innerFloorY: bottomY,
    // Behind sliding doors the fronts go from the top to the bottom board, not over them.
    frontTopY: m.sliding ? innerTopY : sideY,
    frontBotY: m.frontCoversBottom && !m.sliding ? floor - m.supportH : bottomY,
    innerTopY,
    pageZ: m.sliding ? zPage : zSide,
    sliding: m.sliding,
    clearanceBottom: m.sliding ? SLIDING_DRAWER_FROM_BOTTOM_MM : 0,
    knee: knee && { x0: knee.x - T, x1: knee.x - T + knee.w },
    innerDrawerFronts: p.innerDrawerFronts === true,
    innerDoors: p.innerDoors === true,
    drawers: drawerHardware(p, view.backColor),
    fontScale: p.dimFontScale,
  }
  return {
    ...box,
    T,
    W,
    sheet,
    cam,
    /** Letters of the inner sizes, and of the size of the plinth or the legs. */
    small: scaledDimFont(small, p.dimFontScale),
    baseFont: scaledDimFont(Math.max(30, Math.min(tall ? 46 : 48, small * 0.58)), p.dimFontScale),
    tall,
    zSide,
    zBack,
    zPage,
    zShelf: zBack - m.shelfD,
    /** What stands or slides between the sides begins at this depth. */
    pageZ: frame.pageZ,
    sideY,
    innerTopY,
    innerH: Math.max(T, bottomY - innerTopY),
    bottomY,
    frame,
    /** Height of the board at the back of a vanity's opening. */
    kneeBoardH: knee ? Math.min(knee.boardH, Math.max(T, m.sideH)) : 0,
  }
}

export type PlacedPlinthBox = ReturnType<typeof placePlinthBox>
