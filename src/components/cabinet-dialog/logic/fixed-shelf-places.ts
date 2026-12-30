import { columnLabel, type InteriorLayout, MAX_FIXED_SHELVES } from '@/lib/cabinets'
import { shortName } from '@/lib/cabinets/compartment-tags'
import { fixedShelfBoards } from '@/lib/cabinets/zones'
import { exactMm } from '@/lib/utils'
import { fixedShelfBayCount, type FixedShelfUi, isSpanShelf, isWholeSideShelf, shelfBand, shelfTargetZones } from '@/components/cabinet-dialog/logic/fixed-shelves'
import { mmNum } from '@/components/cabinet-dialog/logic/mm'
import { FULL_CABINET_LABEL } from '@/components/cabinet-dialog/logic/pending-add'

// Where a fixed shelf can go. One shelf may take several sides beside each other: the pages between them stay only below it.

/** A whole side, one opening of a side, or the whole cabinet. */
export type ShelfPlace = {
  id: string
  label: string
  /** Null for the whole cabinet. */
  columnIndex: number | null
  path: string
  /** The side from the bottom to the top, not one opening in it. */
  whole: boolean
  band?: 'top' | 'bottom'
  x0: number
  x1: number
  y0: number
  y1: number
}

/** The part of a row that says where the shelf is. */
export type ShelfWhere = Pick<FixedShelfUi, 'columnIndex' | 'bayPath' | 'opening' | 'spanPaths'>

type Openings = Pick<InteriorLayout, 'columns' | 'zones' | 'shelves'>

export function shelfPlaces({ columns, zones }: Openings, innerH: number): ShelfPlace[] {
  const right = columns[columns.length - 1]?.x1 ?? 0
  const sides = columns.map((column, c): ShelfPlace => ({
    id: `c${c}`, label: columnLabel(c, columns.length, column.path), columnIndex: c, path: column.path, whole: true,
    x0: column.x0, x1: column.x1, y0: 0, y1: innerH,
  }))
  const narrow = zones.some((zone) => zone.innerW < (columns[zone.colIndex]?.innerW ?? 0) - 0.5)
  const openings = narrow
    ? shelfTargetZones(zones)
      .filter((zone) => zone.label.includes('·') || shelfBand(zone.label) || zone.path.includes('.'))
      // A side with nothing in it is already there as a side.
      .filter((zone) => !sides.some((side) => side.path === zone.path && zone.y0 < 0.5 && zone.y1 > innerH - 0.5))
      .map((zone): ShelfPlace => ({
        // Named as on the drawing.
        id: zone.id, label: shortName(zone.label.startsWith('Страна') ? zone.label : `Страна ${zone.path}`), columnIndex: zone.colIndex,
        path: zone.path, whole: false, band: shelfBand(zone.label), x0: zone.x0, x1: zone.x1, y0: zone.y0, y1: zone.y1,
      }))
    : []
  return [
    ...(columns.length > 1 ? sides : []),
    ...openings,
    { id: 'full', label: FULL_CABINET_LABEL, columnIndex: null, path: '', whole: true, x0: 0, x1: right, y0: 0, y1: innerH },
  ]
}

/** The openings as they would be without one of the shelves: where it can go when it is moved. */
export function openingsWithout(layout: Openings, specIndex: number): Openings {
  const shelf = layout.shelves.find((one) => one.specIndex === specIndex)
  if (!shelf) return layout
  const boards = fixedShelfBoards(shelf, layout.columns)
  const [x0, x1] = [Math.min(...boards.map((board) => board.x0)), Math.max(...boards.map((board) => board.x1))]
  const along = layout.zones.filter((zone) => zone.x0 > x0 - 1 && zone.x1 < x1 + 1)
  const over = along.filter((zone) => Math.abs(zone.y0 - shelf.yTop) < 0.5)
  const kept = layout.zones.filter((zone) => !over.includes(zone))
  const zones = kept.map((zone) => {
    const alone = zone.path !== '' && kept.filter((one) => one.path === zone.path).length === 1
    const named = (label: string) => (alone ? `Страна ${zone.path}` : label)
    const under = along.includes(zone) && Math.abs(zone.y1 - shelf.yBottom) < 0.5
    const upper = under ? over.find((one) => one.x0 < zone.x1 && one.x1 > zone.x0) : undefined
    if (!upper) return { ...zone, label: named(zone.label) }
    return { ...zone, y1: upper.y1, innerH: upper.y1 - zone.y0, label: named(shelfBand(zone.label) === 'bottom' ? zone.label : upper.label) }
  })
  return { ...layout, zones }
}

/** As many shelves as it takes are already there. */
export function shelfPlaceFull(place: ShelfPlace, rows: FixedShelfUi[], columns: { path: string }[]): boolean {
  if (!place.whole) return fixedShelfBayCount(rows, place.path) >= MAX_FIXED_SHELVES
  return columns.some((column, c) => {
    if (place.columnIndex != null && place.columnIndex !== c) return false
    const here = rows.filter((row) =>
      isSpanShelf(row) ? row.spanPaths!.includes(column.path) : !row.bayPath && (row.columnIndex == null || row.columnIndex === c),
    )
    return here.length >= MAX_FIXED_SHELVES
  })
}

/** Beside each other, with only a page between them. */
function touch(a: ShelfPlace, b: ShelfPlace): boolean {
  if (!a.path || !b.path) return false
  const beside = Math.abs(b.x0 - a.x1) <= 24 || Math.abs(b.x1 - a.x0) <= 24
  return beside && b.y0 < a.y1 - 0.5 && b.y1 > a.y0 + 0.5
}

/**
 * Pressing a side: one beside the picked ones joins them, any other is picked instead of them.
 * Pressing a picked one leaves it out, unless it is between two others.
 */
export function pressShelfPlace(picked: ShelfPlace[], pressed: ShelfPlace): ShelfPlace[] {
  const at = picked.findIndex((place) => place.id === pressed.id)
  if (at >= 0) return at > 0 && at < picked.length - 1 ? picked : picked.filter((_, i) => i !== at)
  // A part of a picked side takes the place of the whole side.
  const kept = picked.filter((place) => place.x1 <= pressed.x0 || place.x0 >= pressed.x1)
  const next = [...kept, pressed].sort((a, b) => a.x0 - b.x0)
  return next.every((place, i) => i === 0 || touch(next[i - 1]!, place)) ? next : [pressed]
}

export function shelfWhere(places: ShelfPlace[]): ShelfWhere {
  const [first] = places
  if (places.length < 2) {
    if (!first || first.whole) return { columnIndex: first?.columnIndex ?? null }
    return { columnIndex: first.columnIndex, bayPath: first.path, ...(first.band ? { opening: first.band } : {}) }
  }
  const band = places.find((place) => place.band)?.band
  return { columnIndex: first!.columnIndex, spanPaths: places.map((place) => place.path), ...(band ? { opening: band } : {}) }
}

/** From which shelves this one can be measured, and between which it stands. */
export type ShelfOrigins = {
  /** The shelf right over and right under its opening. */
  over?: number
  under?: number
  /** The shelves it may be measured from, up or down. */
  others: number[]
  /** Its opening, from the inner floor. */
  y0: number
  y1: number
}

/** `places`: where the shelf is, as the openings would be without it. */
export function shelfOrigins(layout: Openings, rows: FixedShelfUi[], index: number, places: ShelfPlace[], innerH: number): ShelfOrigins {
  const shelf = rows[index]!
  /** That one is measured from this one, straight or through others. */
  const leansOnIt = (other: number) => {
    const seen = new Set<number>()
    for (let at: number | null = other; at != null && !seen.has(at); at = rows[at]?.from === 'middle' ? null : (rows[at]?.fromShelf ?? null)) {
      if (at === index) return true
      seen.add(at)
    }
    return false
  }
  const free = rows.flatMap((_, other) => (leansOnIt(other) ? [] : [other]))
  if (places.length === 0 || places.every((place) => place.whole)) {
    const others = free.filter((other) => {
      const row = rows[other]!
      // One over the whole side does not know where the ones in its openings are.
      return (isWholeSideShelf(row) || !isWholeSideShelf(shelf)) && (row.from !== 'middle' || !isWholeSideShelf(shelf)) &&
        (shelf.columnIndex == null || row.columnIndex == null || row.columnIndex === shelf.columnIndex)
    })
    return { others, y0: 0, y1: innerH }
  }
  const [x0, x1] = [Math.min(...places.map((place) => place.x0)), Math.max(...places.map((place) => place.x1))]
  const [y0, y1] = [Math.max(...places.map((place) => place.y0)), Math.min(...places.map((place) => place.y1))]
  const beside = (at: (one: Openings['shelves'][number]) => number, y: number) =>
    layout.shelves.find(
      (one) => free.includes(one.specIndex) && Math.abs(at(one) - y) < 0.5 && fixedShelfBoards(one, layout.columns).some((board) => board.x0 < x1 - 0.5 && board.x1 > x0 + 0.5),
    )?.specIndex
  const over = beside((one) => one.yBottom, y1)
  const under = beside((one) => one.yTop, y0)
  // One further away, only if it is already measured from it.
  const far = shelf.from !== 'middle' && shelf.fromShelf != null && shelf.fromShelf !== over && shelf.fromShelf !== under ? [shelf.fromShelf] : []
  return { over, under, others: far, y0, y1 }
}

/** The same shelf measured from elsewhere: it stays where it is and the size changes. */
export function measuredFrom(layout: InteriorLayout, row: FixedShelfUi, index: number, { y0, y1 }: ShelfOrigins, next: Pick<FixedShelfUi, 'from' | 'fromShelf'>): string {
  if (next.from === 'middle') return '0'
  const shelf = layout.shelves.find((one) => one.specIndex === index)
  const ref = next.fromShelf == null ? undefined : layout.shelves.find((one) => one.specIndex === next.fromShelf)
  // When something is wrong with the cabinet, where it stands says nothing: his number stays.
  if (!layout.error && shelf && (next.fromShelf == null || ref)) {
    const mm = next.from === 'bottom' ? shelf.yBottom - (ref?.yTop ?? y0) : (ref?.yBottom ?? y1) - shelf.yTop
    if (mm > 0) return String(exactMm(mm))
  }
  return mmNum(row.offsetMm) > 0 ? row.offsetMm : '300'
}

/** The places a shelf of the cabinet is in now. */
export function placesOfShelf(row: ShelfWhere, places: ShelfPlace[]): ShelfPlace[] {
  const side = (path: string | undefined) => places.find((place) => place.whole && place.path !== '' && place.path === path)
  const opening = (path: string | undefined) => {
    const here = places.filter((place) => !place.whole && place.path === path)
    return here.find((place) => place.band === row.opening) ?? here[0] ?? side(path)
  }
  if (isSpanShelf(row)) {
    const sides = row.spanPaths!.map(side)
    return (sides.every(Boolean) ? sides : row.spanPaths!.map(opening)).filter((place) => place != null)
  }
  const one = row.bayPath ? opening(row.bayPath) : places.find((place) => place.whole && place.columnIndex === row.columnIndex)
  return one ? [one] : places.filter((place) => place.id === 'full')
}
