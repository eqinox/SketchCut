import { isCombinationType, parseCombination } from '@/lib/cabinets/compose'
import type { CabinetInstance } from '@/lib/cabinets'

/**
 * The price of each placed cabinet, for one copy (and how many copies the order has), so that all of them together give the project's
 * total. A cabinet priced alone pays for whole boards and edging it shares with the others, so each
 * one's own price is used only as its share of the total.
 *
 * `priceOf` prices a list of cabinets the way the project total is priced.
 */
export function cabinetSharePrices(
  placedIds: readonly string[],
  cabinets: readonly CabinetInstance[],
  priceOf: (list: CabinetInstance[]) => number | null,
): Map<string, { eur: number; copies: number }> {
  const out = new Map<string, { eur: number; copies: number }>()
  const total = priceOf([...cabinets])
  if (total == null || !(total > 0)) return out
  const byId = new Map(cabinets.map((cabinet) => [cabinet.id, cabinet]))
  const own = new Map<string, { one: number; copies: number }>()
  for (const id of new Set(placedIds)) {
    const cabinet = byId.get(id)
    if (!cabinet) continue
    const list: CabinetInstance[] = [{ ...cabinet, quantity: 1 }]
    if (isCombinationType(cabinet.typeId)) {
      const group = parseCombination(cabinet.params)
      for (const memberId of group ? [group.hostId, ...group.members.map((member) => member.cabinetId)] : []) {
        const member = byId.get(memberId)
        if (member && !list.some((row) => row.id === member.id)) list.push({ ...member, quantity: 1 })
      }
    }
    const one = priceOf(list)
    if (one == null || !(one > 0)) continue
    own.set(id, { one, copies: Math.max(1, Math.round(cabinet.quantity || 1)) })
  }
  const weight = [...own.values()].reduce((sum, row) => sum + row.one * row.copies, 0)
  if (!(weight > 0)) return out
  for (const [id, row] of own) out.set(id, { eur: (row.one * total) / weight, copies: row.copies })
  return out
}
