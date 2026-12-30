import { parseMm } from '@/lib/utils'

export function mmNum(raw: string): number {
  const n = parseMm(raw)
  return n != null && n > 0 ? n : 0
}

/** Enough decimals that equal openings stay equal, without a long binary tail. */
export function evenOffsetField(n: number): string {
  const micro = Math.round(n * 1e6) / 1e6
  return String(micro)
}
