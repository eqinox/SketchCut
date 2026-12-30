import { shelfMeasureEndY } from '@/components/cabinet-preview/logic/height-dims'
import { writeOnce } from '@/components/cabinet-preview/logic/once'
import { fixedShelfBoards, SLIDING_DOOR_BOTTOM_CLEAR_MM, slidingProfileMm, threeDoorGabarit, type InteriorLayout, type SlidingDoorLeaf } from '@/lib/cabinets'

/** A width inside the cabinet, from the inner left side. `za`, `zb`: how far back its two ends are, when it is of something else than the openings. `rise`: how much over the floor that begins. */
export type WidthSpan = { startX: number; endX: number; offsetMm: number; za?: number; zb?: number; rise?: number }

function spansOverlap(
  a0: number,
  a1: number,
  b0: number,
  b1: number,
  frac = 0.8,
): boolean {
  const opening = a1 - a0
  if (opening <= 0) return true
  return Math.min(a1, b1) - Math.max(a0, b0) >= opening * frac
}

/** A measure that runs across another divider, not just up to the next one. */
export function isOverallPartitionMeasure(
  partition: InteriorLayout['partitions'][number],
  partitions: InteriorLayout['partitions'],
): boolean {
  const a = Math.min(partition.startX, partition.endX)
  const b = Math.max(partition.startX, partition.endX)
  return partitions.some((other) => {
    if (other === partition) return false
    const mid = (other.xLeft + other.xRight) / 2
    return mid > a + 0.5 && mid < b - 0.5
  })
}

/** Clear openings that the user did not already measure (the leftover on the other side). */
export function leftoverPartitionSpans(
  partitions: InteriorLayout['partitions'],
  columns: InteriorLayout['columns'],
): WidthSpan[] {
  if (partitions.length === 0) return []
  const measured = partitions
    .filter((p) => p.from !== 'middle' && !isOverallPartitionMeasure(p, partitions))
    .map((p) => {
      const a = Math.min(p.startX, p.endX)
      const b = Math.max(p.startX, p.endX)
      return { a, b }
    })
  return columns
    .filter((col) => col.innerW > 0.5 && !measured.some((m) => spansOverlap(col.x0, col.x1, m.a, m.b)))
    .map((col) => ({ startX: col.x0, endX: col.x1, offsetMm: col.innerW }))
}

/**
 * Compartments narrower than their column: a short divider splits them (under a fixed shelf). Their
 * widths, row by row (by the height of their top), so each row gets its own line under the shelf.
 * `y0`: the highest floor in the row. Openings straight over each other are as wide, so that is written once.
 */
export function subBayRows(layout: InteriorLayout): { y0: number; y1: number; spans: WidthSpan[] }[] {
  const rows = new Map<number, { y0: number; y1: number; spans: WidthSpan[] }>()
  for (const zone of layout.zones) {
    const col = layout.columns[zone.colIndex ?? 0]
    if (!col || !(zone.innerW > 0.5) || zone.innerW >= col.innerW - 1) continue
    const key = Math.round(zone.y1)
    const row = rows.get(key) ?? { y0: zone.y0, y1: key, spans: [] }
    row.y0 = Math.max(row.y0, zone.y0)
    row.spans.push({ startX: zone.x0, endX: zone.x1, offsetMm: zone.innerW })
    rows.set(key, row)
  }
  const written: WidthSpan[] = []
  // The row with the most openings says it for the others.
  return [...rows.values()].sort((a, b) => b.spans.length - a.spans.length || b.y1 - b.y0 - (a.y1 - a.y0)).flatMap((row) => {
    const spans = row.spans
      .filter((span) => !written.some((one) => Math.abs(one.startX - span.startX) < 0.5 && Math.abs(one.endX - span.endX) < 0.5))
      .sort((a, b) => a.startX - b.startX)
    written.push(...spans)
    return spans.length > 0 ? [{ ...row, spans }] : []
  })
}

/**
 * A bay that still sits on the old equal third (776 at width 2400) is written as the
 * door-aligned size: the ends are gabarit minus the divider, the middle is what remains.
 */
export function doorAlignedOpeningMm({ startX, endX, offsetMm }: WidthSpan, innerW: number, thickness: number): number {
  const span = Math.abs(endX - startX)
  const third = (innerW - 2 * thickness) / 3
  const nearThird = Math.abs(span - third) < 0.05 || Math.abs(offsetMm - third) < 0.05
  if (!nearThird || !(innerW > 0)) return offsetMm
  const end = threeDoorGabarit(innerW) - thickness
  const middle = innerW - 2 * thickness - 2 * end
  const mid = (Math.min(startX, endX) + Math.max(startX, endX)) / 2
  return Math.abs(mid - innerW / 2) < third * 0.6 ? middle : end
}

/** Door widths, in the same dimension row as the bay sizes. Gabarit, then the cut if it differs. */
export function slidingDoorDimSpans(leaves: SlidingDoorLeaf[], frontOf: (leaf: SlidingDoorLeaf, edge: 'left' | 'right') => number): WidthSpan[] {
  return leaves.flatMap((leaf) => {
    const ends = { za: frontOf(leaf, 'left'), zb: frontOf(leaf, 'right'), rise: SLIDING_DOOR_BOTTOM_CLEAR_MM }
    const gabarit = { startX: leaf.x, endX: leaf.x + leaf.gabaritW, offsetMm: leaf.gabaritW, ...ends }
    if (Math.abs(leaf.cutW - leaf.gabaritW) < 1e-6) return [gabarit]
    const left = slidingProfileMm(leaf.edges.left)
    return [gabarit, { startX: leaf.x + left, endX: leaf.x + left + leaf.cutW, offsetMm: leaf.cutW, ...ends }]
  })
}

/** Openings not already labeled by a measure line or leftover. */
export function openingWidthSpans(
  partitions: InteriorLayout['partitions'],
  columns: InteriorLayout['columns'],
): WidthSpan[] {
  if (columns.length <= 1) return []
  const drawn = partitions
    .filter((p) => p.from !== 'middle' && !isOverallPartitionMeasure(p, partitions))
    .map((p) => ({ a: Math.min(p.startX, p.endX), b: Math.max(p.startX, p.endX) }))
  const leftover = leftoverPartitionSpans(partitions, columns)
  const labeled = [
    ...drawn,
    ...leftover.map((s) => ({ a: Math.min(s.startX, s.endX), b: Math.max(s.startX, s.endX) })),
  ]
  return columns
    .filter(
      (col) => col.innerW > 0.5 && !labeled.some((m) => spansOverlap(col.x0, col.x1, m.a, m.b)),
    )
    .map((col) => ({ startX: col.x0, endX: col.x1, offsetMm: col.innerW }))
}

function clearSpans(length: number, occupied: { a: number; b: number }[]): { start: number; end: number }[] {
  const merged: { a: number; b: number }[] = []
  for (const band of [...occupied].sort((x, y) => x.a - y.a)) {
    if (!(band.b > band.a)) continue
    const last = merged[merged.length - 1]
    if (!last || band.a > last.b) merged.push({ a: band.a, b: band.b })
    else last.b = Math.max(last.b, band.b)
  }
  const gaps: { start: number; end: number }[] = []
  let cursor = 0
  for (const m of merged) {
    if (m.a > cursor) gaps.push({ start: cursor, end: m.a })
    cursor = Math.max(cursor, m.b)
  }
  if (cursor < length) gaps.push({ start: cursor, end: length })
  return gaps
}

/** A clear height that no measure in its opening says yet. */
export type HeightSpan = { zone: InteriorLayout['zones'][number]; startY: number; endY: number; offsetMm: number }

/** A height that is already on the drawing: from where to where, and in which opening. */
export type WrittenHeight = { x0: number; x1: number; startY: number; endY: number }

/**
 * The clear heights over and under the shelves, opening by opening. How much is left under a fixed shelf
 * is always told; the others only when `all` is asked for.
 */
export function remainingHeightSpans(layout: InteriorLayout, innerH: number, all: boolean, written: WrittenHeight[]): HeightSpan[] {
  type Range = { a: number; b: number }
  const range = (from: number, to: number): Range => ({ a: Math.min(from, to), b: Math.max(from, to) })
  const fixed = layout.shelves.map((shelf) => ({ col: shelf.columnIndex ?? null, ...range(shelf.startY, shelfMeasureEndY(shelf)) }))
  /** What is measured in this opening. */
  const measuredIn = (zone: HeightSpan['zone']): Range[] => [
    ...zone.movable.filter((shelf) => shelf.from !== 'middle').map((shelf) => range(zone.y0 + shelf.startY, zone.y0 + shelfMeasureEndY(shelf))),
    ...zone.rails.flatMap((rail) => (rail.from === 'middle' ? [] : [range(rail.from === 'top' ? rail.openingY1 : rail.openingY0, rail.yTop)])),
  ]
  const underFixedShelf = (zone: HeightSpan['zone']) =>
    zone.movable.length === 0 &&
    layout.shelves.some((shelf) => Math.abs(shelf.yBottom - zone.y1) < 0.5 && fixedShelfBoards(shelf, layout.columns).some((board) => board.x0 < zone.x1 - 1 && board.x1 > zone.x0 + 1))
  const out: HeightSpan[] = []
  for (const zone of layout.zones) {
    const { y0, y1, movable } = zone
    // An opening from the bottom to the top with nothing in it: the height of the cabinet says it.
    if (movable.length === 0 && y0 < 0.5 && y1 > innerH - 0.5) continue
    if (!all && !underFixedShelf(zone)) continue
    const measured = measuredIn(zone)
    const shelves = fixed.filter(({ col }) => col == null || col === (zone.colIndex ?? 0))
    for (const gap of clearSpans(y1 - y0, movable.map((shelf) => ({ a: shelf.yBottom, b: shelf.yTop })))) {
      const [startY, endY] = [y0 + gap.start, y0 + gap.end]
      if (endY - startY <= 0.5 || measured.some((one) => spansOverlap(startY, endY, one.a, one.b))) continue
      // A measure of a fixed shelf may run past other shelves: it says this height only when it is about as long.
      if (shelves.some((one) => spansOverlap(startY, endY, one.a, one.b) && spansOverlap(one.a, one.b, startY, endY))) continue
      out.push({ zone, startY, endY, offsetMm: endY - startY })
    }
  }
  const near = (a: number, b: number) => Math.abs(a - b) < 0.5
  const level = (a: { startY: number; endY: number }, b: { startY: number; endY: number }) => near(a.startY, b.startY) && near(a.endY, b.endY)
  const across = (a: { x0: number; x1: number }, b: { x0: number; x1: number }) => a.x0 < b.x1 - 1 && a.x1 > b.x0 + 1
  // The same number beside it, or over or under it, says it already.
  const said = (span: HeightSpan) =>
    written.some((one) => near(one.endY - one.startY, span.offsetMm) && (level(one, span) || across(one, span.zone)))
  return writeOnce(
    out.filter((span) => !said(span)),
    (a, b) => near(a.offsetMm, b.offsetMm) && (level(a, b) || across(a.zone, b.zone)),
    ({ zone }) => zone.movable.length + zone.rails.length,
  )
}
