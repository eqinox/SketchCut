import { MAX_PARTITIONS, MIN_ZONE_CLEAR_MM, partitionGapOpenings, shelvesCoveringColumn } from '@/lib/cabinets'
import type { FormBase } from '@/components/cabinet-dialog/logic/form-base'
import { partitionNeedsSide } from '@/components/cabinet-dialog/logic/partitions'

/** Where a page can be added, and into how many equal parts each side can be divided. */
export function partitionPlaces(form: FormBase) {
  const { partitions, layout, innerW, params } = form
  const partitionMiddleGaps =
    partitions.length === 0 || layout.partitions.length > 0
      ? partitionGapOpenings(
          layout.partitions,
          innerW,
          layout.columns.map((column) => column.path),
        ).filter(
          (g) => g.end - g.start >= params.thickness + MIN_ZONE_CLEAR_MM * 2,
        )
      : []
  const lowestShelfInGap = (columnIndex: number) => {
    const column = layout.columns[columnIndex]
    return [...shelvesCoveringColumn(layout.shelves, column, columnIndex)].sort(
      (a, b) => a.yBottom - b.yBottom,
    )[0]
  }
  const shelfBandsForColumn = (columnIndex: number) => {
    const column = layout.columns[columnIndex]
    if (!column) return [] as { id: string; label: string }[]
    const shelves = [...shelvesCoveringColumn(layout.shelves, column, columnIndex)]
      .filter((shelf) => {
        const x0 = shelf.spanX0 ?? column.x0
        const x1 = shelf.spanX1 ?? column.x1
        return x0 <= column.x0 + 0.5 && x1 >= column.x1 - 0.5
      })
      .sort((a, b) => a.yBottom - b.yBottom)
    if (shelves.length === 0) return [] as { id: string; label: string }[]
    const names =
      shelves.length === 1
        ? ['Долна част', 'Горна част']
        : shelves.length === 2
          ? ['Долна част', 'Средна част', 'Горна част']
          : null
    const bands = [
      {
        id: `part-below:${columnIndex}:${shelves[0]!.specIndex}`,
        label: names?.[0] ?? 'Най-долната част',
      },
    ]
    shelves.forEach((shelf, index) => {
      bands.push({
        id: `part-above:${columnIndex}:${shelf.specIndex}`,
        label: names?.[index + 1] ?? `Над рафт ${index + 1}`,
      })
    })
    return bands
  }
  const partitionPlaceChoices = partitionMiddleGaps.flatMap((g) => {
    const bands = shelfBandsForColumn(g.index)
    if (bands.length > 0) {
      const prefix = partitionMiddleGaps.length > 1 ? `${g.label} · ` : ''
      return bands.map((band) => ({ ...band, label: `${prefix}${band.label}` }))
    }
    const choices = [{ id: `part-gap:${g.index}`, label: g.label }]
    const lowest = lowestShelfInGap(g.index)
    if (lowest && lowest.yBottom >= MIN_ZONE_CLEAR_MM && g.end - g.start >= params.thickness + MIN_ZONE_CLEAR_MM * 2) {
      choices.push({
        id: `part-below:${g.index}:${lowest.specIndex}`,
        label: `${g.label} · отдолу до рафта`,
      })
    }
    return choices
  })
  const danglingPartition = partitions.some((_, index) => partitionNeedsSide(partitions, index))
  const canAddPartitionMiddle =
    partitionMiddleGaps.length > 0 && (partitions.length < MAX_PARTITIONS || danglingPartition)
  const shelfStopForColumn = (columnIndex: number) => {
    const lowest = lowestShelfInGap(columnIndex)
    return lowest && lowest.yBottom >= MIN_ZONE_CLEAR_MM ? lowest : null
  }
  const evenPartChoices = (columnIndex: number): number[] => {
    const bay = layout.columns[columnIndex]
    if (!bay) return []
    const underShelf = shelfStopForColumn(columnIndex) != null
    const inside = underShelf
      ? partitions.filter((p) => p.stopsAtShelf != null && p.gapIndex === columnIndex).length
      : layout.partitions.filter((p) => p.xLeft > bay.x0 + 0.5 && p.xRight < bay.x1 - 0.5).length
    return [2, 3, 4].filter((parts) => {
      const count = parts - 1
      const opening = (bay.innerW - count * params.thickness) / parts
      return opening >= MIN_ZONE_CLEAR_MM && partitions.length - inside + count <= MAX_PARTITIONS
    })
  }
  return {
    partitionMiddleGaps, shelfBandsForColumn, partitionPlaceChoices, danglingPartition, canAddPartitionMiddle,
    shelfStopForColumn, evenPartChoices,
  }
}
