import { type DoorCount, MAX_CLOTHES_RAILS, shelvesForColumn, type ZoneFittings } from '@/lib/cabinets'
import {
  concatMovable, fittingsFromMovable, type MovableShelfUi, movableToUi,
} from '@/components/cabinet-dialog/logic/movable-shelves'
import { type ClothesRailUi, newClothesRail, railsToSpecs, railToUi } from '@/components/cabinet-dialog/logic/rails'

// What is in each opening of a divided cabinet, as the dialog keeps it.

export type ZoneUi = {
  shelfCount: number
  movableShelves: MovableShelfUi[]
  doorCount: DoorCount
  drawerFrontHeights: string[]
  cutFromOneBoard: boolean
  hasClothesRail: boolean
  clothesRails: ClothesRailUi[]
}

export function emptyZoneUi(): ZoneUi {
  return {
    shelfCount: 0,
    movableShelves: [],
    doorCount: 0,
    drawerFrontHeights: [],
    cutFromOneBoard: false,
    hasClothesRail: false,
    clothesRails: [],
  }
}

export function parseZoneUi(raw: ZoneFittings | undefined): ZoneUi {
  if (!raw) return emptyZoneUi()
  const clothesRails = (raw.clothesRails ?? []).map(railToUi)
  const hasRail = clothesRails.length > 0 || raw.hasClothesRail
  return {
    shelfCount: raw.shelfCount,
    movableShelves: (raw.movableShelves ?? []).map(movableToUi),
    doorCount: raw.doorCount,
    drawerFrontHeights: raw.drawerFrontHeights.map(String),
    cutFromOneBoard: raw.cutFromOneBoard,
    clothesRails: hasRail && clothesRails.length === 0 ? [newClothesRail(0, 0)] : clothesRails,
    hasClothesRail: hasRail,
  }
}

export function zoneUiToParams(z: ZoneUi): ZoneFittings {
  const { shelfCount, movableShelves } = fittingsFromMovable(z.movableShelves, z.shelfCount)
  const clothesRails = railsToSpecs(z.clothesRails)
  return {
    shelfCount,
    movableShelves,
    doorCount: z.doorCount,
    drawerFrontHeights: z.drawerFrontHeights.map((s) => parseInt(s, 10) || 0).filter((n) => n > 0),
    cutFromOneBoard: z.cutFromOneBoard,
    clothesRails,
    hasClothesRail: clothesRails.length > 0,
  }
}

export function zoneOf(ui: Record<string, ZoneUi>, id: string): ZoneUi {
  return ui[id] ?? emptyZoneUi()
}

export function zoneUiFromFittings(zones: Partial<Record<string, ZoneFittings>> | undefined): Record<string, ZoneUi> {
  const out: Record<string, ZoneUi> = {
    bottom: emptyZoneUi(),
    middle: emptyZoneUi(),
    top: emptyZoneUi(),
  }
  if (!zones) return out
  for (const [k, v] of Object.entries(zones)) {
    out[k] = parseZoneUi(v)
  }
  return out
}

export function serializeZoneUi(ui: Record<string, ZoneUi>, cutFromOneBoard: boolean): Record<string, ZoneFittings> {
  const out: Record<string, ZoneFittings> = {}
  for (const [k, v] of Object.entries(ui)) {
    out[k] = { ...zoneUiToParams(v), cutFromOneBoard }
  }
  return out
}

export function splitColumnZones(z: Record<string, ZoneUi>, colIndex: number): Record<string, ZoneUi> {
  const bottomId = `c${colIndex}-bottom`
  if (z[bottomId]) return z
  return {
    ...z,
    [bottomId]: { ...zoneOf(z, `c${colIndex}`) },
    [`c${colIndex}-middle`]: emptyZoneUi(),
    [`c${colIndex}-top`]: emptyZoneUi(),
  }
}

export function mergeColumnZones(z: Record<string, ZoneUi>, colIndex: number): Record<string, ZoneUi> {
  const bottom = zoneOf(z, `c${colIndex}-bottom`)
  const middle = zoneOf(z, `c${colIndex}-middle`)
  const top = zoneOf(z, `c${colIndex}-top`)
  const withDoor = [top, middle, bottom].find((p) => p.doorCount > 0)
  const next = { ...z }
  delete next[`c${colIndex}-bottom`]
  delete next[`c${colIndex}-middle`]
  delete next[`c${colIndex}-top`]
  next[`c${colIndex}`] = {
    shelfCount: bottom.shelfCount + middle.shelfCount + top.shelfCount,
    movableShelves: concatMovable([bottom.movableShelves, middle.movableShelves, top.movableShelves]),
    doorCount: withDoor?.doorCount ?? 0,
    drawerFrontHeights: [
      ...top.drawerFrontHeights,
      ...middle.drawerFrontHeights,
      ...bottom.drawerFrontHeights,
    ],
    cutFromOneBoard: bottom.cutFromOneBoard || middle.cutFromOneBoard || top.cutFromOneBoard,
    clothesRails: [...bottom.clothesRails, ...middle.clothesRails, ...top.clothesRails].slice(
      0,
      MAX_CLOTHES_RAILS,
    ),
    hasClothesRail:
      bottom.clothesRails.length + middle.clothesRails.length + top.clothesRails.length > 0 ||
      bottom.hasClothesRail ||
      middle.hasClothesRail ||
      top.hasClothesRail,
  }
  return next
}

type Opening = { id: string; x0: number; x1: number; y0: number; y1: number }

/** After a new shelf: what was in an opening stays where it was, in the part it stands on. */
export function zonesInPlace(z: Record<string, ZoneUi>, before: Opening[], after: Opening[]): Record<string, ZoneUi> {
  const out = { ...z }
  for (const { id } of [...before, ...after]) out[id] = emptyZoneUi()
  for (const zone of before) {
    const now = after.find((one) => zone.x0 > one.x0 - 1 && zone.x0 < one.x1 && zone.y0 > one.y0 - 1 && zone.y0 < one.y1 - 1)
    if (now) out[now.id] = zoneOf(z, zone.id)
  }
  return out
}

export function remapZonesAfterFixedChange(
  z: Record<string, ZoneUi>,
  prev: { columnIndex: number | null }[],
  next: { columnIndex: number | null }[],
  colCount: number,
): Record<string, ZoneUi> {
  if (colCount <= 1) return z
  let out = z
  for (let c = 0; c < colCount; c++) {
    const had = shelvesForColumn(prev, c).length > 0
    const has = shelvesForColumn(next, c).length > 0
    if (!had && has) out = splitColumnZones(out, c)
    else if (had && !has) out = mergeColumnZones(out, c)
  }
  return out
}
