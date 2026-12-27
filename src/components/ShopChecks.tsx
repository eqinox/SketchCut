import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { formatEur } from '@/lib/cabinets/estimate'
import { dayLabel, SHOP_CHANGES, SHOP_LISTS, shopCheck, type ShopChange } from '@/lib/shop-checks'

function what(change: ShopChange): string {
  if (change.gone) return 'вече го няма'
  if (change.was === undefined) return change.eur ? `ново, ${formatEur(change.eur)}` : 'ново'
  return `${change.was ? formatEur(change.was) : 'без цена'} → ${change.eur ? formatEur(change.eur) : 'без цена'}`
}

/** When each shop was last looked at, and what has changed there. */
export function ShopChecks() {
  const [open, setOpen] = useState<string | null>(null)
  return (
    <div className="space-y-2">
      <p className="text-xs text-[var(--color-muted-foreground)]">Всеки понеделник се проверяват сами: цени, нови продукти и снимки.</p>
      {SHOP_LISTS.map(({ id, what: label, shop }) => {
        const { date, late } = shopCheck(id)
        const changes = SHOP_CHANGES.filter((change) => change.shop === id)
        return (
          <div key={id} className="rounded-md border border-[var(--color-border)] p-2 text-sm">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="font-medium">
                  {label} · {shop}
                </p>
                <p className={late ? 'text-xs text-amber-700 dark:text-amber-300' : 'text-xs text-[var(--color-muted-foreground)]'}>
                  {date ? `проверени на ${date}${late ? ', магазинът не се чете от тогава' : ''}` : 'още не са проверявани'}
                </p>
              </div>
              {changes.length > 0 && (
                <Button type="button" size="sm" variant="outline" aria-expanded={open === id} onClick={() => setOpen(open === id ? null : id)}>
                  {open === id ? 'Скрий' : `Промени (${changes.length})`}
                </Button>
              )}
            </div>
            {open === id && (
              <ul className="mt-2 max-h-72 space-y-1 overflow-y-auto text-xs">
                {changes.map((change, index) => (
                  <li key={index}>
                    {(index === 0 || changes[index - 1]!.date !== change.date) && <p className="pt-1 font-medium">{dayLabel(change.date)}</p>}
                    <span className="text-[var(--color-muted-foreground)]">{change.name}:</span> {what(change)}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )
      })}
    </div>
  )
}
