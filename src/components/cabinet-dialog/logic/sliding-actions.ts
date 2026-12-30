import { oneSideSlidingEdges, shelfFrontInsetMm, threeDoorPartitionOffsets, threeDoorSlidingEdges } from '@/lib/cabinets'
import type { FormBase } from '@/components/cabinet-dialog/logic/form-base'
import { emptyZoneUi } from '@/components/cabinet-dialog/logic/zones'

/** Sliding doors: equal sides behind them, and shelves drawn back from the tracks. */
export function slidingActions(form: FormBase) {
  const {
    innerW, params, innerDrawerFronts, partitions, setZoneUi, zoneUi, shelfCount, movableShelves, clothesRails,
    drawerFrontHeights, setShelfCount, setMovableShelves, setClothesRails, setDrawerFrontHeights, setPartitions,
    typeId, setShelfFrontInset, setSlidingDoorCount, setDoorCount, setSlidingEdges, setDoorSpan, setDepthMode,
    setPendingAdd, clearZoneDoors, slidingBayMode,
  } = form
  const splitEqualBays = (count: 2 | 3) => {
    if (count === 3) {
      const plan = threeDoorPartitionOffsets(innerW, params.thickness, [], innerDrawerFronts, 'equal')
      if (plan.offsets) applySlidingBays(plan.offsets)
      return
    }
    applySlidingBays([(innerW - params.thickness) / 2])
  }

  const applySlidingBays = (offsets: number[]) => {
    if (partitions.length === 0) {
      setZoneUi({
        ...zoneUi,
        c0: {
          ...emptyZoneUi(),
          shelfCount,
          movableShelves,
          clothesRails,
          hasClothesRail: clothesRails.length > 0,
          drawerFrontHeights,
        },
        c1: emptyZoneUi(),
        c2: emptyZoneUi(),
      })
      setShelfCount(0)
      setMovableShelves([])
      setClothesRails([])
      setDrawerFrontHeights([])
    }
    setPartitions(
      offsets.map((off) => ({
        from: 'left' as const,
        fromPartition: null,
        fromFace: 'right' as const,
        toFace: 'left' as const,
        offsetMm: String(off),
      })),
    )
  }

  function alignShelfInset(nextSliding: boolean) {
    if (typeId !== 'wardrobe' && typeId !== 'section') return
    setShelfFrontInset((cur) => {
      const n = Number(cur)
      const slidingDefault = shelfFrontInsetMm({ doorStyle: 'sliding' })
      const sideDefault = shelfFrontInsetMm({ doorStyle: 'hinged' })
      if (nextSliding && n === sideDefault) return String(slidingDefault)
      if (!nextSliding && n === slidingDefault) return String(sideDefault)
      return cur
    })
  }

  /** Two or three sliding doors, with the usual edges for so many. */
  const pickSlidingDoors = (count: 2 | 3) => {
    setSlidingDoorCount(count)
    setDoorCount(2)
    setSlidingEdges(count === 3 ? threeDoorSlidingEdges() : oneSideSlidingEdges())
    if (typeId === 'section') {
      setDoorSpan('full')
      if (count === 3) setDepthMode((mode) => (mode === 'no-doors' ? 'without-door' : mode))
      setPendingAdd(null)
      clearZoneDoors()
    }
    if (slidingBayMode === 'equal') splitEqualBays(count)
  }
  return { splitEqualBays, applySlidingBays, pickSlidingDoors, alignShelfInset }
}
