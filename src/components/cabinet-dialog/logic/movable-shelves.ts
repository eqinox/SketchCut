import { shiftShelfRef } from '@/components/cabinet-dialog/logic/fixed-shelves'
import {
  defaultFixedOffsetMm, defaultShelfFaces, evenShelfPlacements, MIN_ZONE_CLEAR_MM, type PanelFace,
} from '@/lib/cabinets'
import { exactMm, formatMm } from '@/lib/utils'
import { mmNum } from '@/components/cabinet-dialog/logic/mm'

// The rows of movable shelves in the dialog: made, measured one from another, removed.

export type MovableShelfUi = {
  from: 'bottom' | 'top' | 'middle'
  fromFace: PanelFace
  toFace: PanelFace
  offsetMm: string
  /** 0-based index of the shelf this one is measured from. Null = carcass. */
  fromShelf: number | null
  /** Remaining opening around exact-distance shelves and clothes rails (0 = lowest). */
  gapIndex?: number
}

export function movableToUi(s: {
  from: 'bottom' | 'top' | 'middle'
  fromFace?: PanelFace
  toFace?: PanelFace
  offsetMm: number
  fromShelf?: number | null
  gapIndex?: number
}): MovableShelfUi {
  if (s.from === 'middle') {
    return {
      from: 'middle',
      fromFace: 'top',
      toFace: 'bottom',
      offsetMm: String(s.offsetMm || 0),
      fromShelf: null,
      gapIndex: s.gapIndex,
    }
  }
  const faces = defaultShelfFaces(s.from)
  return {
    from: s.from,
    fromFace: s.fromFace ?? faces.fromFace,
    toFace: s.toFace ?? faces.toFace,
    offsetMm: String(s.offsetMm),
    fromShelf: typeof s.fromShelf === 'number' ? s.fromShelf : null,
    ...(s.gapIndex != null && s.fromShelf == null ? { gapIndex: s.gapIndex } : {}),
  }
}

export function displayedMovable(rows: MovableShelfUi[], count: number, innerH: number, thickness: number): MovableShelfUi[] {
  if (rows.length > 0) return rows
  return evenShelfPlacements(innerH, count, thickness).map(movableToUi)
}

export function newMovableShelf(innerH: number, thickness: number, already: number, gapIndex?: number): MovableShelfUi {
  const from = already === 0 ? ('bottom' as const) : ('top' as const)
  return {
    from,
    ...defaultShelfFaces(from),
    offsetMm: String(defaultFixedOffsetMm(innerH, thickness, already)),
    fromShelf: null,
    ...(gapIndex != null ? { gapIndex } : {}),
  }
}

export function newMiddlePinShelf(gapIndex?: number): MovableShelfUi {
  return { from: 'middle', fromFace: 'top', toFace: 'bottom', offsetMm: '0', fromShelf: null, gapIndex }
}

export function dropMovableShelf(rows: MovableShelfUi[], index: number): MovableShelfUi[] {
  return rows.filter((_, j) => j !== index).map((row) => shiftShelfRef(row, index))
}

export function shelfFromHint(
  spec: { from: 'bottom' | 'top' | 'middle'; fromShelf: number | null },
  topName: string,
  bottomName: string,
): string {
  if (spec.fromShelf != null && spec.from !== 'middle') {
    return spec.from === 'bottom'
      ? `От рафт ${spec.fromShelf + 1}, нагоре`
      : `От рафт ${spec.fromShelf + 1}, надолу`
  }
  if (spec.from === 'middle') return 'По средата на отвора'
  return `От ${spec.from === 'bottom' ? bottomName : topName}`
}

/** On one line: „600 мм от дъното“. */
export function shelfSummary(
  spec: { from: 'bottom' | 'top' | 'middle'; fromShelf: number | null; offsetMm: string },
  topName: string,
  bottomName: string,
): string {
  if (spec.from === 'middle') return 'по средата'
  const from = shelfFromHint(spec, topName, bottomName)
  return `${formatMm(mmNum(spec.offsetMm))} мм ${from[0]!.toLowerCase()}${from.slice(1)}`
}

export function concatMovable(groups: MovableShelfUi[][]): MovableShelfUi[] {
  const out: MovableShelfUi[] = []
  for (const group of groups) {
    const base = out.length
    for (const row of group) {
      out.push(row.fromShelf == null ? row : { ...row, fromShelf: row.fromShelf + base })
    }
  }
  return out
}

export function shelfFromExisting(
  count: number,
  resolved: { from: string; yBottom: number; yTop: number }[],
  opening: { start: number; end: number } | undefined,
  innerH: number,
  thickness: number,
): MovableShelfUi {
  if (opening) {
    let below = -1
    let above = -1
    resolved.forEach((s, i) => {
      if (s.from === 'middle' || i >= count) return
      if (Math.abs(s.yTop - opening.start) < 1.5) below = i
      if (Math.abs(s.yBottom - opening.end) < 1.5) above = i
    })
    const offset = String(
      Math.max(MIN_ZONE_CLEAR_MM, exactMm(Math.max(0, (opening.end - opening.start - thickness) / 2))),
    )
    if (below >= 0) {
      return { from: 'bottom', fromShelf: below, ...defaultShelfFaces('bottom'), offsetMm: offset }
    }
    if (above >= 0) {
      return { from: 'top', fromShelf: above, ...defaultShelfFaces('top'), offsetMm: offset }
    }
  }
  const lastIdx = count - 1
  const last = resolved[lastIdx]
  const room = last ? Math.max(0, innerH - last.yTop) : innerH
  const offset = Math.max(MIN_ZONE_CLEAR_MM, exactMm(Math.max(0, (room - thickness) / 2)))
  return {
    from: 'bottom',
    fromShelf: lastIdx,
    ...defaultShelfFaces('bottom'),
    offsetMm: String(offset),
  }
}

export function shelfFromChosenOrigin(origin: 'bottom' | 'top' | number): MovableShelfUi {
  if (typeof origin === 'number') {
    return {
      from: 'bottom',
      fromShelf: origin,
      ...defaultShelfFaces('bottom'),
      offsetMm: '',
    }
  }
  return {
    from: origin,
    fromShelf: null,
    ...defaultShelfFaces(origin),
    offsetMm: '',
  }
}

export function parseShelfOriginTarget(
  target: string,
): { zoneId: string; origin: 'bottom' | 'top' | number } | null {
  const match = /^shelf-from::(.+)::(bottom|top|shelf:(\d+))$/.exec(target)
  if (!match) return null
  if (match[2] === 'bottom') return { zoneId: match[1]!, origin: 'bottom' }
  if (match[2] === 'top') return { zoneId: match[1]!, origin: 'top' }
  return { zoneId: match[1]!, origin: Number(match[3]) }
}

export function shelfOriginChoice(
  row: MovableShelfUi,
  next: { from: 'bottom' | 'top' | 'middle'; fromShelf: number | null },
): MovableShelfUi {
  if (next.from === 'middle') return newMiddlePinShelf(row.gapIndex)
  return {
    ...row,
    from: next.from,
    fromShelf: next.fromShelf,
    ...defaultShelfFaces(next.from),
    ...(next.fromShelf != null ? { gapIndex: undefined } : {}),
  }
}

export function partialOpening(
  opening: { start: number; end: number } | undefined,
  innerH: number,
): { start: number; end: number } | undefined {
  if (!opening) return undefined
  if (opening.start <= 0.5 && opening.end >= innerH - 0.5) return undefined
  return opening
}

export function fittingsFromMovable(
  rows: MovableShelfUi[],
  evenCount: number,
): { shelfCount: number; movableShelves: ReturnType<typeof rowsToSpecs> } {
  if (rows.length === 0) return { shelfCount: evenCount, movableShelves: [] }
  const movableShelves = rowsToSpecs(rows)
  return { shelfCount: movableShelves.length, movableShelves }
}

export function rowsToSpecs(rows: MovableShelfUi[]) {
  return rows
    .map((s) => ({
      from: s.from,
      fromFace: s.fromFace,
      toFace: s.toFace,
      offsetMm: mmNum(s.offsetMm),
      ...(s.from !== 'middle' && s.fromShelf != null ? { fromShelf: s.fromShelf } : {}),
      ...(s.from !== 'middle' && s.fromShelf == null && s.gapIndex != null ? { gapIndex: s.gapIndex } : {}),
    }))
    .filter((s) => s.from === 'middle' || s.offsetMm > 0)
}

export function shelfDistanceName(
  from: 'bottom' | 'top' | 'middle',
  fromShelf: number | null,
  bottomLabel: string,
  topLabel: string,
): string {
  if (fromShelf != null && from !== 'middle') return `рафт ${fromShelf + 1}`
  const label = from === 'top' ? topLabel : bottomLabel
  if (label === 'Дъно' || label === 'Отдолу') return 'дъното'
  if (label === 'Плот') return 'плота'
  if (label === 'Бленда') return 'блендата'
  if (label === 'Отгоре') return 'горе'
  if (label === 'Долен рафт') return 'долния рафт'
  if (label === 'Горен рафт') return 'горния рафт'
  return label.toLowerCase()
}

export function middleClearanceHint(
  shelfFrom: 'bottom' | 'top' | 'middle',
  gapIndex: number | undefined,
  clearances: { gapIndex: number; count: number; gapMm: number }[],
): string | null {
  if (shelfFrom !== 'middle' || clearances.length === 0) return null
  const hit =
    typeof gapIndex === 'number' && Number.isFinite(gapIndex)
      ? clearances.find((c) => c.gapIndex === gapIndex)
      : undefined
  const c = hit ?? (clearances.length === 1 ? clearances[0] : null)
  if (!c || !(c.gapMm > 0.05)) return null
  return c.count === 1
    ? `${formatMm(c.gapMm)} мм отгоре и отдолу`
    : `${formatMm(c.gapMm)} мм над, между и под рафтовете`
}
