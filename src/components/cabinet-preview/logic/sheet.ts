import { scaledDimFont } from '@/components/cabinet-preview/logic/look'
import type { InteriorLayout } from '@/lib/cabinets'
import { createDrawCam, hingeSwingPad, type DrawCam } from '@/lib/cabinets/draw-3d'

/** The widest door, and whether two doors meet in one opening. */
function hingeLeaf(layout: InteriorLayout, width: number): { leaf: number; pair: boolean } {
  const spans: { w: number; n: number }[] = []
  if (layout.fullDoorCount > 0) spans.push({ w: width, n: layout.fullDoorCount })
  for (const zone of layout.zones) {
    if (zone.doorCount > 0) spans.push({ w: zone.frontWidth > 0 ? zone.frontWidth : width, n: zone.doorCount })
  }
  if (spans.length === 0) return { leaf: width, pair: false }
  let leaf = 0
  let pair = false
  for (const s of spans) {
    const one = s.w / Math.max(1, s.n)
    if (one > leaf) leaf = one
    if (s.n >= 2) pair = true
  }
  return { leaf, pair }
}

/** The room open doors take round the cabinet. */
function viewPad(
  open: boolean,
  layout: InteriorLayout,
  width: number,
  slide: boolean,
): { left: number; right: number; bottom: number } {
  if (!open) return { left: 0, right: 0, bottom: 0 }
  if (slide) return { left: width + 80, right: width / 2 + 80, bottom: 0 }
  const swing = hingeLeaf(layout, width)
  return hingeSwingPad(swing.leaf, swing.pair)
}

/** Depth size. On top when the edge is free, otherwise outside the lower right edge. */
function depthMark(ox: number, edgeY: number, dx: number, dy: number, gap: number, width: number, covered: boolean) {
  const len = Math.hypot(dx, dy) || 1
  const rot = (Math.atan2(dy, dx) * 180) / Math.PI
  if (!covered) {
    const nx = dy / len
    const ny = -dx / len
    return {
      x: ox + dx / 2 + nx * gap,
      y: edgeY + dy / 2 + ny * gap,
      rot,
      x1: ox,
      y1: edgeY - 8,
      x2: ox + dx,
      y2: edgeY + dy - 8,
    }
  }
  const px = (-dy / len) * gap
  const py = (dx / len) * gap
  const x0 = ox + width
  return {
    x: x0 + dx / 2 + px,
    y: edgeY + dy / 2 + py,
    rot,
    x1: x0 + px * 0.3,
    y1: edgeY + py * 0.3,
    x2: x0 + dx + px * 0.3,
    y2: edgeY + dy + py * 0.3,
  }
}

/** Where the cabinet stands on the paper, with room round it for its sizes and its open doors. */
export function sheetFor({
  W,
  H,
  D,
  under = 0,
  boardAbove = 0,
  layout,
  slidingDoors = false,
  openDoors,
  marks,
  coveredTop,
  fontScale,
}: {
  W: number
  /** Height of the box, without its feet. */
  H: number
  D: number
  /** Height of the feet. */
  under?: number
  /** A board behind the cabinet that rises this high over its top: a vanity's mirror. */
  boardAbove?: number
  layout: InteriorLayout
  slidingDoors?: boolean
  openDoors: boolean
  marks: boolean
  coveredTop: boolean
  fontScale: number
}) {
  const { x: dx, y: dy } = createDrawCam({ ox: 0, oy: 0 }).depthDelta(D)
  /** The biggest letters, before the user's own scale. */
  const fontBase = Math.max(72, Math.min(W, H) * 0.13)
  const font = scaledDimFont(fontBase, fontScale)
  const doors = viewPad(openDoors, layout, W, slidingDoors)
  const ox = (marks ? font + 48 : 28) + doors.left + (boardAbove && marks ? font * 1.6 : 0)
  const padT = (marks ? font : 20) + Math.abs(dy) + (marks ? 28 : 12) + (boardAbove ? boardAbove + Math.abs(dy) + (marks ? font : 16) : 0)
  const padR = (marks ? 48 : 24) + doors.right
  const floor = padT + H + under
  const topY = floor - under - H
  const botY = floor - under
  const gap = font * 0.55
  return {
    W,
    H,
    D,
    ox,
    /** The bottom of the feet, the top and the bottom of the box. */
    floor,
    topY,
    botY,
    font,
    fontBase,
    coveredTop,
    vbW: ox + W + dx + padR,
    /** Height of the paper with this much room under the cabinet. */
    vbH: (below: number) => floor + below + doors.bottom,
    view: createDrawCam({ ox, oy: 0 }),
    /** How far the back is drawn from the front. */
    lean: { x: dx, y: dy },
    heightX: ox - gap,
    depth: depthMark(ox, coveredTop ? botY : topY, dx, dy, gap, W, coveredTop),
    /** The middle of the width's number: over the cabinet, or at this height when another stands on it. */
    across: (coveredY: number) => (coveredTop ? { x: ox + W / 2, y: coveredY } : { x: ox + W / 2 + dx, y: topY + dy - font * 0.45 }),
  }
}

export type Sheet = ReturnType<typeof sheetFor>

/** Where the number of a size that goes back into the cabinet stands: over the middle of its line. */
export function depthSizeNumber(cam: DrawCam, { x, y, z, d }: { x: number; y: number; z: number; d: number }, fontSize: number) {
  const middle = cam.proj(x, y, z + d / 2)
  return { x: middle.x, y: middle.y - fontSize * 0.35 }
}
