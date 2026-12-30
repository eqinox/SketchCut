/**
 * A size that is the same in several openings is written once: in the one with the fewest other
 * numbers, and when they are as full as each other, in the first. The rule for every size inside a cabinet.
 */
export function writeOnce<T>(sizes: readonly T[], same: (a: T, b: T) => boolean, numbersBeside: (size: T) => number): T[] {
  let left = [...sizes]
  const out: T[] = []
  while (left.length > 0) {
    const first = left[0]!
    const group = left.filter((size) => size === first || same(first, size))
    left = left.filter((size) => !group.includes(size))
    const counts = group.map(numbersBeside)
    out.push(group[counts.indexOf(Math.min(...counts))]!)
  }
  return out
}
