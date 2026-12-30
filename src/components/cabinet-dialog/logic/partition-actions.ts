import {
  defaultPartitionFaces, defaultPartitionOffsetMm, evenBayDividerSpecs, MAX_CLOTHES_RAILS, MAX_PARTITIONS, partitionGapOpenings,
} from '@/lib/cabinets'
import type { FormBase } from '@/components/cabinet-dialog/logic/form-base'
import { evenOffsetField, mmNum } from '@/components/cabinet-dialog/logic/mm'
import { concatMovable } from '@/components/cabinet-dialog/logic/movable-shelves'
import { partitionPlaces } from '@/components/cabinet-dialog/logic/partition-places'
import { newMiddlePartition, partitionToUi, type PartitionUi } from '@/components/cabinet-dialog/logic/partitions'
import { withoutRow } from '@/components/cabinet-dialog/logic/rows'
import { emptyZoneUi, zoneOf, type ZoneUi } from '@/components/cabinet-dialog/logic/zones'

/** Adding pages: what was in the cabinet moves with its side. */
export function partitionActions(form: FormBase & ReturnType<typeof partitionPlaces>) {
  const {
    fixedShelves, setZoneUi, zoneUi, shelfCount, movableShelves, clothesRails, setDoorSpan, doorCount,
    setShelfCount, setMovableShelves, setClothesRails, partitions, layout, setPendingAdd, setEvenPartitionError,
    setPartitions, setFixedShelves, params, shelfStopForColumn, innerW, setDrawerFrontHeights, doorSpan, setDoorCount,
    setCutFromOneBoard,
  } = form
  const remapZonesForNewPartition = (alreadyCount: number) => {
    if (alreadyCount === 0) {
      if (fixedShelves.length > 0) {
        setZoneUi((z) => ({
          ...z,
          'c0-bottom': zoneOf(z, 'bottom'),
          'c0-middle': zoneOf(z, 'middle'),
          'c0-top': zoneOf(z, 'top'),
          'c1-bottom': emptyZoneUi(),
          'c1-middle': emptyZoneUi(),
          'c1-top': emptyZoneUi(),
        }))
      } else {
        setZoneUi({
          ...zoneUi,
          c0: {
            ...emptyZoneUi(),
            shelfCount,
            movableShelves,
            clothesRails,
            hasClothesRail: clothesRails.length > 0,
          },
          c1: emptyZoneUi(),
        })
        setDoorSpan(doorCount > 0 ? 'full' : 'zones')
        setShelfCount(0)
        setMovableShelves([])
        setClothesRails([])
      }
      return
    }
    const nextCol = alreadyCount + 1
    if (fixedShelves.some((s) => s.columnIndex == null)) {
      setZoneUi((z) => ({
        ...z,
        [`c${nextCol}-bottom`]: emptyZoneUi(),
        [`c${nextCol}-middle`]: emptyZoneUi(),
        [`c${nextCol}-top`]: emptyZoneUi(),
      }))
    } else {
      setZoneUi((z) => ({ ...z, [`c${nextCol}`]: emptyZoneUi() }))
    }
  }

  const addMiddlePartition = (gapIndex?: number, stopsAtShelf?: number | null, startsAtShelf?: number | null) => {
    if (partitions.length >= MAX_PARTITIONS) return
    if (stopsAtShelf == null && startsAtShelf == null) remapZonesForNewPartition(partitions.length)
    const parentPath =
      stopsAtShelf == null && startsAtShelf == null && layout.columns.length > 1
        ? layout.columns[gapIndex ?? 0]?.path ?? ''
        : ''
    setPendingAdd(null)
    setEvenPartitionError(null)
    setPartitions((rows) =>
      rows.length >= MAX_PARTITIONS
        ? rows
        : [
            ...rows,
            {
              ...newMiddlePartition(gapIndex, stopsAtShelf, parentPath),
              ...(startsAtShelf != null ? { startsAtShelf } : {}),
              ...(stopsAtShelf != null || startsAtShelf != null ? { afterShelves: fixedShelves.length } : {}),
            },
          ],
    )
  }

  const shiftZonesAfterEvenSplit = (columnIndex: number, columnShift: number) => {
    if (columnShift === 0) return
    const hasColumnZones = Object.keys(zoneUi).some((id) => /^c\d+/.test(id))
    if (!hasColumnZones) {
      if (fixedShelves.length > 0) {
        setZoneUi((z) => {
          const next: Record<string, ZoneUi> = {
            ...z,
            'c0-bottom': zoneOf(z, 'bottom'),
            'c0-middle': zoneOf(z, 'middle'),
            'c0-top': zoneOf(z, 'top'),
          }
          for (let col = 1; col <= columnShift; col++) {
            next[`c${col}-bottom`] = emptyZoneUi()
            next[`c${col}-middle`] = emptyZoneUi()
            next[`c${col}-top`] = emptyZoneUi()
          }
          return next
        })
      } else {
        setZoneUi({
          ...zoneUi,
          c0: {
            ...emptyZoneUi(),
            shelfCount,
            movableShelves,
            clothesRails,
            hasClothesRail: clothesRails.length > 0,
          },
          ...Object.fromEntries(
            Array.from({ length: columnShift }, (_, i) => [`c${i + 1}`, emptyZoneUi()]),
          ),
        })
        setDoorSpan(doorCount > 0 ? 'full' : 'zones')
        setShelfCount(0)
        setMovableShelves([])
        setClothesRails([])
      }
      return
    }
    const shelfRows = fixedShelves.some((s) => s.columnIndex == null)
    setZoneUi((z) => {
      const next: Record<string, ZoneUi> = { ...z }
      const entries = Object.entries(z).flatMap(([id, value]) => {
        const match = /^c(\d+)(-.*)?$/.exec(id)
        if (!match || !value) return []
        return [{ id, col: Number(match[1]), rest: match[2] ?? '', value }]
      })
      entries.sort((a, b) => (columnShift > 0 ? b.col - a.col : a.col - b.col))
      for (const item of entries) {
        if (item.col <= columnIndex) continue
        const newId = `c${item.col + columnShift}${item.rest}`
        next[newId] = item.value
        if (newId !== item.id) delete next[item.id]
      }
      if (columnShift > 0) {
        for (let i = 1; i <= columnShift; i++) {
          const col = columnIndex + i
          if (shelfRows) {
            next[`c${col}-bottom`] = emptyZoneUi()
            next[`c${col}-middle`] = emptyZoneUi()
            next[`c${col}-top`] = emptyZoneUi()
          } else {
            next[`c${col}`] = emptyZoneUi()
          }
        }
      }
      return next
    })
    setFixedShelves((rows) =>
      rows.map((row) =>
        row.columnIndex != null && row.columnIndex > columnIndex
          ? { ...row, columnIndex: row.columnIndex + columnShift }
          : row,
      ),
    )
  }

  const applyEvenPartitions = (columnIndex: number, parts: number) => {
    const bay = layout.columns[columnIndex]
    if (!bay) return
    const specs = partitions.map((row) => ({
      from: row.from,
      fromPartition: row.from === 'middle' ? null : row.fromPartition,
      fromFace: row.fromFace,
      toFace: row.toFace,
      offsetMm: row.from === 'middle' ? 0 : mmNum(row.offsetMm),
      ...(row.from === 'middle' && row.gapIndex != null ? { gapIndex: row.gapIndex } : {}),
      ...(row.stopsAtShelf != null ? { stopsAtShelf: row.stopsAtShelf } : {}),
      ...(row.startsAtShelf != null ? { startsAtShelf: row.startsAtShelf } : {}),
      ...(row.afterShelves != null ? { afterShelves: row.afterShelves } : {}),
      ...(row.splitsPath ? { splitsPath: row.splitsPath } : {}),
    }))
    const result = evenBayDividerSpecs(
      specs,
      layout.partitions,
      bay.x0,
      bay.x1,
      parts,
      params.thickness,
      columnIndex,
      shelfStopForColumn(columnIndex)?.specIndex,
      bay.path,
      fixedShelves.length,
    )
    if (result.error) {
      setEvenPartitionError(result.error)
      return
    }
    shiftZonesAfterEvenSplit(columnIndex, result.columnShift)
    setPartitions(
      result.specs.map((spec) => {
        const ui = partitionToUi(spec)
        if (spec.from !== 'middle') ui.offsetMm = evenOffsetField(spec.offsetMm)
        return ui
      }),
    )
    setEvenPartitionError(null)
    setPendingAdd(null)
  }

  const measuredPartitionOffset = (r: PartitionUi): string => {
    if (r.from !== 'middle' && mmNum(r.offsetMm) > 0) return r.offsetMm
    return String(defaultPartitionOffsetMm(innerW, params.thickness, Math.max(0, partitions.length - 1)))
  }

  const centerPartitionInCurrentBay = (specIndex: number, currentRow?: PartitionUi): PartitionUi => {
    const prior = layout.partitions.filter((p) => p.specIndex < specIndex)
    const openings = partitionGapOpenings(prior, innerW)
    const current = layout.partitions.find((p) => p.specIndex === specIndex)
    const partial = layout.partialPartitions.find((p) => p.specIndex === specIndex)
    let gi = partial?.columnIndex ?? 0
    if (current && openings.length > 0) {
      const mid = (current.xLeft + current.xRight) / 2
      const found = openings.findIndex((o) => mid >= o.start && mid <= o.end)
      gi = found >= 0 ? found : 0
    }
    return {
      ...newMiddlePartition(gi, currentRow?.stopsAtShelf, currentRow?.splitsPath),
      ...(currentRow?.stopsAtShelf != null ? { stopsAtShelf: currentRow.stopsAtShelf } : {}),
      ...(currentRow?.startsAtShelf != null ? { startsAtShelf: currentRow.startsAtShelf } : {}),
      ...(currentRow?.afterShelves != null ? { afterShelves: currentRow.afterShelves } : {}),
    }
  }
  /** Takes page `i` out. Without pages the openings become one again, or stay only over and under the shelves. */
  const removePartition = (i: number) => {
    const remaining = withoutRow(partitions, i).map((row): PartitionUi => {
      if (row.fromPartition == null || row.fromPartition < i) return row
      if (row.fromPartition > i) return { ...row, fromPartition: row.fromPartition - 1 }
      return { ...row, fromPartition: null, from: 'left', ...defaultPartitionFaces('left') }
    })
    if (remaining.length === 0 && fixedShelves.length === 0) {
      const columns = [0, 1, 2, 3].map((c) => zoneOf(zoneUi, `c${c}`))
      setShelfCount(columns.reduce((n, z) => n + z.shelfCount, 0))
      setMovableShelves(concatMovable(columns.map((z) => z.movableShelves)))
      setDrawerFrontHeights(columns.flatMap((z) => z.drawerFrontHeights))
      setClothesRails(columns.flatMap((z) => z.clothesRails).slice(0, MAX_CLOTHES_RAILS))
      if (doorSpan === 'zones') setDoorCount(columns.find((z) => z.doorCount > 0)?.doorCount ?? 0)
      setCutFromOneBoard(columns.some((z) => z.cutFromOneBoard))
    } else if (remaining.length === 0) {
      setZoneUi((z) => ({ ...z, bottom: zoneOf(z, 'c0-bottom'), middle: zoneOf(z, 'c0-middle'), top: zoneOf(z, 'c0-top') }))
      setFixedShelves((rows) => rows.map((row) => ({ ...row, columnIndex: null })))
    }
    setPartitions(remaining)
  }
  return {
    removePartition, remapZonesForNewPartition, addMiddlePartition, applyEvenPartitions, measuredPartitionOffset,
    centerPartitionInCurrentBay,
  }
}
