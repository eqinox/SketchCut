import { placeableHeightOpenings, zoneHeightOpenings, zoneHeightSplitKind } from '@/lib/cabinets'
import type { FormBase } from '@/components/cabinet-dialog/logic/form-base'
import { betweenRowExtras, heightPartCaption, parsePinGapTarget } from '@/components/cabinet-dialog/logic/pending-add'

/** Where a movable shelf can be added, when shelves already divide the height. */
export function movableShelfPlaces(form: FormBase) {
  const { pendingAdd, layout, innerH, params, hasSplit } = form
  const middleBetweenExtras =
    pendingAdd?.kind === 'shelf' && pendingAdd.middle
      ? betweenRowExtras(layout.zones, layout.columns.length)
      : []
  const cabinetPinOpenings = zoneHeightOpenings(layout.zones[0] ?? { innerH, y0: 0, movable: [], rails: [] })
  const cabinetPlaceablePinOpenings = placeableHeightOpenings(cabinetPinOpenings, params.thickness)
  const cabinetPinSplitKind = zoneHeightSplitKind(layout.zones[0] ?? { movable: [], rails: [] })
  const pinGapZoneExtras =
    pendingAdd?.kind === 'shelf' && pendingAdd.middle === true && hasSplit
      ? layout.zones.flatMap((z) => {
          const openings = zoneHeightOpenings(z)
          const placeable = placeableHeightOpenings(openings, params.thickness)
          if (placeable.length < 2) return []
          const kind = zoneHeightSplitKind(z)
          return placeable.map((o) => ({
            id: `pin-gap:${z.id}:${o.index}`,
            label:
              placeable.length === 2
                ? `${z.label} · ${heightPartCaption(o, openings.length, kind)}`
                : `${z.label} · ${o.label}`,
          }))
        })
      : []
  const pinSplitZoneIds = new Set(
    pinGapZoneExtras.map((e) => parsePinGapTarget(e.id)?.zoneId).filter((id): id is string => !!id),
  )

  const showCabinetPinParts =
    pendingAdd?.kind === 'shelf' && !hasSplit && cabinetPlaceablePinOpenings.length > 1
  return {
    middleBetweenExtras, cabinetPinOpenings, cabinetPlaceablePinOpenings, cabinetPinSplitKind, pinGapZoneExtras,
    pinSplitZoneIds, showCabinetPinParts,
  }
}
