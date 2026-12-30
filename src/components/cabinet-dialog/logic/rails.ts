import {
  CLOTHES_RAIL_SECTION_MM, DEFAULT_CLOTHES_RAIL_FROM_TOP_MM, evenLowerRailY, MAX_CLOTHES_RAILS, MIN_ZONE_CLEAR_MM,
} from '@/lib/cabinets'
import { exactMm, formatMm } from '@/lib/utils'
import { mmNum } from '@/components/cabinet-dialog/logic/mm'

// The rows of clothes rails in the dialog.

export type ClothesRailUi = {
  from: 'top' | 'bottom' | 'middle'
  offsetMm: string
  /** Remaining opening around pin shelves (0 = lowest). */
  gapIndex?: number
}

export function railToUi(s: { from: 'top' | 'bottom' | 'middle'; offsetMm: number; gapIndex?: number }): ClothesRailUi {
  return {
    from: s.from,
    offsetMm: String(s.from === 'middle' ? 0 : s.offsetMm),
    ...(s.gapIndex != null ? { gapIndex: s.gapIndex } : {}),
  }
}

export function railsToSpecs(rows: ClothesRailUi[]) {
  return rows
    .map((s) => ({
      from: s.from,
      offsetMm: s.from === 'middle' ? 0 : mmNum(s.offsetMm),
      ...(s.gapIndex != null ? { gapIndex: s.gapIndex } : {}),
    }))
    .filter((s) => s.from === 'middle' || s.offsetMm > 0)
}

export function newClothesRail(innerH: number, already: number, gapIndex?: number): ClothesRailUi {
  if (already === 0) {
    return { from: 'top', offsetMm: String(DEFAULT_CLOTHES_RAIL_FROM_TOP_MM), ...(gapIndex != null ? { gapIndex } : {}) }
  }
  return {
    from: 'bottom',
    offsetMm: String(Math.max(MIN_ZONE_CLEAR_MM, exactMm(innerH / (already + 1)))),
    ...(gapIndex != null ? { gapIndex } : {}),
  }
}

export function newMiddleRail(gapIndex?: number): ClothesRailUi {
  return { from: 'middle', offsetMm: '0', ...(gapIndex != null ? { gapIndex } : {}) }
}

/** Second rod: gap between the rods equals the gap from the lower rod to the floor. */
export function placeEvenLowerRails(
  rows: ClothesRailUi[],
  openings: { index: number; start: number; end: number }[],
  openingH: number,
  floorDrop: number,
): ClothesRailUi[] {
  const gaps = openings.length > 0 ? openings : [{ index: 0, start: 0, end: openingH }]
  const largest = gaps.reduce((a, b) => (b.end - b.start > a.end - a.start ? b : a))
  const gapOf = (r: ClothesRailUi) =>
    r.gapIndex != null ? (gaps.find((g) => g.index === r.gapIndex) ?? largest) : largest
  const yOf = (r: ClothesRailUi) => {
    const gap = gapOf(r)
    if (r.from === 'middle') return gap.start + (gap.end - gap.start - CLOTHES_RAIL_SECTION_MM) / 2
    if (r.from === 'bottom') return gap.start + mmNum(r.offsetMm)
    return gap.end - mmNum(r.offsetMm)
  }
  const top = rows
    .filter((r) => r.from === 'top')
    .reduce<ClothesRailUi | null>((best, r) => (!best || yOf(r) > yOf(best) ? r : best), null)
  const yUpper = top ? yOf(top) : openingH - DEFAULT_CLOTHES_RAIL_FROM_TOP_MM
  const yLower = evenLowerRailY(yUpper, floorDrop)
  if (yLower == null) return rows
  const needsTop = !top
  const hasBottom = rows.some((r) => r.from === 'bottom')
  const free = MAX_CLOTHES_RAILS - rows.length
  if ((needsTop ? 1 : 0) + (hasBottom ? 0 : 1) > free) return rows

  const host =
    gaps.find((g) => yLower >= g.start && yLower <= g.end - CLOTHES_RAIL_SECTION_MM) ??
    gaps.reduce((a, b) => (Math.abs(a.start - yLower) <= Math.abs(b.start - yLower) ? a : b))
  const offset = exactMm(
    Math.max(0, Math.min(host.end - host.start - CLOTHES_RAIL_SECTION_MM, yLower - host.start)),
  )
  const withGap = gaps.length > 1
  const next = rows.map((r) => ({ ...r }))
  if (!top) {
    if (next.length >= MAX_CLOTHES_RAILS) return rows
    const topGap = gaps.reduce((a, b) => (b.end > a.end ? b : a))
    next.unshift({
      from: 'top',
      offsetMm: String(DEFAULT_CLOTHES_RAIL_FROM_TOP_MM),
      ...(withGap ? { gapIndex: topGap.index } : {}),
    })
  }
  const lower: ClothesRailUi = {
    from: 'bottom',
    offsetMm: String(offset),
    ...(withGap ? { gapIndex: host.index } : { gapIndex: undefined }),
  }
  const bottomIdx = next.reduce(
    (found, r, i) =>
      r.from === 'bottom' && (found < 0 || yOf(r) < yOf(next[found]!)) ? i : found,
    -1,
  )
  if (bottomIdx >= 0) next[bottomIdx] = { ...next[bottomIdx], ...lower }
  else if (next.length < MAX_CLOTHES_RAILS) next.push(lower)
  return next
}

export function railToGroundNote(yLower: number, otherTops: number[], floorDrop: number): string {
  if (!(floorDrop > 0)) return ''
  const toGround = yLower + floorDrop
  const above = otherTops.filter((y) => y > yLower + 1)
  const yUpper = above.length > 0 ? Math.min(...above) : null
  if (yUpper == null) return ` До земята ${formatMm(toGround)} мм.`
  const between = yUpper - yLower
  if (Math.abs(between - toGround) < 0.6) {
    return ` Между лостовете и до земята: ${formatMm(between)} мм.`
  }
  return ` До земята ${formatMm(toGround)} мм.`
}

export function railOriginCaptions(
  zone: { y0: number; y1: number; rails: { openingY0: number; openingY1: number }[] } | undefined,
  railIndex: number,
  topBoardCaption: string,
): { top: string; bottom: string } {
  const r = zone?.rails[railIndex]
  return {
    top: r && zone && r.openingY1 < zone.y1 - 0.5 ? 'долната страна на рафта' : topBoardCaption,
    bottom: r && zone && r.openingY0 > zone.y0 + 0.5 ? 'горната страна на рафта' : 'долната плоскост',
  }
}
