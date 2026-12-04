import type { Part } from '@/types'

/** One row of the combined list: the same piece, however many cabinets it comes from. */
export interface PartGroup {
  key: string
  /** One name, or every name that shares the size when grouped by size alone ("Дъно, Рафт"). */
  name: string
  width: number
  height: number
  quantity: number
  kind: Part['kind']
  finishId?: string
  /** Cabinets it comes from, such as ["Ш1", "Ш3"]. Empty for parts typed in by hand. */
  cabinets: string[]
  partIds: string[]
}

const CABINET_PREFIX = /^(Ш\d+)\s+/

/** "Ш2 Страница" → cabinet "Ш2", name "Страница". A hand-typed "600×400" has no name. */
export function splitPartLabel(part: Part): { cabinet: string | null; name: string } {
  const label = part.label.trim()
  const match = label.match(CABINET_PREFIX)
  const rest = match ? label.slice(match[0].length) : label
  // Fresh cabinet parts can still carry a running number: "3 Страница".
  const name = part.cabinetId ? rest.replace(/^\d+\s+/, '') : rest
  const plain = name === `${part.width}×${part.height}` ? '' : name
  return { cabinet: match ? match[1] : null, name: plain }
}

/**
 * Same name, same size, same board and same decor → one row with the total count.
 * Rows of the same name stay together, in the order each name first appears.
 */
export function groupParts(parts: Part[], bySizeOnly = false): PartGroup[] {
  const groups = new Map<string, PartGroup>()
  const names = new Map<string, string[]>()
  for (const part of parts) {
    const { cabinet, name } = splitPartLabel(part)
    // By size alone a bottom and a shelf of the same size and board go on one row.
    const key = [bySizeOnly ? '' : name.toLowerCase(), part.width, part.height, part.kind ?? 'chipboard', part.finishId ?? ''].join('|')
    const seen = names.get(key) ?? []
    if (name && !seen.some((n) => n.toLowerCase() === name.toLowerCase())) seen.push(name)
    names.set(key, seen)
    let group = groups.get(key)
    if (!group) {
      group = {
        key,
        name,
        width: part.width,
        height: part.height,
        quantity: 0,
        kind: part.kind,
        finishId: part.finishId,
        cabinets: [],
        partIds: [],
      }
      groups.set(key, group)
    }
    group.quantity += part.quantity
    group.partIds.push(part.id)
    if (cabinet && !group.cabinets.includes(cabinet)) group.cabinets.push(cabinet)
  }
  for (const group of groups.values()) group.name = (names.get(group.key) ?? []).join(', ')
  // Same names together (all the sides, then all the bottoms), in the order they first appear.
  const list = [...groups.values()]
  const nameOrder = new Map<string, number>()
  list.forEach((group) => {
    const name = group.name.toLowerCase()
    if (!nameOrder.has(name)) nameOrder.set(name, nameOrder.size)
  })
  return list
    .map((group, index) => ({ group, index }))
    .sort((a, b) => nameOrder.get(a.group.name.toLowerCase())! - nameOrder.get(b.group.name.toLowerCase())! || a.index - b.index)
    .map(({ group }) => group)
}
