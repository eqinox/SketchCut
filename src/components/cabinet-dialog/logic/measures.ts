import {
  assessThreeSlidingDoors, fittingsCountsFromParams, flushCarcassDepth, frontDoorOverhang, kitchenBaseFrontTopExtra,
  kitchenClearInnerH, measureNightstand, parseKitchenBaseParams, parseNightstandParams, slideRunnerDepth,
  SLIDING_DRAWER_FROM_BOTTOM_MM,
} from '@/lib/cabinets'
import { cabinetSizeError } from '@/lib/cabinets/resize'
import { vanityOpening, type VanityParams } from '@/lib/cabinets/vanity'
import type { CabinetParams } from '@/components/cabinet-dialog/logic/build-params'
import type { CabinetFields } from '@/components/cabinet-dialog/logic/fields'
import type { CabinetSettings } from '@/components/cabinet-dialog/props'
import { cabinetInterior, isPlinthBoxType, topBetweenSides } from '@/lib/cabinets/interior'

/** What the cabinet comes out like: its kind, its openings and the height left for doors and drawers. */
export function cabinetMeasures(form: CabinetFields & { params: CabinetParams; settings: CabinetSettings }) {
  const {
    typeId, bottlePullout, doorStyle, depthMode, params, topOver, shelfFrontInset, legHeight, topStyle, doorTopGap,
    innerDrawerFronts, innerDoors, slidingDoorCount, slidingBayMode, settings, externalDoors,
  } = form
  const bottles = typeId === 'kitchen-base' && bottlePullout
  const isKitchenCarcass = typeId === 'kitchen-base' || typeId === 'kitchen-wall'
  const isPlinthBox = isPlinthBoxType(typeId)
  const hasFittings = isKitchenCarcass || isPlinthBox
  const isSlidingCabinet = typeId === 'wardrobe' || (typeId === 'section' && doorStyle === 'sliding')
  const slidingLocksDepth = isSlidingCabinet && depthMode !== 'no-doors'
  const nsMeasure =
    isKitchenCarcass || typeId === 'bed'
      ? null
      : measureNightstand(params as ReturnType<typeof parseNightstandParams>, topBetweenSides(typeId, { topOver }))
  const slidePanelD = nsMeasure
    ? isSlidingCabinet
      ? nsMeasure.partitionD
      : nsMeasure.sideD
    : params.depth
  const slideOverlayMm =
    isSlidingCabinet &&
    !(params as { innerDrawerFronts?: boolean }).innerDrawerFronts &&
    (params as { drawerFrontHeights?: number[] }).drawerFrontHeights?.some((h) => h > 0)
      ? frontDoorOverhang(params.thickness)
      : 0
  const slideDepth = slideRunnerDepth(slidePanelD, isSlidingCabinet, slideOverlayMm)
  const shelfFromPartition = nsMeasure?.sliding === true
  const shelfReferenceD = isKitchenCarcass
    ? flushCarcassDepth(params.depth, params.thickness, depthMode)
    : !nsMeasure
      ? params.depth
      : shelfFromPartition
        ? nsMeasure.partitionD
        : nsMeasure.sideD
  const shelfInsetValue = Math.max(0, parseInt(shelfFrontInset, 10) || 0)
  const shelfCutDepth = Math.max(params.thickness, shelfReferenceD - shelfInsetValue)
  const innerH =
    typeId === 'kitchen-base'
      ? kitchenClearInnerH(params.height, params.thickness, (params as ReturnType<typeof parseKitchenBaseParams>).topStyle)
      : typeId === 'kitchen-wall'
        ? params.height - 2 * params.thickness
        : typeId === 'bed'
          ? params.height
          : nsMeasure!.innerH
  const floorDropMm =
    typeId === 'kitchen-wall'
      ? 0
      : typeId === 'kitchen-base'
        ? legHeight + params.thickness
        : (nsMeasure?.supportH ?? 0) + params.thickness
  const topBoardCaption =
    typeId === 'kitchen-base'
      ? topStyle === 'rails'
        ? 'блендата'
        : topStyle === 'panel'
          ? 'плоскостта'
          : 'горе'
      : topStyle === 'panel'
        ? 'плота'
        : 'горе'
  const topOriginLabel =
    topBoardCaption === 'плота'
      ? 'Плот'
      : topBoardCaption === 'блендата'
        ? 'Бленда'
        : topBoardCaption === 'плоскостта'
          ? 'Плоскост'
          : 'Отгоре'
  const innerW = isKitchenCarcass || typeId === 'bed' ? params.width - 2 * params.thickness : nsMeasure!.innerW
  // A kitchen base leaves more under the worktop (5 mm instead of 3): the fronts start that much lower.
  const frontTopExtra = typeId === 'kitchen-base' ? kitchenBaseFrontTopExtra(doorTopGap) : 0
  const frontH = isKitchenCarcass || typeId === 'bed' ? params.height - frontTopExtra : nsMeasure!.frontHeight
  const overlayFrontH = isSlidingCabinet ? innerH : frontH
  const layout = cabinetInterior(typeId, params, { innerH, innerW, box: nsMeasure, sliding: isSlidingCabinet })
  const innerFrontH = layout.insetFrontH
  const drawerFrontH = innerDrawerFronts ? innerFrontH : overlayFrontH
  const doorFrontH = innerDoors ? innerFrontH : overlayFrontH
  const drawerBottomGap = isSlidingCabinet ? SLIDING_DRAWER_FROM_BOTTOM_MM : 0
  const kneeOpening = typeId === 'vanity' ? vanityOpening(params as VanityParams) : null
  const threeDoorCheck =
    isSlidingCabinet && slidingDoorCount === 3 && depthMode !== 'no-doors'
      ? assessThreeSlidingDoors({
          innerW,
          thickness: params.thickness,
          columns: layout.columns,
          drawerColumns: [
            ...new Set(
              layout.zones
                .filter((z) => z.drawerFrontHeights.some((h) => h > 0))
                .map((z) => z.colIndex),
            ),
          ],
          fullWidthDrawers: layout.fullDrawerFrontHeights.length > 0,
          insetDrawers: innerDrawerFronts,
          bayMode: slidingBayMode,
          currentOffsets: (() => {
            const xs = [...layout.partitions].sort((a, b) => a.xLeft - b.xLeft)
            return xs.length >= 2 ? ([xs[0].xLeft, xs[1].xLeft] as [number, number]) : null
          })(),
        })
      : null
  const error = cabinetSizeError(typeId, params, layout, overlayFrontH, drawerBottomGap, {
    drawers: innerDrawerFronts,
    doors: innerDoors,
    innerH: innerFrontH,
  })
  const counts = fittingsCountsFromParams(params)
  const projectExternalDoors = settings.hardware.externalDoors
  const effectiveExternalDoors = projectExternalDoors || externalDoors
  const hasSplit = (params.fixedShelves?.length ?? 0) > 0 || (params.partitions?.length ?? 0) > 0
  return {
    bottles, hasFittings, isPlinthBox, isSlidingCabinet, slidingLocksDepth, nsMeasure, slidePanelD, slideOverlayMm,
    slideDepth, shelfFromPartition, shelfInsetValue, shelfCutDepth, innerH, floorDropMm, topBoardCaption,
    topOriginLabel, innerW, frontTopExtra, drawerFrontH, doorFrontH, drawerBottomGap, layout, kneeOpening,
    threeDoorCheck, error, counts, projectExternalDoors, effectiveExternalDoors, hasSplit,
  }
}
export type CabinetMeasures = ReturnType<typeof cabinetMeasures>
