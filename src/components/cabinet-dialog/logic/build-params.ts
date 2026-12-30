import {
  DEFAULT_KITCHEN_BASE_PARAMS, DEFAULT_RAIL_WIDTH, type DoorCount, type DoorSpan, parseBoxParams,
  parseKitchenBaseParams, parseKitchenWallParams, parseNightstandParams, parseSectionParams, parseWardrobeParams,
  threeDoorSlidingEdges,
} from '@/lib/cabinets'
import { parseBedParams } from '@/lib/cabinets/bed'
import { spanDoorHingeLines } from '@/lib/cabinets/compose'
import { DEFAULT_SHELF_PIN_COLOR } from '@/lib/cabinets/shelf-pins'
import {
  DEFAULT_VANITY_PARAMS, mergeKneePartitions, parseVanityParams, VANITY_BACK_RAIL_MM, vanityOpening,
} from '@/lib/cabinets/vanity'
import type { CabinetFields } from '@/components/cabinet-dialog/logic/fields'
import { mmNum } from '@/components/cabinet-dialog/logic/mm'
import { fittingsFromMovable } from '@/components/cabinet-dialog/logic/movable-shelves'
import { railsToSpecs } from '@/components/cabinet-dialog/logic/rails'
import { serializeZoneUi } from '@/components/cabinet-dialog/logic/zones'
import { withoutHingedDoors } from '@/lib/cabinets/zones'

/** The cabinet's settings from what is typed and chosen in the dialog, checked by its own type. */
export function cabinetParams(fields: CabinetFields) {
  const {
    typeId, bedMattressLength, bedMattressWidth, bedSideHeight, thickness, bedLift, bedLiftDampers, bedHeadboard,
    bedHeadboardHeight, colors, depth, fixedShelves, partitions, depthMode, movableShelves, shelfCount, zoneUi,
    cutFromOneBoard, hasBack, nailBack, clothesRails, doorCount, doorStyle, slidingDoorCount, slidingEdges,
    slidingUpperTrackColor, slidingLowerTrackColor, slidingHandleSkuId, slidingCapSkuId, slidingSoftCloseLeft,
    slidingSoftCloseRight, drawerFrontHeights, includeHandles, handleSku, handleOverrides, pullPlace, slideKind,
    slideLength, drawerMeasureLevel, externalDoors, innerDrawerFronts, innerDrawerSetback, innerDoors, doorSpan,
    dimFontScale, shelfFrontInset, doorMirror, doorHinges, boardMirror, width, knee, kneeWidth, legSide, height,
    useLegs, plinthCount, plinthHeight, legHeight, topStyle, backRailHeight, noBase, topOver, bottomOver,
    bottomRaise, hangers, hasHood, hoodShape, hoodDiameter, hoodRectW, hoodRectD, hoodHeight, hoodMotors, led,
    ledPower, laidDuct, doorTopGap, bottlePullout,
  } = fields
  if (typeId === 'bed') {
    const bed = parseBedParams({
      mattressLength: parseInt(bedMattressLength, 10),
      mattressWidth: parseInt(bedMattressWidth, 10),
      sideHeight: parseInt(bedSideHeight, 10),
      thickness: parseInt(thickness, 10),
      liftMechanism: bedLift,
      liftDampers: bedLiftDampers,
      headboard: bedHeadboard,
      headboardHeight: parseInt(bedHeadboardHeight, 10),
      colors,
    })
    return {
      ...bed,
      drawerFrontHeights: [] as number[],
      doorCount: 0 as DoorCount,
      shelfCount: 0,
      movableShelves: [] as never[],
      fixedShelves: [] as never[],
      partitions: [] as never[],
      doorSpan: 'full' as const,
      zones: {} as Record<string, never>,
      hasClothesRail: false,
      clothesRails: [] as never[],
      cutFromOneBoard: false,
    }
  }
  const inputDepth = parseInt(depth, 10)
  const inputThickness = parseInt(thickness, 10)

  const hasSplit = fixedShelves.length > 0 || partitions.length > 0
  const noDoors = depthMode === 'no-doors'
  const movable = fittingsFromMovable(hasSplit ? [] : movableShelves, hasSplit ? 0 : shelfCount)
  const zoneMap = hasSplit ? serializeZoneUi(zoneUi, cutFromOneBoard) : {}
  const fittings = {
    shelfCount: movable.shelfCount,
    movableShelves: movable.movableShelves,
    hasBack,
    nailBack: hasBack && nailBack,
    hasClothesRail: hasSplit ? false : clothesRails.length > 0,
    clothesRails: hasSplit ? [] : railsToSpecs(clothesRails),
    doorCount: noDoors ? 0 : doorCount,
    doorStyle: noDoors ? 'hinged' : typeId === 'wardrobe' ? 'sliding' : doorStyle,
    depthMode,
    slidingDoorCount: noDoors ? 2 : slidingDoorCount,
    slidingEdges: noDoors ? [] : slidingDoorCount === 3 ? threeDoorSlidingEdges() : slidingEdges,
    slidingUpperTrackColor,
    slidingLowerTrackColor,
    slidingHandleSkuId,
    slidingCapSkuId,
    slidingSoftCloseLeft: Math.max(0, parseInt(slidingSoftCloseLeft, 10) || 0),
    slidingSoftCloseRight: Math.max(0, parseInt(slidingSoftCloseRight, 10) || 0),
    drawerFrontHeights: drawerFrontHeights.map((s) => parseInt(s, 10) || 0).filter((n) => n > 0),
    cutFromOneBoard,
    includeHandles,
    handleSku,
    handleOverrides,
    ...(pullPlace ? { pullPlace } : {}),
    slideKind,
    slideLength,
    drawerMeasureLevel,
    externalDoors,
    innerDrawerFronts,
    ...(innerDrawerSetback.trim() !== '' && Number.isFinite(Number(innerDrawerSetback))
      ? { innerDrawerSetback: Math.max(0, Math.round(Number(innerDrawerSetback))) }
      : {}),
    innerDoors,
    fixedShelves: fixedShelves
      .map((s) => ({
        from: s.from,
        fromFace: s.fromFace,
        toFace: s.toFace,
        offsetMm: mmNum(s.offsetMm),
        columnIndex: s.columnIndex,
        fromShelf: s.fromShelf,
        ...(s.bayPath ? { bayPath: s.bayPath } : {}),
        ...(s.opening === 'top' || s.opening === 'bottom' ? { opening: s.opening } : {}),
        ...(s.spanPaths && s.spanPaths.length >= 2 ? { spanPaths: s.spanPaths } : {}),
      }))
      .filter((s) => s.from === 'middle' || s.offsetMm > 0),
    partitions: partitions
      .map((s) => ({
        from: s.from,
        fromPartition: s.from === 'middle' ? null : s.fromPartition,
        fromFace: s.fromFace,
        toFace: s.toFace,
        offsetMm: s.from === 'middle' ? 0 : mmNum(s.offsetMm),
        ...(s.gapIndex != null ? { gapIndex: s.gapIndex } : {}),
        ...(s.stopsAtShelf != null ? { stopsAtShelf: s.stopsAtShelf } : {}),
        ...(s.startsAtShelf != null ? { startsAtShelf: s.startsAtShelf } : {}),
        ...(s.afterShelves != null ? { afterShelves: s.afterShelves } : {}),
        ...(s.splitsPath ? { splitsPath: s.splitsPath } : {}),
      }))
      .filter((s) => s.from === 'middle' || s.offsetMm > 0),
    doorSpan: hasSplit ? doorSpan : 'full' as DoorSpan,
    zones: noDoors ? withoutHingedDoors(zoneMap) : zoneMap,
    dimFontScale,
    shelfFrontInset: Math.max(0, parseInt(shelfFrontInset, 10) || 0),
    doorMirror,
    ...(Object.keys(doorHinges).length > 0 ? { doorHinges } : {}),
    boardMirror,
  }
  if (typeId === 'vanity') {
    const opening = vanityOpening({
      width: parseInt(width, 10) || 0,
      thickness: inputThickness,
      knee,
      kneeWidth: parseInt(kneeWidth, 10) || 0,
      legSide,
    })
    const parts =
      opening && !opening.error
        ? mergeKneePartitions(fittings.partitions, opening.dividers)
        : fittings.partitions
    return parseVanityParams({
      width: parseInt(width, 10),
      height: parseInt(height, 10),
      depth: inputDepth,
      thickness: inputThickness,
      useLegs: knee === 'none' ? useLegs : false,
      plinthCount,
      plinthHeight: parseInt(plinthHeight, 10),
      legHeight,
      colors,
      topStyle,
      railWidth: DEFAULT_RAIL_WIDTH,
      ...fittings,
      partitions: parts,
      knee,
      kneeWidth: opening && !opening.error ? opening.knee : parseInt(kneeWidth, 10) || DEFAULT_VANITY_PARAMS.kneeWidth,
      legSide,
      backRailHeight: parseInt(backRailHeight, 10) || VANITY_BACK_RAIL_MM,
    })
  }
  if (typeId === 'nightstand') {
    return parseNightstandParams({
      width: parseInt(width, 10),
      height: parseInt(height, 10),
      depth: inputDepth,
      thickness: inputThickness,
      useLegs,
      plinthCount,
      plinthHeight: parseInt(plinthHeight, 10),
      legHeight,
      colors,
      topStyle,
      railWidth: DEFAULT_RAIL_WIDTH,
      ...fittings,
    })
  }
  if (typeId === 'box') {
    return parseBoxParams({
      width: parseInt(width, 10),
      height: parseInt(height, 10),
      depth: inputDepth,
      thickness: inputThickness,
      useLegs: useLegs && !noBase,
      noBase,
      topOver,
      bottomOver: noBase && bottomOver,
      bottomRaise: noBase && !bottomOver ? Math.max(0, parseInt(bottomRaise, 10) || 0) : 0,
      hangers,
      plinthCount,
      plinthHeight: parseInt(plinthHeight, 10),
      legHeight,
      colors,
      topStyle,
      railWidth: DEFAULT_RAIL_WIDTH,
      ...fittings,
      doorStyle: 'hinged',
    })
  }
  if (typeId === 'section') {
    return parseSectionParams({
      width: parseInt(width, 10),
      height: parseInt(height, 10),
      depth: inputDepth,
      thickness: inputThickness,
      useLegs: false,
      plinthCount,
      plinthHeight: parseInt(plinthHeight, 10),
      colors,
      topStyle,
      railWidth: DEFAULT_RAIL_WIDTH,
      ...fittings,
    })
  }
  if (typeId === 'wardrobe') {
    return parseWardrobeParams({
      width: parseInt(width, 10),
      height: parseInt(height, 10),
      depth: inputDepth,
      thickness: inputThickness,
      useLegs: false,
      plinthCount,
      plinthHeight: parseInt(plinthHeight, 10),
      colors,
      topStyle,
      railWidth: DEFAULT_RAIL_WIDTH,
      ...fittings,
      doorStyle: depthMode === 'no-doors' ? 'hinged' : 'sliding',
      doorCount: depthMode === 'no-doors' ? 0 : 2,
    })
  }
  if (typeId === 'kitchen-wall') {
    return parseKitchenWallParams({
      width: parseInt(width, 10),
      height: parseInt(height, 10),
      depth: inputDepth,
      thickness: inputThickness,
      hasHood,
      hoodShape,
      hoodDiameter: parseInt(hoodDiameter, 10),
      hoodRectW: parseInt(hoodRectW, 10),
      hoodRectD: parseInt(hoodRectD, 10),
      hoodHeight: parseInt(hoodHeight, 10),
      hoodMotors,
      led: led ?? '',
      ledPower,
      duct: laidDuct.own && !hasHood ? null : laidDuct.duct,
      colors,
      ...fittings,
    })
  }

  return parseKitchenBaseParams({
    width: parseInt(width, 10),
    height: parseInt(height, 10),
    depth: inputDepth,
    thickness: inputThickness,
    legHeight,
    railWidth: DEFAULT_KITCHEN_BASE_PARAMS.railWidth,
    topStyle,
    doorTopGap,
    colors,
    ...fittings,
    bottlePullout,
  })
}

/** With what any type may have. Added after the type's own check of the settings, which keeps only what it knows. */
export function withCommonParams(
  built: ReturnType<typeof cabinetParams>,
  fields: CabinetFields,
  hingeLines: ReturnType<typeof spanDoorHingeLines>,
) {
  const { shelfPinColorId, hingeKind, appliances, pieceFinishes, carcassFinishId, frontFinishId } = fields
  return {
    ...built,
    ...(shelfPinColorId !== DEFAULT_SHELF_PIN_COLOR ? { shelfPinColor: shelfPinColorId } : {}),
    ...(hingeLines.length > 0 ? { spanDoorHingeLines: hingeLines } : {}),
    ...(hingeKind ? { hingeKind } : {}),
    ...(Object.keys(appliances).length > 0 ? { appliances } : {}),
    ...(Object.keys(pieceFinishes).length > 0 ? { pieceFinishes } : {}),
    ...(carcassFinishId ? { carcassFinishId } : {}),
    ...(frontFinishId ? { frontFinishId } : {}),
  }
}
export type CabinetParams = ReturnType<typeof withCommonParams>
