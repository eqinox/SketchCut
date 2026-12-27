import { GSTROY_WORKTOPS } from '@/data/gstroy-worktops'
import { worktopByFinishId } from '@/lib/worktop-decors'

/** A whole worktop or splashback as G-Stroy sells it. */
export type ShopWorktop = (typeof GSTROY_WORKTOPS)[number]

/** Lost to the saw between two pieces cut from one. */
const SAW_MM = 4

/**
 * What this decor is cut from in the shop: deep enough, and of those the one with the least waste and
 * then the cheapest. When none is deep enough, the deepest. One that is no longer sold only when there is no other. `back`: the back in a worktop's decor.
 */
export function shopWorktop(finishId: string, deep: number, back = false): ShopWorktop | undefined {
  const found = worktopByFinishId(finishId)
  if (!found) return undefined
  const kind = back && found.kind !== 'kaindl' ? 'panel' : found.kind
  const rank = (row: ShopWorktop) => [row.gone ? 1 : 0, row.deep >= deep ? 0 : 1, row.gloss ? 1 : 0, row.last ? 1 : 0, row.deep >= deep ? row.deep : -row.deep, row.eur ?? Infinity]
  return GSTROY_WORKTOPS.filter((row) => row.kind === kind && row.codes.includes(found.decor.code)).sort((a, b) => {
    const [of, than] = [rank(a), rank(b)]
    const at = of.findIndex((value, index) => value !== than[index])
    return at < 0 ? 0 : of[at]! - than[at]!
  })[0]
}

/** How many whole ones have to be bought for these lengths. What is left of one goes for the next. */
export function wholeWorktops(lengths: number[], long: number): number {
  let count = 0
  const left: number[] = []
  for (const length of [...lengths].sort((a, b) => b - a)) {
    let need = length
    // Longer than one: it is joined.
    for (; need > long; need -= long) count++
    const from = left.findIndex((rest) => rest >= need)
    if (from >= 0) left[from]! -= need + SAW_MM
    else {
      count++
      left.push(long - need - SAW_MM)
    }
  }
  return count
}
