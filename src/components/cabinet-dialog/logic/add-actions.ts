import {
  type CabinetZoneId, DEFAULT_DRAWER_FRONT_HEIGHT, MAX_CLOTHES_RAILS, MAX_DRAWERS, placeableHeightOpenings,
  remainingShelfOpenings, zoneHeightOpenings, zoneStackOpeningHeight,
} from '@/lib/cabinets'
import { zoneInVanityKnee } from '@/lib/cabinets/vanity'
import { filledDrawerRows } from '@/components/cabinet-dialog/logic/drawer-rows'
import type { FormBase } from '@/components/cabinet-dialog/logic/form-base'
import { movableShelfActions } from '@/components/cabinet-dialog/logic/movable-shelf-actions'
import {
  displayedMovable, parseShelfOriginTarget, partialOpening, rowsToSpecs, shelfFromChosenOrigin,
} from '@/components/cabinet-dialog/logic/movable-shelves'
import { partitionActions } from '@/components/cabinet-dialog/logic/partition-actions'
import {
  type FrontTarget, largestOpeningIndex, parseBetweenTarget, parsePinGapTarget, parseRailGapTarget, type PendingAdd,
  zoneForBetweenPair,
} from '@/components/cabinet-dialog/logic/pending-add'
import { railPlaces } from '@/components/cabinet-dialog/logic/rail-places'
import { newClothesRail, newMiddleRail, placeEvenLowerRails } from '@/components/cabinet-dialog/logic/rails'
import { movableShelfPlaces } from '@/components/cabinet-dialog/logic/shelf-places'
import { zoneOf } from '@/components/cabinet-dialog/logic/zones'

/** „Добави“: at once when there is one place for it, otherwise it asks where. */
export function addActions(
  form: FormBase &
    ReturnType<typeof partitionActions> &
    ReturnType<typeof movableShelfPlaces> &
    ReturnType<typeof movableShelfActions> &
    ReturnType<typeof railPlaces>,
) {
  const {
    pendingAdd, addMiddlePartition, setEvenPartitionError, setPendingAdd, applyEvenPartitions, layout,
    setZoneUi, params, innerH, cabinetPinOpenings, addPinShelfRows, addCabinetPinShelf,
    isSlidingCabinet, hasSplit, doorSpan, doorCount, setDrawerFrontHeights, drawerFrontH, drawerBottomGap, locksOf,
    zoneUi, kneeOpening, patchZone, innerDrawerFronts, innerDoors, setDoorSpan, setDoorCount, clearZoneDoors,
    setClothesRails, floorDropMm, cabinetRailOpenings, cabinetPlaceablePinOpenings,
  } = form
  const applyPending = (target: FrontTarget) => {
    if (!pendingAdd) return
    if (pendingAdd.kind === 'partition-middle') {
      const above = /^part-above:(\d+):(\d+)$/.exec(target)
      if (above) {
        addMiddlePartition(Number(above[1]), null, Number(above[2]))
        return
      }
      const below = /^part-below:(\d+):(\d+)$/.exec(target)
      if (below) {
        addMiddlePartition(Number(below[1]), Number(below[2]))
        return
      }
      const m = /^part-gap:(\d+)$/.exec(target)
      addMiddlePartition(m ? Number(m[1]) : 0)
      return
    }
    if (pendingAdd.kind === 'partition-even') {
      const side = /^part-even-side:(\d+)$/.exec(target)
      if (side) {
        setEvenPartitionError(null)
        setPendingAdd({ kind: 'partition-even', column: Number(side[1]) })
        return
      }
      const count = /^part-even-count:(\d+)$/.exec(target)
      if (count && pendingAdd.column != null) applyEvenPartitions(pendingAdd.column, Number(count[1]))
      return
    }
    if (pendingAdd.kind === 'shelf') {
      const middle = pendingAdd.middle === true
      const shelfOrigin = !middle ? parseShelfOriginTarget(target) : null
      if (shelfOrigin) {
        const zone = layout.zones.find((row) => row.id === shelfOrigin.zoneId)
        if (zone) {
          setZoneUi((z) => {
            const cur = zoneOf(z, zone.id)
            const rows = displayedMovable(cur.movableShelves, cur.shelfCount, zone.innerH, params.thickness)
            const nextRows = [
              ...rows,
              shelfFromChosenOrigin(shelfOrigin.origin),
            ]
            return { ...z, [zone.id]: { ...cur, movableShelves: nextRows, shelfCount: nextRows.length } }
          })
        }
        setPendingAdd(null)
        return
      }
      const pinGap = parsePinGapTarget(target)
      if (pinGap) {
        const openings = pinGap.zoneId
          ? zoneHeightOpenings(layout.zones.find((row) => row.id === pinGap.zoneId) ?? {
              innerH,
              y0: 0,
              movable: [],
              rails: [],
            })
          : cabinetPinOpenings
        const gap = openings.find((o) => o.index === pinGap.gapIndex)
        const zone = pinGap.zoneId ? layout.zones.find((row) => row.id === pinGap.zoneId) : layout.zones[0]
        const zoneH = zone?.innerH ?? innerH
        const opening = partialOpening(gap, zoneH)
        if (pinGap.zoneId) {
          setZoneUi((z) => {
            const cur = zoneOf(z, pinGap.zoneId!)
            const nextRows = addPinShelfRows(
              zoneH,
              cur.movableShelves,
              cur.shelfCount,
              middle,
              pinGap.gapIndex,
              opening,
              zone?.movable ?? [],
            )
            return { ...z, [pinGap.zoneId!]: { ...cur, movableShelves: nextRows, shelfCount: nextRows.length } }
          })
        } else {
          addCabinetPinShelf(middle, pinGap.gapIndex, opening)
        }
        setPendingAdd(null)
        return
      }
      const between = parseBetweenTarget(target)
      const zoneId = between
        ? zoneForBetweenPair(layout.zones, between.colIndex, between.pairIndex)?.id
        : target === 'full'
          ? undefined
          : target
      if (target === 'full' && !between) {
        setZoneUi((z) => {
          const next = { ...z }
          for (const zone of layout.zones) {
            const cur = zoneOf(next, zone.id)
            const nextRows = addPinShelfRows(
              zone.innerH,
              cur.movableShelves,
              cur.shelfCount,
              middle,
              undefined,
              undefined,
              zone.movable,
            )
            next[zone.id] = { ...cur, movableShelves: nextRows, shelfCount: nextRows.length }
          }
          return next
        })
      } else if (zoneId) {
        const zone = layout.zones.find((row) => row.id === zoneId)
        const zoneH = zone?.innerH ?? innerH
        const openings =
          middle && zone ? placeableHeightOpenings(zoneHeightOpenings(zone), params.thickness) : []
        const only = openings[0]
        const fullHeight = !only || (only.start <= 0.5 && only.end >= zoneH - 0.5)
        const gi = middle && !fullHeight ? only?.index : undefined
        const opening = middle ? partialOpening(only, zoneH) : undefined
        setZoneUi((z) => {
          const cur = zoneOf(z, zoneId)
          const nextRows = addPinShelfRows(
            zoneH,
            cur.movableShelves,
            cur.shelfCount,
            middle,
            gi,
            opening,
            zone?.movable ?? [],
          )
          return { ...z, [zoneId]: { ...cur, movableShelves: nextRows, shelfCount: nextRows.length } }
        })
      }
    } else if (pendingAdd.kind === 'drawer') {
      if (target === 'full') {
        const hasDoor = isSlidingCabinet ? false : !hasSplit || doorSpan === 'full' ? doorCount > 0 : false
        setDrawerFrontHeights((rows) =>
          hasDoor
            ? [...rows, String(DEFAULT_DRAWER_FRONT_HEIGHT)]
            : filledDrawerRows(drawerFrontH, rows.length + 1, false, drawerBottomGap, rows, locksOf('full')),
        )
      } else {
        const cur = zoneOf(zoneUi, target)
        // This opening is full; the others may still take one.
        if (cur.drawerFrontHeights.length >= MAX_DRAWERS) {
          setPendingAdd(null)
          return
        }
        const hasDoor = isSlidingCabinet ? false : doorSpan === 'zones' && cur.doorCount > 0
        const zone = layout.zones.find((z) => z.id === target)
        const n = cur.drawerFrontHeights.length + 1
        const hang = zone != null && zoneInVanityKnee(zone, kneeOpening)
        if (zone && !hasDoor && !hang) {
          patchZone(target, {
            drawerFrontHeights: filledDrawerRows(
              // With the drawer in it: an empty opening does not say which fronts it will have.
              zoneStackOpeningHeight({ ...zone, drawerFrontHeights: [DEFAULT_DRAWER_FRONT_HEIGHT] }, innerDrawerFronts, innerDoors),
              n,
              false,
              zone.y0 <= 0.5 ? drawerBottomGap : 0,
              cur.drawerFrontHeights,
              locksOf(target),
            ),
          })
        } else {
          patchZone(target, {
            drawerFrontHeights: [...cur.drawerFrontHeights, String(DEFAULT_DRAWER_FRONT_HEIGHT)],
          })
        }
      }
    } else if (pendingAdd.kind === 'door') {
      if (target === 'full') {
        setDoorSpan('full')
        setDoorCount(pendingAdd.count)
        clearZoneDoors()
      } else {
        setDoorSpan('zones')
        setDoorCount(0)
        patchZone(target, { doorCount: pendingAdd.count })
      }
    } else if (pendingAdd.kind === 'rail') {
      const middle = pendingAdd.middle === true
      const railGap = parseRailGapTarget(target)
      const pushRail = (id: CabinetZoneId, gapIndex?: number) => {
        const cur = zoneOf(zoneUi, id)
        if (cur.clothesRails.length >= MAX_CLOTHES_RAILS) return cur
        const zone = layout.zones.find((z) => z.id === id)
        const nextRails = [
          ...cur.clothesRails,
          middle
            ? newMiddleRail(gapIndex)
            : newClothesRail(zone?.innerH ?? innerH, cur.clothesRails.length, gapIndex),
        ]
        return { ...cur, clothesRails: nextRails, hasClothesRail: true }
      }
      const defaultGapForZone = (id: CabinetZoneId): number | undefined => {
        const zone = layout.zones.find((z) => z.id === id)
        if (!zone) return undefined
        const cur = zoneOf(zoneUi, id)
        const rows = displayedMovable(cur.movableShelves, cur.shelfCount, zone.innerH, params.thickness)
        const openings = remainingShelfOpenings(
          rowsToSpecs(rows),
          zone.innerH,
          params.thickness,
          cur.shelfCount,
        )
        return largestOpeningIndex(openings)
      }
      if (railGap) {
        if (railGap.zoneId) {
          patchZone(railGap.zoneId, pushRail(railGap.zoneId, railGap.gapIndex))
        } else {
          setClothesRails((rows) =>
            rows.length >= MAX_CLOTHES_RAILS
              ? rows
              : [
                  ...rows,
                  middle
                    ? newMiddleRail(railGap.gapIndex)
                    : newClothesRail(innerH, rows.length, railGap.gapIndex),
                ],
          )
        }
      } else if (target === 'full') {
        setZoneUi((z) => {
          const next = { ...z }
          for (const zone of layout.zones) {
            next[zone.id] = pushRail(zone.id, defaultGapForZone(zone.id))
          }
          return next
        })
      } else {
        patchZone(target, pushRail(target, defaultGapForZone(target)))
      }
    } else if (pendingAdd.kind === 'rail-even') {
      const placeIn = (id: CabinetZoneId) => {
        const zone = layout.zones.find((z) => z.id === id)
        const cur = zoneOf(zoneUi, id)
        if (!zone) return cur
        const shelfRows = displayedMovable(cur.movableShelves, cur.shelfCount, zone.innerH, params.thickness)
        const openings = remainingShelfOpenings(
          rowsToSpecs(shelfRows),
          zone.innerH,
          params.thickness,
          cur.shelfCount,
        )
        const nextRails = placeEvenLowerRails(
          cur.clothesRails,
          openings,
          zone.innerH,
          zone.y0 <= 0.5 ? floorDropMm : 0,
        )
        return { ...cur, clothesRails: nextRails, hasClothesRail: nextRails.length > 0 }
      }
      if (target === 'full') {
        setZoneUi((z) => {
          const next = { ...z }
          for (const zone of layout.zones) next[zone.id] = placeIn(zone.id)
          return next
        })
      } else {
        patchZone(target, placeIn(target))
      }
    }
    setPendingAdd(null)
  }

  const startAdd = (next: PendingAdd) => {
    if (next.kind === 'rail-even') {
      if (hasSplit && !layout.error) {
        setPendingAdd(next)
        return
      }
      setClothesRails((rows) => placeEvenLowerRails(rows, cabinetRailOpenings, innerH, floorDropMm))
      return
    }
    if (next.kind === 'shelf') {
      if (hasSplit && !layout.error) {
        setPendingAdd(next)
        return
      }
      if (next.middle && cabinetPlaceablePinOpenings.length > 1) {
        setPendingAdd(next)
        return
      }
      addCabinetPinShelf(next.middle === true)
      return
    }
    if (hasSplit && !layout.error) {
      setPendingAdd(next)
      return
    }
    if (next.kind === 'drawer') {
      setDrawerFrontHeights((rows) =>
        !isSlidingCabinet && doorCount > 0
          ? [...rows, String(DEFAULT_DRAWER_FRONT_HEIGHT)]
          : filledDrawerRows(drawerFrontH, rows.length + 1, false, drawerBottomGap, rows, locksOf('full')),
      )
    }
    else if (next.kind === 'door') setDoorCount(next.count)
    else if (next.kind === 'rail') {
      if (cabinetRailOpenings.length > 1) {
        setPendingAdd(next)
        return
      }
      setClothesRails((rows) =>
        rows.length >= MAX_CLOTHES_RAILS
          ? rows
          : [...rows, next.middle ? newMiddleRail() : newClothesRail(innerH, rows.length)],
      )
    }
  }
  return { applyPending, startAdd }
}
