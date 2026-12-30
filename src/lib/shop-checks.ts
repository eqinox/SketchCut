import data from '@/data/shop-checks.json'

/** The lists taken from the shops every Monday (`.github/workflows/shop-prices.yml`), as the scripts name them. */
export const SHOP_LISTS: { id: string; what: string; shop: string }[] = [
  { id: 'gstroy-boards', what: 'Плочи Kronospan', shop: 'G-Stroy' },
  { id: 'asko-boards', what: 'Плочи Kastamonu', shop: 'Asko' },
  { id: 'gstroy-worktops', what: 'Плотове и гърбове', shop: 'G-Stroy' },
  { id: 'kronospan-worktops', what: 'Цветове за плотове', shop: 'Kronospan' },
  { id: 'balkan-kicks', what: 'Цокли', shop: 'Балкан Юг' },
  { id: 'balkan-strips', what: 'Водобрани', shop: 'Балкан Юг' },
  { id: 'balkan-pulls', what: 'Дръжки', shop: 'Балкан Юг' },
]

/** A price that went from `was` to `eur`; without `was` it is new; `gone`: no longer sold. */
export type ShopChange = { date: string; shop: string; name: string; was?: number | null; eur?: number | null; gone?: boolean }

const checked = data.checked as Record<string, string>

export const SHOP_CHANGES = data.changes as ShopChange[]

/** Two Mondays missed: the list could not be read. */
const LATE_DAYS = 16

export function shopCheck(id: string, today = new Date()): { date: string | null; late: boolean } {
  const date = checked[id]
  if (!date) return { date: null, late: true }
  return { date: dayLabel(date), late: today.getTime() - new Date(date).getTime() > LATE_DAYS * 86_400_000 }
}

/** „28.12.2026“ */
export function dayLabel(date: string): string {
  const [y, m, d] = date.split('-').map(Number)
  return `${d}.${m}.${y}`
}
