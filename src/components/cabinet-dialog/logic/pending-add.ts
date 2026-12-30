import { grouped } from '@/lib/cabinets/zones'
import { type CabinetZoneId, columnLabel, type InteriorLayout } from '@/lib/cabinets'

// „Къде?“: what is being added, and the places offered for it.

export type FrontTarget = CabinetZoneId | 'full'

export type PendingAdd =
  | { kind: 'shelf'; middle?: boolean }
  | { kind: 'drawer' }
  | { kind: 'door'; count: 1 | 2 | 3 | 4 }
  | { kind: 'rail'; middle?: boolean }
  | { kind: 'rail-even' }
  /** `places`: the sides pressed so far. The shelf may go over more than one. */
  | { kind: 'fixed-shelf'; middle?: boolean; places?: string[] }
  | { kind: 'partition-middle' }
  | { kind: 'partition-even'; column?: number }

export const FULL_CABINET_LABEL = 'На целия шкаф'

export function heightPartCaption(
  o: { index: number; label: string },
  openingCount: number,
  kind: { hasShelf: boolean; hasRail: boolean },
): string {
  if (openingCount === 2) {
    if (kind.hasRail && !kind.hasShelf) return o.index === 0 ? 'под лоста' : 'над лоста'
    if (kind.hasShelf && !kind.hasRail) return o.index === 0 ? 'под рафта' : 'над рафта'
  }
  return o.label
}

export function parsePinGapTarget(target: string): { zoneId: string | null; gapIndex: number } | null {
  const m = /^pin-gap:(?:(.+):)?(\d+)$/.exec(target)
  if (!m) return null
  return { zoneId: m[1] ?? null, gapIndex: Number(m[2]) }
}

export function parseRailGapTarget(target: string): { zoneId: string | null; gapIndex: number } | null {
  const m = /^rail-gap:(?:(.+):)?(\d+)$/.exec(target)
  if (!m) return null
  return { zoneId: m[1] ?? null, gapIndex: Number(m[2]) }
}

export function largestOpeningIndex(openings: { start: number; end: number }[]): number | undefined {
  if (openings.length < 2) return undefined
  let best = 0
  for (let i = 1; i < openings.length; i++) {
    if (openings[i]!.end - openings[i]!.start > openings[best]!.end - openings[best]!.start) best = i
  }
  return best
}

export function parseBetweenTarget(target: string): { colIndex: number; pairIndex: number } | null {
  const m = /^mid:(\d+):(\d+)$/.exec(target)
  if (!m) return null
  return { colIndex: Number(m[1]), pairIndex: Number(m[2]) }
}

export function rowBetweenWord(z: { id: string }): string {
  if (z.id === 'top' || z.id.endsWith('-top')) return 'горната'
  if (z.id === 'middle' || z.id.endsWith('-middle')) return 'средната'
  return 'долната'
}

export function betweenRowExtras(
  zones: InteriorLayout['zones'],
  colCount: number,
): { id: string; label: string }[] {
  const byCol = grouped(zones, 'colIndex')
  const extra: { id: string; label: string }[] = []
  const multiCol = byCol.size > 1 || colCount > 1
  for (const [c, rows] of [...byCol.entries()].sort((a, b) => a[0] - b[0])) {
    const sorted = [...rows].sort((a, b) => a.y0 - b.y0)
    if (sorted.length < 2) continue
    for (let i = 0; i < sorted.length - 1; i++) {
      const lower = sorted[i]
      const upper = sorted[i + 1]
      const between = `между ${rowBetweenWord(lower)} и ${rowBetweenWord(upper)}`
      const prefix = multiCol
        ? `${columnLabel(c, Math.max(colCount, byCol.size), sorted[0]?.path)}: `
        : ''
      extra.push({
        id: `mid:${c}:${i}`,
        label: prefix ? `${prefix}${between}` : `Между ${rowBetweenWord(lower)} и ${rowBetweenWord(upper)}`,
      })
    }
  }
  return extra
}

export function zoneForBetweenPair(
  zones: InteriorLayout['zones'],
  colIndex: number,
  pairIndex: number,
): InteriorLayout['zones'][number] | undefined {
  const rows = zones.filter((z) => (z.colIndex ?? 0) === colIndex).sort((a, b) => a.y0 - b.y0)
  // The opening between the two parts sits on the shared fixed shelf — that is the upper
  // compartment (between the upper pin shelf and the fixed shelf below it).
  return rows[pairIndex + 1] ?? rows[pairIndex]
}
