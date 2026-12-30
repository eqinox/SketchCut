import { defaultPartitionFaces, fixedShelfBoards, type InteriorLayout, type SideFace } from '@/lib/cabinets'
import type { PartitionSpec } from '@/lib/cabinets/zones'
import { formatMm } from '@/lib/utils'

// The rows of dividing pages in the dialog.

export type PartitionUi = {
  from: 'left' | 'right' | 'middle'
  fromPartition: number | null
  fromFace: SideFace
  toFace: SideFace
  offsetMm: string
  gapIndex?: number
  /** Fixed shelf this page stops at. The page does not reach the cabinet top. */
  stopsAtShelf?: number | null
  /** Fixed shelf this page stands on. The page does not continue below it. */
  startsAtShelf?: number | null
  /** Fixed shelves from before this page. One added later is cut around it. */
  afterShelves?: number
  /** Bay this full-height page splits. Empty splits the whole cabinet. */
  splitsPath?: string
}

export function partitionToUi(s: {
  from: 'left' | 'right' | 'middle'
  fromPartition?: number | null
  fromFace?: SideFace
  toFace?: SideFace
  offsetMm: number
  gapIndex?: number
  stopsAtShelf?: number | null
  startsAtShelf?: number | null
  afterShelves?: number
  splitsPath?: string
}): PartitionUi {
  if (s.from === 'middle') {
    return {
      from: 'middle',
      fromPartition: null,
      fromFace: s.fromFace ?? 'right',
      toFace: s.toFace ?? 'left',
      offsetMm: '0',
      gapIndex: s.gapIndex,
      stopsAtShelf: s.stopsAtShelf ?? null,
      startsAtShelf: s.startsAtShelf ?? null,
      ...(s.afterShelves != null ? { afterShelves: s.afterShelves } : {}),
      ...(s.splitsPath ? { splitsPath: s.splitsPath } : {}),
    }
  }
  const faces = defaultPartitionFaces(s.from)
  return {
    from: s.from,
    fromPartition: typeof s.fromPartition === 'number' ? s.fromPartition : null,
    fromFace: s.fromFace ?? faces.fromFace,
    toFace: s.toFace ?? faces.toFace,
    offsetMm: String(s.offsetMm),
    ...(s.gapIndex != null ? { gapIndex: s.gapIndex } : {}),
    ...(s.stopsAtShelf != null ? { stopsAtShelf: s.stopsAtShelf } : {}),
    ...(s.startsAtShelf != null ? { startsAtShelf: s.startsAtShelf } : {}),
    ...(s.afterShelves != null ? { afterShelves: s.afterShelves } : {}),
    ...(s.splitsPath ? { splitsPath: s.splitsPath } : {}),
  }
}

export function uiToPartition(row: PartitionUi): PartitionSpec {
  return {
    from: row.from,
    offsetMm: row.from === 'middle' ? 0 : Math.max(0, parseInt(row.offsetMm, 10) || 0),
    fromFace: row.fromFace,
    toFace: row.toFace,
    fromPartition: row.fromPartition,
    ...(row.gapIndex != null ? { gapIndex: row.gapIndex } : {}),
    ...(row.stopsAtShelf != null ? { stopsAtShelf: row.stopsAtShelf } : {}),
    ...(row.startsAtShelf != null ? { startsAtShelf: row.startsAtShelf } : {}),
    ...(row.afterShelves != null ? { afterShelves: row.afterShelves } : {}),
    ...(row.splitsPath ? { splitsPath: row.splitsPath } : {}),
  }
}

export function samePartitionUi(a: PartitionUi[], b: PartitionUi[]): boolean {
  if (a.length !== b.length) return false
  return a.every((row, index) => {
    const other = b[index]
    return (
      !!other &&
      row.from === other.from &&
      row.offsetMm === other.offsetMm &&
      row.fromPartition === other.fromPartition &&
      (row.stopsAtShelf ?? null) === (other.stopsAtShelf ?? null) &&
      (row.startsAtShelf ?? null) === (other.startsAtShelf ?? null) &&
      row.afterShelves === other.afterShelves &&
      (row.splitsPath ?? '') === (other.splitsPath ?? '')
    )
  })
}

export function partitionNeedsSide(rows: PartitionUi[], index: number): boolean {
  const row = rows[index]
  if (!row || row.from === 'middle' || row.stopsAtShelf != null || row.startsAtShelf != null) return false
  const ref = row.fromPartition
  if (ref == null) return false
  return ref === index || rows[ref] == null || rows[ref].stopsAtShelf != null
}

export function newMiddlePartition(gapIndex?: number, stopsAtShelf?: number | null, splitsPath?: string): PartitionUi {
  return {
    from: 'middle',
    fromPartition: null,
    ...defaultPartitionFaces('middle'),
    offsetMm: '0',
    gapIndex,
    ...(stopsAtShelf != null ? { stopsAtShelf } : {}),
    ...(splitsPath ? { splitsPath } : {}),
  }
}

/** The pages keep to their own shelves after shelf `index` is taken out of the list. */
export function pagesWithoutShelf(rows: PartitionUi[], index: number): PartitionUi[] {
  const moved = (at: number | null | undefined) => (at != null && at > index ? at - 1 : at)
  return rows.map((row) =>
    row.stopsAtShelf == null && row.startsAtShelf == null
      ? row
      : { ...row, stopsAtShelf: moved(row.stopsAtShelf), startsAtShelf: moved(row.startsAtShelf), afterShelves: moved(row.afterShelves) ?? undefined },
  )
}

/** Why a fixed shelf is in pieces: a page from before it goes on through its place. */
export function shelfCutNote(index: number, layout: InteriorLayout): string | null {
  const shelf = layout.shelves.find((row) => row.specIndex === index)
  if (!shelf?.cuts) return null
  const pages = shelf.cuts.flatMap((cut) => {
    const page = layout.partialPartitions.find((row) => Math.abs(row.xLeft - cut.x0) < 0.5)
    return page ? [page.specIndex + 1] : []
  })
  const boards = fixedShelfBoards(shelf, layout.columns).map((board) => formatMm(board.x1 - board.x0))
  return pages.length > 1
    ? `Страници ${pages.join(' и ')} са сложени преди този рафт и остават цели. Рафтът се реже на ${boards.length} парчета: ${boards.join(', ')} мм.`
    : `Страница ${pages[0] ?? 1} е сложена преди този рафт и остава цяла. Рафтът се реже на ${boards.length} парчета: ${boards.join(', ')} мм.`
}
