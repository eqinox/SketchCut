import { formatEur } from '@/lib/cabinets'
import { clientNote, type ShoppingList } from '@/lib/shopping-list'
import { cn } from '@/lib/utils'

/** One part of the shopping list, as the client sees it: what, how many and what it costs. */
export function ShoppingRows({ rows, tight = false }: { rows: ShoppingList['sections'][number]['rows']; /** Thinner rows. */ tight?: boolean }) {
  return (
    <ul>
      {rows.map((row, index) => (
        <li key={`${row.name}-${index}`} className={cn('flex gap-2 border-b', tight ? 'border-neutral-100 py-1' : 'border-neutral-200 py-1.5')}>
          <span className="min-w-0 flex-1">
            <span className="block">{row.name}</span>
            {clientNote(row) && <span className="block text-xs text-neutral-500">{clientNote(row)}</span>}
          </span>
          <span className={cn('shrink-0 text-right whitespace-nowrap tabular-nums', !tight && 'font-semibold')}>{row.qty}</span>
          <span className="w-20 shrink-0 text-right whitespace-nowrap tabular-nums">{row.priceEur != null ? formatEur(row.priceEur) : '—'}</span>
        </li>
      ))}
    </ul>
  )
}
