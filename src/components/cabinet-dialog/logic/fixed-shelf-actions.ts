import { defaultShelfFaces, type InteriorLayout, MAX_CLOTHES_RAILS, MIN_ZONE_CLEAR_MM } from '@/lib/cabinets'
import { cabinetInterior } from '@/lib/cabinets/interior'
import { exactMm } from '@/lib/utils'
import { type ShelfPlace, shelfWhere } from '@/components/cabinet-dialog/logic/fixed-shelf-places'
import { type FixedShelfUi, isWholeSideShelf } from '@/components/cabinet-dialog/logic/fixed-shelves'
import type { FormBase } from '@/components/cabinet-dialog/logic/form-base'
import { mmNum } from '@/components/cabinet-dialog/logic/mm'
import { concatMovable } from '@/components/cabinet-dialog/logic/movable-shelves'
import { emptyZoneUi, remapZonesAfterFixedChange, zoneOf, zonesInPlace } from '@/components/cabinet-dialog/logic/zones'

/** Adding and changing fixed shelves: what was in the cabinet moves to the opening it falls in. */
export function fixedShelfActions(form: FormBase) {
  const {
    partitions, fixedShelves, setZoneUi, shelfCount, movableShelves, clothesRails, setDoorSpan, doorCount,
    setShelfCount, setMovableShelves, setClothesRails, zoneUi, setDrawerFrontHeights, doorSpan, setDoorCount,
    setCutFromOneBoard, setPendingAdd, setFixedShelves, layout, innerH, innerW, nsMeasure, isSlidingCabinet, typeId, params,
  } = form
  /** `after`: the openings with the new shelf, when one was added. */
  const commitFixedShelves = (next: FixedShelfUi[], after?: InteriorLayout) => {
    const colCount = partitions.length + 1
    if (after && fixedShelves.length + partitions.length > 0) {
      setZoneUi((z) => zonesInPlace(z, layout.zones, after.zones))
    } else if (partitions.length === 0) {
      if (fixedShelves.length === 0 && next.length > 0) {
        setZoneUi({
          bottom: {
            ...emptyZoneUi(),
            shelfCount,
            movableShelves,
            clothesRails,
            hasClothesRail: clothesRails.length > 0,
          },
          middle: emptyZoneUi(),
          top: emptyZoneUi(),
        })
        setDoorSpan(doorCount > 0 ? 'full' : 'zones')
        setShelfCount(0)
        setMovableShelves([])
        setClothesRails([])
      } else if (fixedShelves.length > 0 && next.length === 0) {
        setShelfCount(
          zoneOf(zoneUi, 'bottom').shelfCount +
            zoneOf(zoneUi, 'middle').shelfCount +
            zoneOf(zoneUi, 'top').shelfCount,
        )
        setMovableShelves(
          concatMovable([
            zoneOf(zoneUi, 'bottom').movableShelves,
            zoneOf(zoneUi, 'middle').movableShelves,
            zoneOf(zoneUi, 'top').movableShelves,
          ]),
        )
        setDrawerFrontHeights([
          ...zoneOf(zoneUi, 'top').drawerFrontHeights,
          ...zoneOf(zoneUi, 'middle').drawerFrontHeights,
          ...zoneOf(zoneUi, 'bottom').drawerFrontHeights,
        ])
        setClothesRails(
          [
            ...zoneOf(zoneUi, 'bottom').clothesRails,
            ...zoneOf(zoneUi, 'middle').clothesRails,
            ...zoneOf(zoneUi, 'top').clothesRails,
          ].slice(0, MAX_CLOTHES_RAILS),
        )
        if (doorSpan === 'zones') {
          const first = [zoneOf(zoneUi, 'top'), zoneOf(zoneUi, 'middle'), zoneOf(zoneUi, 'bottom')].find(
            (z) => z.doorCount > 0,
          )
          setDoorCount(first?.doorCount ?? 0)
        }
        setCutFromOneBoard(zoneOf(zoneUi, 'bottom').cutFromOneBoard)
      }
    } else {
      setZoneUi((z) => remapZonesAfterFixedChange(z, fixedShelves.filter(isWholeSideShelf), next.filter(isWholeSideShelf), colCount))
    }
    setPendingAdd(null)
    setFixedShelves(next)
  }

  /**
   * A new shelf in these places, and why it cannot be there. It goes in the middle of what is free,
   * or where the pages it cuts hold no other shelf.
   */
  const newFixedShelf = (places: ShelfPlace[], middle = false): { row: FixedShelfUi; error: string | null; after?: InteriorLayout } => {
    const where = shelfWhere(places)
    const T = params.thickness
    const y0 = Math.max(...places.map((place) => place.y0))
    const y1 = Math.min(...places.map((place) => place.y1))
    const row = (from: FixedShelfUi['from'], offsetMm: number, fromShelf: number | null = null): FixedShelfUi => ({
      from, fromShelf, ...defaultShelfFaces(from), offsetMm: String(exactMm(offsetMm)), ...where,
    })
    const inside = (y1 - y0 - T) / 2
    /** Measured from the bottom of the opening, whichever opening that turns out to be. */
    const floors = [...new Set([y0, 0, ...layout.zones.filter((zone) => zone.path === places[0]?.path).map((zone) => zone.y0)])]
    const at = (y: number) => floors.filter((floor) => y - floor >= MIN_ZONE_CLEAR_MM).map((floor) => ({ row: row('bottom', y - floor), y }))
    const tries: { row: FixedShelfUi; y?: number }[] = []
    if (middle) tries.push({ row: row('middle', 0) }, ...at(y0 + inside))
    else {
      const [place] = places
      if (places.length === 1 && place!.whole) {
        // Over the last one there.
        const last = layout.shelves
          .filter((shelf) => isWholeSideShelf(shelf) && (place!.columnIndex == null || shelf.columnIndex == null || shelf.columnIndex === place!.columnIndex))
          .sort((a, b) => b.specIndex - a.specIndex)[0]
        if (last) tries.push({ row: row('bottom', Math.max(MIN_ZONE_CLEAR_MM, (innerH - last.yTop - T) / 2), last.specIndex) })
      } else {
        const under = layout.shelves.find((shelf) => Math.abs(shelf.yTop - y0) < 0.5 && y0 > 0.5)
        if (under) tries.push({ row: row('bottom', inside, under.specIndex), y: y0 + inside })
      }
      tries.push(...at(y0 + inside), ...[5, 3, 6, 2, 7, 1].flatMap((part) => at(Math.round(y0 + ((y1 - y0) * part) / 8))))
    }
    const first = tries[0]?.row ?? row('bottom', MIN_ZONE_CLEAR_MM)
    // Something else is wrong with the cabinet: this shelf cannot be judged.
    if (layout.error) return { row: first, error: null }
    let error: string | null = null
    for (const one of tries) {
      const index = params.fixedShelves.length
      const next = cabinetInterior(typeId, { ...params, fixedShelves: [...params.fixedShelves, { ...one.row, offsetMm: mmNum(one.row.offsetMm) }] }, {
        innerH, innerW, box: nsMeasure, sliding: isSlidingCabinet,
      })
      const shelf = next.shelves.find((candidate) => candidate.specIndex === index)
      if (!next.error && shelf && shelf.yBottom > y0 && shelf.yTop < y1 && (one.y == null || Math.abs(shelf.yBottom - one.y) < 1)) {
        return { row: one.row, error: null, after: next }
      }
      // Why it is not measured from the shelf under it is of no use to him.
      if (one.row.fromShelf == null) error ??= next.error
    }
    return { row: first, error: error ?? 'Тук няма място за още един рафт.' }
  }

  const addFixedShelf = (places: ShelfPlace[], middle = false) => {
    const { row, after } = newFixedShelf(places, middle)
    commitFixedShelves([...fixedShelves, row], after)
  }
  return { commitFixedShelves, newFixedShelf, addFixedShelf }
}
