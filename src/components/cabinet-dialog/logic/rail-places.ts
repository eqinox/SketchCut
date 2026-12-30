import { remainingShelfOpenings } from '@/lib/cabinets'
import type { FormBase } from '@/components/cabinet-dialog/logic/form-base'
import { displayedMovable, rowsToSpecs } from '@/components/cabinet-dialog/logic/movable-shelves'
import { parseRailGapTarget } from '@/components/cabinet-dialog/logic/pending-add'
import { zoneOf } from '@/components/cabinet-dialog/logic/zones'

/** Where a clothes rail can be added, when shelves already divide the height. */
export function railPlaces(form: FormBase) {
  const { movableShelves, shelfCount, innerH, params, pendingAdd, hasSplit, layout, zoneUi } = form
  const cabinetRailOpenings = remainingShelfOpenings(
    rowsToSpecs(displayedMovable(movableShelves, shelfCount, innerH, params.thickness)),
    innerH,
    params.thickness,
    shelfCount,
  )
  const railGapZoneExtras =
    pendingAdd?.kind === 'rail' && hasSplit
      ? layout.zones.flatMap((z) => {
          const cur = zoneOf(zoneUi, z.id)
          const rows = displayedMovable(cur.movableShelves, cur.shelfCount, z.innerH, params.thickness)
          const openings = remainingShelfOpenings(
            rowsToSpecs(rows),
            z.innerH,
            params.thickness,
            cur.shelfCount,
          )
          if (openings.length < 2) return []
          return openings.map((o) => ({
            id: `rail-gap:${z.id}:${o.index}`,
            label:
              openings.length === 2
                ? `${z.label} · ${o.index === 0 ? 'под рафта' : 'над рафта'}`
                : `${z.label} · ${o.label}`,
          }))
        })
      : []
  const railSplitZoneIds = new Set(
    railGapZoneExtras.map((e) => parseRailGapTarget(e.id)?.zoneId).filter((id): id is string => !!id),
  )
  const showCabinetRailParts =
    pendingAdd?.kind === 'rail' && !hasSplit && cabinetRailOpenings.length > 1
  return { cabinetRailOpenings, railGapZoneExtras, railSplitZoneIds, showCabinetRailParts }
}
