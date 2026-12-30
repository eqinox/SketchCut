import { boardFront, heightDimEnd, heightNumberBox, openingBoards, placeHeightDims, reachBoards, rightmost, type HeightDim, type HeightDimDepths, type PagePlace, type RailPlace } from '@/components/cabinet-preview/logic/height-dims'
import { dimLabelBox, fitLabelX, type DimBox } from '@/components/cabinet-preview/logic/number-boxes'
import { leftoverPartitionSpans, openingWidthSpans, remainingHeightSpans, subBayRows, type WidthSpan } from '@/components/cabinet-preview/logic/open-spans'
import type { CabinetFrame } from '@/components/cabinet-preview/logic/openings'
import type { Sheet } from '@/components/cabinet-preview/logic/sheet'
import { placeWidthDims, widthDimInsideY, widthDimPad, type WidthDim } from '@/components/cabinet-preview/logic/width-dims'
import { formatMm } from '@/lib/utils'

/** A row of widths and the board their thin lines come down to, when they stand over one. */
export type WidthRow = { key: string; dims: WidthDim[]; footY?: number }

/** The sizes inside a cabinet and where their numbers go, so that none sits on another. */
export function insideDims({
  sheet,
  frame,
  innerH,
  fontSize,
  depths,
  railAt,
  page,
  openings,
  openingWidths = true,
  doorWidths = [],
  widthOf = (span) => span.offsetMm,
  rows = false,
  floorTrack = 0,
  written = [],
  bottomNumber,
}: {
  sheet: Sheet
  frame: CabinetFrame
  /** Up to the board at the top. */
  innerH: number
  fontSize: number
  depths: HeightDimDepths
  /** Where the clothes rails are drawn. */
  railAt: RailPlace
  /** The same that the pages are drawn by. */
  page: PagePlace
  /** Write the openings' own sizes too, not only what is left under the fixed shelves. */
  openings: boolean
  /** Without it their widths are written somewhere else: on the rails at the top. */
  openingWidths?: boolean
  /** Of the sliding doors. */
  doorWidths?: WidthSpan[]
  /** The width that is written for a span. */
  widthOf?: (span: WidthSpan) => number
  /** Also the widths of the openings that short dividers make, each row under its shelf. */
  rows?: boolean
  /** A track on the floor this high: the widths stand over it. */
  floorTrack?: number
  /** Numbers that are already on the paper. */
  written?: DimBox[]
  /** The bottom's own number: it moves aside when another is there. */
  bottomNumber?: { x: number; y: number; label: string }
}) {
  const { view: cam, floor, topY } = sheet
  const { layout, T, innerFloorY } = frame
  const heights = placeHeightDims({ layout, innerFloorY, T, fontSize, cam, innerH, depths, railAt, page })
  const told = heights.map(({ opening, y0, y1 }) => ({ ...opening, startY: innerFloorY - Math.max(y0, y1), endY: innerFloorY - Math.min(y0, y1) }))
  const gaps = remainingHeightSpans(layout, innerH, openings, told).map((span, index): HeightDim => {
    const [y0, y1] = [innerFloorY - span.startY, innerFloorY - span.endY]
    const boards = openingBoards(layout, depths, T, innerH, span.zone)
    // As far back as the board of the two that stands further in, so the line touches both.
    const z = Math.max(...[span.startY, span.endY].map((y) => boardFront(y, boards, depths)))
    const { x0, x1 } = span.zone
    const x = T + (x0 + Math.max(x0 + 2, rightmost(x1, z, depths, cam))) / 2
    const { yz0, yz1 } = reachBoards({ y0: span.startY, y1: span.endY, z }, boards, depths)
    return { id: `open-${index}`, label: formatMm(span.offsetMm), font: fontSize, opening: { x0, x1 }, x, y0, y1, z, a: heightDimEnd(cam, x, y0, z, yz0), b: heightDimEnd(cam, x, y1, z, yz1) }
  })
  const obstacles = [...heights.map(heightNumberBox), ...gaps.map(heightNumberBox), ...written]
  let bottomX = bottomNumber?.x ?? 0
  if (bottomNumber) {
    const { x, y, label } = bottomNumber
    bottomX = fitLabelX(x, y, label, fontSize, obstacles, x - fontSize * 2.6, x + fontSize * 0.8) ?? x
    obstacles.push(dimLabelBox(bottomX, y, label, fontSize, false))
  }

  // A page may stand further in than the sides (behind sliding doors): a width that reaches it ends at its own edge.
  const pages = [...layout.partitions, ...layout.partialPartitions]
  const faceZ = (x: number) => (pages.some((part) => x >= part.xLeft - 0.51 && x <= part.xRight + 0.51) ? depths.fixed : depths.front)
  const common = { cam, innerLeft: T, z: depths.front, faceZ, fontSize, obstacles }
  const spans = [
    ...(openingWidths ? leftoverPartitionSpans(layout.partitions, layout.columns) : []),
    ...(openings && openingWidths ? openingWidthSpans(layout.partitions, layout.columns) : []),
    ...doorWidths,
  ]
  const { places, outsideRows } = placeWidthDims({
    ...common,
    partitions: layout.partitions.map((part) => ({ ...part, offsetMm: widthOf(part) })),
    leftovers: spans.map((span) => ({ ...span, offsetMm: widthOf(span) })),
    insideY: widthDimInsideY(innerFloorY, fontSize, floorTrack),
    outsideY: floor + Math.max(28, fontSize * 0.45),
    // Not over a page that ends lower, under a shelf.
    between: { top: Math.max(topY + T, ...layout.partitions.map((part) => (part.riseMm == null ? -Infinity : innerFloorY - part.riseMm))), bottom: innerFloorY },
  })
  // Just under the board above the short dividers: how wide each small opening is, so the
  // dividers that carry the drawer slides can be set out from the sides.
  const subBays = (rows ? subBayRows(layout) : []).map((row): WidthRow => {
    // In a low opening it stays between its two boards.
    const y = innerFloorY - Math.max(row.y1 - fontSize * 1.05, (row.y0 + row.y1) / 2)
    return { key: `sub-${row.y1}`, dims: placeWidthDims({ ...common, partitions: [], leftovers: row.spans, insideY: y, between: { top: innerFloorY - row.y1, bottom: innerFloorY - row.y0 } }).places }
  })
  return {
    cam,
    fontSize,
    heights,
    gaps,
    widths: [{ key: 'widths', footY: innerFloorY, dims: places }, ...subBays] satisfies WidthRow[],
    /** The room the widths take under the cabinet. */
    rowsBelow: outsideRows > 0 ? widthDimPad(fontSize, outsideRows) : 0,
    bottomX,
  }
}
