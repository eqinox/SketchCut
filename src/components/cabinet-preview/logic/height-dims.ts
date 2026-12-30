import { dimLabelBox, type DimBox } from '@/components/cabinet-preview/logic/number-boxes'
import { columnsWithDrawers } from '@/components/cabinet-preview/logic/openings'
import { writeOnce } from '@/components/cabinet-preview/logic/once'
import { fixedShelfBoards, type InteriorLayout } from '@/lib/cabinets'
import type { DrawCam, DrawPt } from '@/lib/cabinets/draw-3d'
import { formatMm } from '@/lib/utils'

export function shelfMeasureEndY(s: { toFace?: 'top' | 'bottom'; yTop: number; yBottom: number; endY: number }) {
  return s.toFace === 'top' ? s.yTop : s.toFace === 'bottom' ? s.yBottom : s.endY
}

function heightRangesOverlap(a0: number, a1: number, b0: number, b1: number, clearMm = 100): boolean {
  const A0 = Math.min(a0, a1)
  const A1 = Math.max(a0, a1)
  const B0 = Math.min(b0, b1)
  const B1 = Math.max(b0, b1)
  return Math.min(A1, B1) - Math.max(A0, B0) >= -clearMm
}

type HeightDimPlace = {
  id: string
  col: number
  /** The opening it stands in, from the inner left side. */
  x0: number
  x1: number
  y0: number
  y1: number
  offsetMm: number
  /** The board whose own height this is. */
  of?: string
  /** How far back the line stands: at the front edge of what it measures. Both ends, so it is upright. */
  z: number
  /**
   * Depth whose height an end takes, when the board it reaches starts further forward or further
   * back than the line: the size ends at the edge that is seen.
   */
  yz0?: number
  yz1?: number
  /** The rod at its upper end is this much lower on the paper: under the track of the sliding doors. */
  drop?: number
  inside?: boolean
}

/** How far back the front edges of the boards inside stand. */
export type HeightDimDepths = {
  /** Front of the sides. */
  front: number
  bottom: number
  /** Fixed shelves and dividers. */
  fixed: number
  /** Movable shelves. */
  shelf: number
  /** Front of what closes the cabinet at the top. */
  top: number
  /** Nothing closes it: no top board and no rails there. */
  openTop?: boolean
}

/** Where one end of a height size is drawn: on its line, at the height of the board it reaches. */
export function heightDimEnd(cam: DrawCam, x: number, y: number, z: number, yz?: number) {
  const at = cam.proj(x, y, z)
  return yz == null ? at : { x: at.x, y: cam.proj(x, y, yz).y }
}

/** Where a clothes rail is drawn. */
export type RailPlace = (rail: InteriorLayout['zones'][number]['rails'][number]) => { z: number; drop: number }

/** A middle shelf is stored with offset 0 so it stays centered. The line shows the real gap. */
function fixedShelfDimMm(s: InteriorLayout['shelves'][number]): number {
  if (s.from !== 'middle') return s.offsetMm
  return Math.abs(shelfMeasureEndY(s) - s.startY)
}

/** A board of an opening: its two faces from the inner floor, and how far back its front edge is. */
type OpeningBoard = { y0: number; y1: number; front: number }

/** The boards a height can reach: the bottom, the top, the fixed shelves, and in an opening its movable ones. */
export function openingBoards(layout: InteriorLayout, at: HeightDimDepths, T: number, innerH: number, zone?: InteriorLayout['zones'][number]): OpeningBoard[] {
  return [
    { y0: -T, y1: 0, front: at.bottom },
    { y0: innerH, y1: innerH + T, front: at.top },
    ...(zone?.movable ?? []).map((shelf) => ({ y0: zone!.y0 + shelf.yBottom, y1: zone!.y0 + shelf.yTop, front: at.shelf })),
    ...layout.shelves.map((shelf) => ({ y0: shelf.yBottom, y1: shelf.yTop, front: at.fixed })),
  ]
}

const sameHeight = (a: number, b: number) => Math.abs(a - b) < 0.5

/** Front of the board with a face at this height. */
export function boardFront(y: number, boards: readonly OpeningBoard[], at: HeightDimDepths): number {
  return boards.find((board) => sameHeight(board.y0, y) || sameHeight(board.y1, y))?.front ?? at.fixed
}

/** The two ends of a height are at the boards they reach: over a board on its top, else at its front edge. */
export function reachBoards({ y0, y1, z }: { y0: number; y1: number; z: number }, boards: readonly OpeningBoard[], at: HeightDimDepths): { yz0: number; yz1: number } {
  const reach = (y: number, other: number) => {
    const front = boardFront(y, boards, at)
    const onTop = y < other && !boards.some((board) => sameHeight(board.y0, y))
    return onTop ? Math.max(front, z) : front
  }
  return { yz0: reach(y0, y1), yz1: reach(y1, y0) }
}

/** The part of a fixed shelf that has under (or over) it what it is measured from: one side of it may stand on another shelf. */
function measuredPart(layout: InteriorLayout, shelf: InteriorLayout['shelves'][number]) {
  const boards = fixedShelfBoards(shelf, layout.columns)
  const origins = layout.shelves
    .filter((other) => other !== shelf && [other.yTop, other.yBottom].some((y) => Math.abs(y - shelf.startY) < 0.5))
    .flatMap((other) => fixedShelfBoards(other, layout.columns))
  const shared = boards.flatMap((board) =>
    origins.flatMap((origin) => {
      const [x0, x1] = [Math.max(board.x0, origin.x0), Math.min(board.x1, origin.x1)]
      return x1 - x0 > 1 ? [{ x0, x1 }] : []
    }),
  )
  return shared[0] ?? boards[0]
}

function heightDimSpecs(
  layout: InteriorLayout,
  at: HeightDimDepths,
  T: number,
  innerH: number,
  railAt: RailPlace,
  shiftRightColumns: Set<number>,
): HeightDimPlace[] {
  const dims: HeightDimPlace[] = []
  // Where no board closes the cabinet at the top, a size from its upper face begins at the edge of the sides.
  const highest = innerH + (at.openTop ? 0 : T)
  const place = (dim: Omit<HeightDimPlace, 'yz0' | 'yz1'>, zone?: InteriorLayout['zones'][number]): HeightDimPlace => {
    const y0 = Math.min(dim.y0, highest)
    const placed = { ...dim, y0, offsetMm: dim.offsetMm - (dim.y0 - y0) }
    return { ...placed, ...reachBoards(placed, openingBoards(layout, at, T, innerH, zone), at) }
  }
  const add = (...dim: Parameters<typeof place>) => void dims.push(place(...dim))
  const beside = (d: HeightDimPlace, o: HeightDimPlace) =>
    o !== d && Math.min(o.x1, d.x1) - Math.max(o.x0, d.x0) > 1 && heightRangesOverlap(d.y0, d.y1, o.y0, o.y1, -1)
  /** A shelf in the middle has the same height over it: either of the two says it. */
  const eitherSide: { under: HeightDimPlace; over: HeightDimPlace }[] = []
  layout.shelves.forEach((s, i) => {
    const board = measuredPart(layout, s)
    if (!board) return
    const col = s.columnIndex == null ? 0 : Math.max(0, layout.columns.findIndex((column) => board.x0 < column.x1))
    add({
      id: `fixed-${i}`,
      col,
      ...board,
      y0: s.startY,
      y1: shelfMeasureEndY(s),
      offsetMm: fixedShelfDimMm(s),
      z: at.fixed,
      inside: s.columnIndex != null && shiftRightColumns.has(col),
    })
    const under = dims[dims.length - 1]!
    const zone = s.from === 'middle' && layout.zones.find((one) => sameHeight(one.y0, s.yTop) && one.x0 < board.x0 + 1 && one.x1 > board.x0 + 1)
    if (zone && zone.movable.length === 0 && sameHeight(zone.innerH, under.offsetMm)) {
      eitherSide.push({ under, over: place({ ...under, x0: zone.x0, x1: zone.x1, y0: zone.y0, y1: zone.y1 }, zone) })
    }
  })
  for (const z of layout.zones) {
    const opening = { col: z.colIndex ?? 0, x0: z.x0, x1: z.x1 }
    z.movable.forEach((s, i) => {
      if (s.from === 'middle') return
      add(
        {
          id: `mov-${z.id}-${i}`,
          ...opening,
          y0: z.y0 + s.startY,
          y1: z.y0 + shelfMeasureEndY(s),
          offsetMm: s.offsetMm,
          z: at.shelf,
        },
        z,
      )
    })
    z.rails.forEach((r, i) => {
      // The rod is no board: a size that reaches it ends on its own line.
      const rodEnd = (dim: Omit<HeightDimPlace, 'yz0' | 'yz1' | 'z' | keyof typeof opening>) => {
        add({ ...dim, ...opening, ...railAt(r) }, z)
        dims[dims.length - 1]!.yz1 = undefined
      }
      if (r.from !== 'middle') {
        const y0 = r.from === 'top' ? r.openingY1 : r.openingY0
        rodEnd({
          id: `rail-${z.id}-${i}`,
          y0,
          y1: r.yTop,
          // In an opening too low for the asked size the rod stands closer.
          offsetMm: Math.abs(r.yTop - y0),
        })
      }
      // From the rod down to the next board is not written.
    })
  }
  for (const { under, over } of eitherSide) {
    /** Every shelf in the way has a size over it and one under it. */
    const numbers = (d: HeightDimPlace) =>
      dims.filter((o) => o !== under && beside(d, o)).length +
      layout.shelves.filter((s) => s.yBottom > d.y0 + 1 && s.yTop < d.y1 - 1 && fixedShelfBoards(s, layout.columns).some((board) => board.x0 < d.x1 - 1 && board.x1 > d.x0 + 1)).length
    if (numbers(over) < numbers(under)) dims[dims.indexOf(under)] = over
  }
  // The same size at the same height in another opening.
  const same = (d: HeightDimPlace, o: HeightDimPlace) =>
    (o.col !== d.col || o.x0 !== d.x0) &&
    Math.abs(o.offsetMm - d.offsetMm) < 0.5 &&
    Math.abs(o.y0 - d.y0) < 0.5 &&
    Math.abs(o.y1 - d.y1) < 0.5
  return writeOnce(dims, same, (d) =>
    dims.filter((o) => beside(d, o)).length,
  )
}

/**
 * How far right in its opening a line may stand. One that is further back is drawn further right, so
 * in a narrow opening it has to stay under the boards it reaches.
 */
export function rightmost(x1: number, z: number, at: HeightDimDepths, cam: DrawCam): number {
  return x1 - cam.depthDelta(Math.max(0, z - at.fixed)).x
}

/** Same column + overlapping (or touching) height spans → different X, so numbers never sit on each other. */
function placeHeightDimX(
  dims: HeightDimPlace[],
  at: HeightDimDepths,
  innerLeft: number,
  fontSize: number,
  cam: DrawCam,
): Map<string, number> {
  const stagger = Math.max(36, fontSize * 0.5)
  const inset = Math.max(28, fontSize * 0.32)
  const out = new Map<string, number>()
  const byPlace = new Map<number, HeightDimPlace[]>()
  for (const d of dims) {
    const left = Math.round(d.x0)
    byPlace.set(left, [...(byPlace.get(left) ?? []), d])
  }
  for (const [x0, list] of byPlace) {
    const lanes: HeightDimPlace[][] = []
    for (const d of list) {
      if (d.inside) {
        const width = d.x1 - d.x0
        const margin = Math.max(inset * 1.6, fontSize * 0.45)
        out.set(d.id, innerLeft + x0 + Math.min(Math.max(width * 0.58, margin), width - margin))
        continue
      }
      let lane = 0
      for (; lane < lanes.length; lane++) {
        if (!lanes[lane]!.some((o) => heightRangesOverlap(d.y0, d.y1, o.y0, o.y1))) break
      }
      if (!lanes[lane]) lanes[lane] = []
      lanes[lane]!.push(d)
      out.set(d.id, innerLeft + x0 + inset + lane * stagger)
    }
    // A line further back is drawn further right. They keep their distance on the paper.
    const back = Math.max(...list.map((d) => d.z))
    for (const d of list) out.set(d.id, out.get(d.id)! + cam.depthDelta(back - d.z).x)
    // In a narrow opening they stand closer, so none leaves it.
    const last = Math.max(...list.map((d) => out.get(d.id)! - innerLeft - x0))
    const room = Math.min(...list.map((d) => rightmost(d.x1, d.z, at, cam))) - x0
    const closer = Math.min(1, (room * 0.85) / last)
    for (const d of list) out.set(d.id, innerLeft + x0 + Math.max(1, (out.get(d.id)! - innerLeft - x0) * closer))
  }
  return out
}

/** Where a page from the bottom to the top of the cabinet is drawn: its upper edge and its height. */
export type PagePlace = (specIndex: number) => { y: number; h: number }

/** A height with its place on the paper and in the 3D picture. */
export type HeightDim = {
  id: string
  of?: string
  label: string
  font: number
  /** The opening it stands in, from the inner left side. */
  opening: { x0: number; x1: number }
  x: number
  y0: number
  y1: number
  z: number
  /** The two ends on the paper. */
  a: DrawPt
  b: DrawPt
}

/** Every height inside the cabinet with its place on the paper: the lines and what keeps clear of them. */
export function placeHeightDims({ layout, innerFloorY, T, fontSize, cam, innerH, depths, railAt, page }: {
  layout: InteriorLayout
  innerFloorY: number
  T: number
  fontSize: number
  cam: DrawCam
  /** Up to the board at the top. */
  innerH: number
  depths: HeightDimDepths
  railAt: RailPlace
  page: PagePlace
}): HeightDim[] {
  const inset = Math.max(28, fontSize * 0.32)
  const sized = heightDimSpecs(layout, depths, T, innerH, railAt, columnsWithDrawers(layout))
  const xs = placeHeightDimX(sized, depths, T, fontSize, cam)
  // A divider tells its height only when nothing in the openings beside it already does. It is
  // read off the drawn board, so the number is always the one that is cut.
  const dividers: HeightDimPlace[] = []
  if (innerH > 1) {
    layout.partitions.forEach((part, i) => {
      const board = part.riseMm == null ? page(part.specIndex) : { y: innerFloorY - part.riseMm, h: part.riseMm }
      const top = innerFloorY - board.y
      const bottom = top - board.h
      const beside = layout.columns
        .map((col, index) => ({ col, index }))
        .filter(({ col }) => Math.abs(col.x1 - part.xLeft) < 1 || Math.abs(col.x0 - part.xRight) < 1)
        .map(({ index }) => index)
      const covered = sized.some((d) => beside.includes(d.col) && heightRangesOverlap(bottom, top, d.y0, d.y1))
      if (covered) return
      const right = beside.find((index) => Math.abs(layout.columns[index]!.x0 - part.xRight) < 1) ?? beside[0] ?? 0
      const id = `divider-${i}`
      dividers.push({ id, of: `divider-${part.specIndex}`, col: right, x0: part.xRight, x1: layout.columns[right]?.x1 ?? part.xRight, y0: bottom, y1: top, offsetMm: board.h, z: depths.fixed, yz1: top > innerH - 0.5 ? depths.top : undefined })
      xs.set(id, T + part.xRight + inset)
    })
  }
  return [...sized, ...dividers].map((d) => {
    const x = xs.get(d.id) ?? T + d.x0 + inset
    const y0 = innerFloorY - d.y0
    const y1 = innerFloorY - d.y1
    return {
      id: d.id,
      of: d.of,
      label: formatMm(d.offsetMm),
      font: d.id.startsWith('rail-') ? Math.max(18, fontSize * 0.58) : fontSize,
      opening: { x0: d.x0, x1: d.x1 },
      x,
      y0,
      y1,
      z: d.z,
      a: heightDimEnd(cam, x, y0, d.z, d.yz0),
      b: heightDimEnd(cam, x, y1 + (d.drop ?? 0), d.z, d.yz1),
    }
  })
}

export function heightNumberBox({ a, b, label, font }: HeightDim): DimBox {
  return dimLabelBox((a.x + b.x) / 2, (a.y + b.y) / 2, label, font, true)
}
