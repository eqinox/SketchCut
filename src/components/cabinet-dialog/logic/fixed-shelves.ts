import { defaultShelfFaces, type PanelFace } from '@/lib/cabinets'
import type { FixedShelfSpec } from '@/lib/cabinets/zones'

// The rows of fixed shelves in the dialog, and which side or opening each one is in.

export type FixedShelfUi = {
  from: 'bottom' | 'top' | 'middle'
  fromFace: PanelFace
  toFace: PanelFace
  offsetMm: string
  columnIndex: number | null
  /** 0-based index of the fixed shelf this one is measured from. Null = carcass. */
  fromShelf: number | null
  /** Set when the shelf fills only one numbered opening, such as 1.1. */
  bayPath?: string
  /** Adjacent openings this one shelf covers, such as 1.1 and 1.2. */
  spanPaths?: string[]
  /** Страна 1 горе or Страна 1 долу, when both exist. */
  opening?: 'top' | 'bottom'
}

/** A row after shelf `removed` is gone: what was measured from it is measured from the bottom. */
export function shiftShelfRef<T extends Pick<FixedShelfUi, 'fromShelf' | 'from' | 'fromFace' | 'toFace'>>(row: T, removed: number): T {
  if (row.fromShelf == null) return row
  if (row.fromShelf === removed) return { ...row, fromShelf: null, from: 'bottom', ...defaultShelfFaces('bottom') }
  return row.fromShelf > removed ? { ...row, fromShelf: row.fromShelf - 1 } : row
}

export function dropFixedShelf(rows: FixedShelfUi[], index: number): FixedShelfUi[] {
  return rows.filter((_, j) => j !== index).map((row) => shiftShelfRef(row, index))
}

/** One board over several sides. */
export function isSpanShelf(row: { spanPaths?: string[] }): boolean {
  return (row.spanPaths?.length ?? 0) >= 2
}

/** The shelves that divide a whole side, or the whole cabinet. The others are in one opening or over several sides. */
export function isWholeSideShelf(row: { bayPath?: string; spanPaths?: string[] }): boolean {
  return !row.bayPath && !isSpanShelf(row)
}

export function fixedShelfBayCount(rows: { bayPath?: string; spanPaths?: string[] }[], path: string): number {
  return rows.filter((row) => row.bayPath === path || row.spanPaths?.includes(path)).length
}

export type ShelfSideZone = {
  path: string
  label: string
  x0: number
  x1: number
  y0: number
  y1: number
  id: string
  colIndex: number
}

/** One button per named side. Страна 1 горе and Страна 1 долу stay separate. */
export function shelfTargetZones<T extends ShelfSideZone>(zones: T[]): T[] {
  const sorted = [...zones].sort((a, b) => a.x0 - b.x0 || b.y0 - a.y0)
  const seen = new Set<string>()
  const out: T[] = []
  for (const zone of sorted) {
    if (!zone.path || zone.path.includes('–')) continue
    const key = zone.label || zone.path
    if (seen.has(key)) continue
    seen.add(key)
    out.push(zone)
  }
  return out
}

export function shelfBand(label: string): 'top' | 'bottom' | undefined {
  if (label.endsWith(' горе') || label.endsWith('Горна част')) return 'top'
  if (label.endsWith(' долу') || label.endsWith('Долна част')) return 'bottom'
  return undefined
}

/** A saved fixed shelf as a row of the dialog. */
export function fixedShelfToUi(s: FixedShelfSpec): FixedShelfUi {
  const faces = defaultShelfFaces(s.from)
  return {
    from: s.from,
    fromFace: s.fromFace ?? faces.fromFace,
    toFace: s.toFace ?? faces.toFace,
    offsetMm: String(s.offsetMm),
    columnIndex: typeof s.columnIndex === 'number' ? s.columnIndex : null,
    fromShelf: typeof s.fromShelf === 'number' ? s.fromShelf : null,
    ...(s.bayPath ? { bayPath: s.bayPath } : {}),
    ...(s.opening === 'top' || s.opening === 'bottom' ? { opening: s.opening } : {}),
    ...(s.spanPaths && s.spanPaths.length >= 2 ? { spanPaths: s.spanPaths } : {}),
  }
}
