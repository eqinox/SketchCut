import { DEFAULT_DRAWER_FRONT_HEIGHT, equalDrawerFrontHeights, fillDrawerFrontHeights } from '@/lib/cabinets'

/**
 * Drawer rows that fill the opening. Rows in `locked` (fixed by the person) keep their height from
 * `current` and the rest share what is left equally; without locks, or when the fixed ones leave too
 * little, all are equal.
 */
export function filledDrawerRows(
  frontHeight: number,
  count: number,
  hasDoor: boolean,
  clearanceBottom = 0,
  current: string[] = [],
  locked: number[] = [],
): string[] {
  if (count < 1) return []
  if (hasDoor) return Array.from({ length: count }, () => String(DEFAULT_DRAWER_FRONT_HEIGHT))
  const heights = Array.from({ length: count }, (_, i) => parseInt(current[i] ?? '', 10) || 0)
  const flags = heights.map((h, i) => h > 0 && locked.includes(i))
  if (flags.some(Boolean)) {
    const filled = fillDrawerFrontHeights(frontHeight, heights, flags, clearanceBottom)
    if (filled) return filled.map(String)
  }
  return equalDrawerFrontHeights(frontHeight, count, clearanceBottom).map(String)
}

/** Lock list after row `index` is taken out: later rows move up one. */
export function locksWithout(locks: number[], index: number): number[] {
  return locks.filter((i) => i !== index).map((i) => (i > index ? i - 1 : i))
}
