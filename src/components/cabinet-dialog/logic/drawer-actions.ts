import {
  type CabinetZoneId, canCombineAdjacentZoneFronts, canCombineFronts, drawerFrontsAreEven, fillDrawerFrontHeights,
  MAX_DRAWERS, zoneStackOpeningHeight,
} from '@/lib/cabinets'
import { zoneInVanityKnee } from '@/lib/cabinets/vanity'
import { filledDrawerRows } from '@/components/cabinet-dialog/logic/drawer-rows'
import type { FormBase } from '@/components/cabinet-dialog/logic/form-base'
import { zoneOf } from '@/components/cabinet-dialog/logic/zones'

/** The heights of the drawer fronts: sharing them equally, fixing one, and cutting them from one board. */
export function drawerActions(form: FormBase) {
  const {
    drawerFrontHeights, hasSplit, layout, zoneUi, isSlidingCabinet, doorSpan, doorCount, locksOf, drawerFrontH,
    drawerBottomGap, innerDrawerFronts, innerDoors, effectiveExternalDoors, kneeOpening, setDrawerFrontHeights,
    patchZone, setLocks, setZoneUi,
  } = form
  // At most MAX_DRAWERS drawers in one opening, not in the whole cabinet: a vanity with a middle
  // drawer, four on the left and more on the right is fine.
  const drawerRoomLeft =
    drawerFrontHeights.length < MAX_DRAWERS ||
    (hasSplit && !layout.error && layout.zones.some((z) => zoneOf(zoneUi, z.id).drawerFrontHeights.length < MAX_DRAWERS))

  const parseDrawerRows = (rows: string[]) =>
    rows.map((s) => parseInt(s, 10) || 0).filter((n) => n > 0)

  const fullDrawerHasDoor = isSlidingCabinet ? false : !hasSplit || doorSpan === 'full' ? doorCount > 0 : false
  const fullDrawerNums = parseDrawerRows(drawerFrontHeights)
  /** What „Разпредели поравно“ makes of one stack: the fixed fronts stay, the rest share equally. */
  const spreadRows = (key: string, frontH: number, rows: string[], bottomGap: number) =>
    filledDrawerRows(frontH, parseDrawerRows(rows).length, false, bottomGap, rows, locksOf(key))
  const sameRows = (a: string[], b: string[]) =>
    a.length === b.length && a.every((v, i) => (parseInt(v, 10) || 0) === (parseInt(b[i], 10) || 0))
  const canEqualizeFull =
    fullDrawerNums.length >= 1 &&
    !fullDrawerHasDoor &&
    (locksOf('full').length > 0
      ? !sameRows(spreadRows('full', drawerFrontH, drawerFrontHeights, drawerBottomGap), drawerFrontHeights)
      : !drawerFrontsAreEven(drawerFrontH, fullDrawerNums, drawerBottomGap))
  const zoneEqualizeIds = hasSplit
    ? layout.zones
        .filter((z) => {
          const heights = parseDrawerRows(zoneOf(zoneUi, z.id).drawerFrontHeights)
          const hasDoor = isSlidingCabinet ? false : doorSpan === 'zones' && zoneOf(zoneUi, z.id).doorCount > 0
          const opening = zoneStackOpeningHeight(z, innerDrawerFronts, innerDoors)
          const bottomGap = z.y0 <= 0.5 ? drawerBottomGap : 0
          const rows = zoneOf(zoneUi, z.id).drawerFrontHeights
          return (
            heights.length >= 1 &&
            !hasDoor &&
            (locksOf(z.id).length > 0
              ? !sameRows(spreadRows(z.id, opening, rows, bottomGap), rows)
              : !drawerFrontsAreEven(opening, heights, bottomGap))
          )
        })
        .map((z) => z.id)
    : []
  const canEqualizeDrawers = canEqualizeFull || zoneEqualizeIds.length > 0
  const adjacentCombine = hasSplit && canCombineAdjacentZoneFronts(layout.zones)
  const showCombineFronts =
    !effectiveExternalDoors &&
    (canCombineFronts(
      fullDrawerNums.length,
      innerDrawerFronts !== innerDoors ? 0 : fullDrawerHasDoor ? doorCount : 0,
    ) ||
      (hasSplit &&
        layout.zones.some((z) =>
          canCombineFronts(
            parseDrawerRows(zoneOf(zoneUi, z.id).drawerFrontHeights).length,
            innerDrawerFronts !== innerDoors
              ? 0
              : doorSpan === 'zones'
                ? zoneOf(zoneUi, z.id).doorCount
                : 0,
          ),
        )) ||
      adjacentCombine)

  /** The opening a stack of fronts fills, or null when a door is under the drawers (nothing to fill). */
  const drawerStackOf = (key: string): { frontH: number; bottomGap: number; rows: string[] } | null => {
    if (key === 'full') {
      if (fullDrawerHasDoor) return null
      return { frontH: drawerFrontH, bottomGap: drawerBottomGap, rows: drawerFrontHeights }
    }
    const zone = layout.zones.find((row) => row.id === key)
    if (!zone) return null
    const cur = zoneOf(zoneUi, key)
    const hasDoor = isSlidingCabinet ? false : doorSpan === 'zones' && cur.doorCount > 0
    if (hasDoor || zoneInVanityKnee(zone, kneeOpening)) return null
    return {
      frontH: zoneStackOpeningHeight(zone, innerDrawerFronts, innerDoors),
      bottomGap: zone.y0 <= 0.5 ? drawerBottomGap : 0,
      rows: cur.drawerFrontHeights,
    }
  }
  const writeDrawerRows = (key: string, rows: string[]) => {
    if (key === 'full') setDrawerFrontHeights(rows)
    else patchZone(key as CabinetZoneId, { drawerFrontHeights: rows })
  }
  /**
   * A typed height fixes that front. When the drawers fill their opening, the other unfixed fronts
   * share what is left equally at once; if that leaves them too little, only the typed one changes.
   */
  const commitDrawerHeight = (key: string, index: number, height: number) => {
    const stack = drawerStackOf(key)
    const rows = (key === 'full' ? drawerFrontHeights : zoneOf(zoneUi, key as CabinetZoneId).drawerFrontHeights).map((v, j) =>
      j === index ? String(height) : v,
    )
    const locks = locksOf(key).includes(index) ? locksOf(key) : [...locksOf(key), index]
    setLocks(key, locks)
    if (!stack || height <= 0) {
      writeDrawerRows(key, rows)
      return
    }
    const heights = rows.map((v) => parseInt(v, 10) || 0)
    const spread = fillDrawerFrontHeights(stack.frontH, heights, heights.map((_, j) => locks.includes(j)), stack.bottomGap)
    writeDrawerRows(key, spread ? spread.map(String) : rows)
  }
  const toggleDrawerLock = (key: string, index: number) => {
    const locks = locksOf(key)
    setLocks(key, locks.includes(index) ? locks.filter((j) => j !== index) : [...locks, index])
  }

  const equalizeDrawers = () => {
    if (canEqualizeFull) {
      setDrawerFrontHeights(spreadRows('full', drawerFrontH, drawerFrontHeights, drawerBottomGap))
    }
    if (zoneEqualizeIds.length > 0) {
      setZoneUi((z) => {
        const next = { ...z }
        for (const id of zoneEqualizeIds) {
          const zone = layout.zones.find((row) => row.id === id)
          if (!zone) continue
          const cur = zoneOf(next, id)
          next[id] = {
            ...cur,
            drawerFrontHeights: spreadRows(
              id,
              zoneStackOpeningHeight(zone, innerDrawerFronts, innerDoors),
              cur.drawerFrontHeights,
              zone.y0 <= 0.5 ? drawerBottomGap : 0,
            ),
          }
        }
        return next
      })
    }
  }
  return {
    drawerRoomLeft, parseDrawerRows, fullDrawerHasDoor, fullDrawerNums, canEqualizeDrawers, adjacentCombine,
    showCombineFronts, commitDrawerHeight, toggleDrawerLock, equalizeDrawers,
  }
}
