import { BED_MATTRESS_ALLOWANCE_MM, bedError, parseBedParams } from './bed'
import { parseBoxParams } from './box'
import { isCombinationType } from './compose'
import { BOTTLE_CABINET_WIDTH_MM, parseKitchenBaseParams } from './kitchen-base'
import { parseKitchenWallParams } from './kitchen-wall'
import {
  DOOR_CLEARANCE_TOP,
  DRAWER_DOOR_GAP,
  DRAWER_RAIL_BELOW_FRONT,
  equalDrawerFrontHeights,
  kitchenBaseFrontTopExtra,
  remainingFrontHeight,
} from './materials'
import { measureNightstand, parseNightstandParams } from './nightstand'
import { parseSectionParams } from './section'
import { SLIDING_DRAWER_FROM_BOTTOM_MM, type DoorStyle } from './sliding-doors'
import { kitchenClearInnerH, kitchenTopBetweenSides } from './types'
import { mergeKneePartitions, parseVanityParams, vanityKneeError, vanityOpening, type VanityParams } from './vanity'
import { parseWardrobeParams } from './wardrobe'
import { followsCabinets } from './kick'
import { dishwasherError, isDishwasherType } from './dishwasher'
import { isFillerType } from './filler'
import { fridgeError, isFridgeType } from './fridge'
import {
  allDrawerFrontHeights,
  frontStackOpeningHeight,
  layoutInterior,
  validateZoneFronts,
  zoneStackOpeningHeight,
  type InteriorLayout,
  type ZoneFittings,
} from './zones'

/** What is wrong with a cabinet's sizes, in words for the user, or null when it can be made. */
export function cabinetSizeError(
  typeId: string,
  p: {
    width: number
    height: number
    depth: number
    thickness: number
    drawerFrontHeights: number[]
    doorCount: number
    doorStyle?: DoorStyle
    useLegs?: boolean
    legHeight?: number
    plinthHeight?: number
  },
  layout: InteriorLayout,
  frontH: number,
  clearanceBottom = 0,
  inset?: { drawers?: boolean; doors?: boolean; innerH?: number },
): string | null {
  if (typeId === 'bed') return bedError(parseBedParams(p as unknown as Record<string, unknown>))
  if (typeId !== 'kitchen-base' && typeId !== 'kitchen-wall' && typeId !== 'nightstand' && typeId !== 'vanity' && typeId !== 'section' && typeId !== 'box' && typeId !== 'wardrobe') return null
  if (typeId === 'vanity') {
    const kneeErr = vanityKneeError(p as VanityParams, layout)
    if (kneeErr) return kneeErr
  }
  if (p.width <= p.thickness * 2) return 'Ширината трябва да е по-голяма от двете страници.'
  if (p.height <= p.thickness + 20) return 'Височината на корпуса е твърде малка.'
  if (p.depth <= 0 || p.width <= 0) return 'Въведи валидни размери.'
  if (p.thickness < 8 || p.thickness > 36) return 'Дебелината на плоскостта трябва да е между 8 и 36 мм.'
  const minFront = DRAWER_RAIL_BELOW_FRONT + 20
  const allDrawers = allDrawerFrontHeights(layout)
  for (const h of allDrawers) {
    if (h < minFront) return `Челото на чекмеджето трябва да е поне ${minFront} мм.`
  }
  const sliding = p.doorStyle === 'sliding' || typeId === 'wardrobe'
  const hingedDoors = sliding ? 0 : p.doorCount
  const zoneErr = validateZoneFronts(layout, frontH, clearanceBottom, inset)
  if (zoneErr) return zoneErr
  if (layout.shelves.length === 0 && layout.partitions.length === 0) {
    const opening = frontStackOpeningHeight(frontH, inset?.innerH ?? frontH, {
      insetDrawers: inset?.drawers,
      insetDoors: inset?.doors,
      hasDrawers: p.drawerFrontHeights.length > 0,
      hasDoors: hingedDoors > 0,
    })
    const leftover = remainingFrontHeight(opening, p.drawerFrontHeights, hingedDoors > 0, clearanceBottom)
    if (leftover < 0) {
      return clearanceBottom > 0
        ? `Челата на чекмеджетата не събират във височината (фуга ${DOOR_CLEARANCE_TOP} мм отгоре, ${clearanceBottom} мм от дъното заради релсата и ${DRAWER_DOOR_GAP} мм между тях).`
        : `Челата на чекмеджетата не събират във височината на корпуса (фуга ${DOOR_CLEARANCE_TOP} мм отгоре и ${DRAWER_DOOR_GAP} мм между тях).`
    }
    if (hingedDoors > 0 && leftover < 80) return 'Останалата височина за вратата е твърде малка.'
  }
  return null
}

export type CabinetSizes = { w: number; h: number; d: number }

type Params = Record<string, unknown>

/** The filled-in params of a cabinet on a plinth. */
function plinthParams(typeId: string, raw: Params) {
  if (typeId === 'vanity') return parseVanityParams(raw)
  if (typeId === 'section') return parseSectionParams(raw)
  if (typeId === 'box') return parseBoxParams(raw)
  if (typeId === 'wardrobe') return parseWardrobeParams(raw)
  return parseNightstandParams(raw)
}

function filledParams(typeId: string, raw: Params) {
  if (typeId === 'kitchen-base') return parseKitchenBaseParams(raw)
  if (typeId === 'kitchen-wall') return parseKitchenWallParams(raw)
  return plinthParams(typeId, raw)
}

/** The front the drawers and doors share: its measured opening, and the check on the whole cabinet. */
function measured(
  typeId: string,
  raw: Params,
): { error: string | null; opening: number; bottom: number; zoneOpenings: Map<string, number>; layout?: InteriorLayout; depth?: number } {
  if (typeId === 'bed') return { error: bedError(parseBedParams(raw)), opening: 0, bottom: 0, zoneOpenings: new Map() }
  const base = typeId === 'kitchen-base' ? parseKitchenBaseParams(raw) : null
  const wall = typeId === 'kitchen-wall' ? parseKitchenWallParams(raw) : null
  const box = base || wall ? null : plinthParams(typeId, raw)
  const params = (base ?? wall ?? box)!
  const insetFronts = params as { innerDrawerFronts?: boolean; innerDoors?: boolean }
  const sliding = typeId === 'wardrobe' || (typeId === 'section' && raw.doorStyle === 'sliding')
  const topInner = typeId === 'section' || typeId === 'wardrobe' || (typeId === 'box' && raw.topOver !== true)
  const m = box ? measureNightstand(box, topInner) : null
  const topExtra = base ? kitchenBaseFrontTopExtra(base.doorTopGap) : 0
  const innerH = m
    ? m.innerH
    : base
      ? kitchenClearInnerH(base.height, base.thickness, base.topStyle)
      : params.height - 2 * params.thickness
  const innerW = m ? m.innerW : params.width - 2 * params.thickness
  const frontH = sliding ? innerH : m ? m.frontHeight : params.height - topExtra
  const bottom = sliding ? SLIDING_DRAWER_FROM_BOTTOM_MM : 0
  const zones = params.zones ?? {}
  const layout = layoutInterior({
    innerH,
    innerW,
    thickness: params.thickness,
    fixedShelves: params.fixedShelves ?? [],
    partitions: params.partitions ?? [],
    doorSpan: params.doorSpan ?? 'full',
    doorCount: sliding ? 0 : params.doorCount,
    shelfCount: params.shelfCount,
    movableShelves: params.movableShelves,
    drawerFrontHeights: params.drawerFrontHeights,
    cutFromOneBoard: params.cutFromOneBoard,
    hasClothesRail: params.hasClothesRail,
    clothesRails: params.clothesRails,
    overlayCovers: m
      ? sliding
        ? { top: false, bottom: false }
        : { top: m.frontCoversTop, bottom: m.frontCoversBottom }
      : wall
        ? { top: true, bottom: true }
        : base && kitchenTopBetweenSides(base.topStyle)
          ? { topExtra }
          : { top: false, bottom: true, topExtra },
    zones: sliding ? Object.fromEntries(Object.entries(zones).map(([id, z]) => [id, z ? { ...z, doorCount: 0 as const } : z])) : zones,
  })
  const inset = { drawers: insetFronts.innerDrawerFronts, doors: insetFronts.innerDoors, innerH }
  const error = cabinetSizeError(typeId, params, layout, frontH, bottom, inset)
  const opening = frontStackOpeningHeight(frontH, innerH, {
    insetDrawers: inset.drawers,
    insetDoors: inset.doors,
    hasDrawers: true,
    hasDoors: !sliding && params.doorCount > 0,
  })
  const zoneOpenings = new Map(
    layout.zones.map((zone) => [zone.id, zoneStackOpeningHeight(zone, inset.drawers === true, inset.doors === true)]),
  )
  return { error, opening, bottom, zoneOpenings, layout, depth: m ? m.sideD : params.depth }
}

/** A compartment as an appliance sees it: its clear size, `open` with no door before it, `taken` by shelves or drawers. */
export type AppliancePlace = { id: string; label: string; w: number; h: number; d: number; open: boolean; taken: boolean }

/** The compartments of a kitchen cabinet or a box, from the bottom up. Other types hold no appliances. */
export function appliancePlace(typeId: string, params: Params): AppliancePlace[] {
  if (typeId !== 'kitchen-base' && typeId !== 'kitchen-wall' && typeId !== 'box') return []
  const { layout, depth = 0 } = measured(typeId, params)
  if (!layout || layout.error) return []
  const full = layout.fullDrawerFrontHeights.some((h) => h > 0) || params.bottlePullout === true
  return layout.zones.map((zone) => ({
    id: zone.id,
    label: zone.label,
    w: zone.innerW,
    h: zone.innerH,
    d: depth,
    open: zone.doorCount === 0 && layout.fullDoorCount === 0,
    taken: full || zone.drawerFrontHeights.some((h) => h > 0) || zone.movable.length > 0 || zone.rails.length > 0,
  }))
}

/** Whether the cabinet can be made as it is. */
export function cabinetError(typeId: string, params: Params): string | null {
  if (isCombinationType(typeId) || followsCabinets(typeId) || isFillerType(typeId)) return null
  if (isDishwasherType(typeId)) return dishwasherError(params)
  if (isFridgeType(typeId)) return fridgeError(params)
  return measured(typeId, params).error
}

/** The ids of the compartments, left to right. */
export function cabinetZones(typeId: string, params: Params): string[] {
  return [...measured(typeId, params).zoneOpenings.keys()]
}

/** `count` equal drawer fronts that fill the cabinet's front from top to bottom. */
export function evenDrawerFronts(typeId: string, params: Params, count: number): number[] {
  const m = measured(typeId, params)
  return equalDrawerFrontHeights(m.opening, count, m.bottom)
}

/** The same for one compartment. */
export function zoneDrawerFronts(typeId: string, params: Params, zoneId: string, count: number): number[] {
  return equalDrawerFrontHeights(measured(typeId, params).zoneOpenings.get(zoneId) ?? 0, count)
}

/** A stack of drawer fronts made `by` mm taller (or lower), shared out in proportion. */
function stretched(heights: unknown, by: number): number[] {
  const list = Array.isArray(heights) ? (heights as number[]) : []
  if (list.length === 0 || !list.every((h) => h > 0)) return list
  const sum = list.reduce((a, b) => a + b, 0)
  const target = Math.max(0, Math.round(sum + by))
  const out = list.map((h) => Math.floor((h * target) / sum))
  let spare = target - out.reduce((a, b) => a + b, 0)
  for (let i = 0; spare > 0; i = (i + 1) % out.length, spare--) out[i]! += 1
  return out
}

/** The sizes a cabinet is changed by: as typed in its own form. */
export function cabinetSizes(typeId: string, params: Params): CabinetSizes | null {
  if (isCombinationType(typeId)) return null
  const num = (key: string) => (typeof params[key] === 'number' ? (params[key] as number) : 0)
  if (typeId === 'bed') {
    const bed = parseBedParams(params)
    return { w: bed.width, h: bed.height, d: bed.depth }
  }
  return { w: num('width'), h: num('height'), d: num('depth') }
}

/**
 * The same cabinet in a new size. Doors, shelves and boards are worked out from the size anyway;
 * a stack of drawers with no door over it is stretched or shrunk so it fills the front as before,
 * and the pages beside a vanity's knee opening move with the width.
 */
export function resizeCabinet(typeId: string, params: Params, to: Partial<CabinetSizes>): { params: Params } | { error: string } {
  const now = cabinetSizes(typeId, params)
  if (!now) return { error: 'Комбинацията се сменя от нейните шкафове.' }
  const next = { ...now, ...to }
  if (![next.w, next.h, next.d].every((n) => Number.isFinite(n) && n > 0)) return { error: 'Въведи валиден размер.' }
  if (params.bottlePullout === true && next.w !== BOTTLE_CABINET_WIDTH_MM) return { error: `Шкафът за бутилки е винаги ${BOTTLE_CABINET_WIDTH_MM} мм широк.` }
  if (next.w > 6000 || next.d > 3000 || next.h > 4000) return { error: 'Размерът е твърде голям.' }
  if (typeId === 'bed') {
    if (next.h !== now.h) return { error: 'Височината на леглото се сменя от „Редактирай шкафа“.' }
    const out = {
      ...params,
      mattressWidth: next.w - BED_MATTRESS_ALLOWANCE_MM,
      mattressLength: next.d - BED_MATTRESS_ALLOWANCE_MM,
      width: next.w,
      depth: next.d,
    }
    const error = cabinetError(typeId, out)
    return error ? { error } : { params: out }
  }
  const out: Params = { ...params, width: next.w, height: next.h, depth: next.d }
  if (followsCabinets(typeId) || isFillerType(typeId)) return { params: out }
  if (isDishwasherType(typeId) || isFridgeType(typeId)) {
    const error = isFridgeType(typeId) ? fridgeError(out) : dishwasherError(out)
    return error ? { error } : { params: out }
  }
  if (typeId === 'vanity') {
    const vanity = parseVanityParams(out)
    const opening = vanityOpening(vanity)
    if (opening && !opening.error) out.partitions = mergeKneePartitions(vanity.partitions, opening.dividers)
  }
  if (next.h !== now.h) {
    const before = measured(typeId, params)
    const after = measured(typeId, out)
    const doors = typeof params.doorCount === 'number' ? params.doorCount : 0
    if (doors === 0) out.drawerFrontHeights = stretched(params.drawerFrontHeights, after.opening - before.opening)
    const zones = params.zones as Record<string, ZoneFittings | undefined> | undefined
    if (zones) {
      out.zones = Object.fromEntries(
        Object.entries(zones).map(([id, zone]) => {
          const from = before.zoneOpenings.get(id)
          const into = after.zoneOpenings.get(id)
          if (!zone || zone.doorCount > 0 || from == null || into == null) return [id, zone]
          return [id, { ...zone, drawerFrontHeights: stretched(zone.drawerFrontHeights, into - from) }]
        }),
      )
    }
  }
  // Drawers on the longest slides that fit get the longest ones for the new depth too.
  if (next.d !== now.d && typeof params.slideLength === 'number') {
    const longest = (p: Params) => (filledParams(typeId, { ...p, slideLength: 0 }) as { slideLength?: number }).slideLength
    if (longest(params) === params.slideLength) out.slideLength = longest(out)
  }
  const error = cabinetError(typeId, out)
  return error ? { error } : { params: out }
}
