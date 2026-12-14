import { Printer } from 'lucide-react'
import { formatEur } from '@/lib/cabinets'
import { clientNote, printShoppingList, sectionSumEur, type ShoppingList } from '@/lib/shopping-list'

/**
 * The shopping list on the screen, with prices: boards, edge, fronts to order and hardware, the
 * sum of each part and the whole. For the client's link; the same list the workshop prints.
 */
export function ShoppingListView({ list }: { list: ShoppingList }) {
  return (
    <div className="flex flex-col gap-3 text-sm">
      <p className="text-xs text-neutral-600">
        Какво се купува за мебелите: цели плочи, кант с малко резерв и фурнитурата. Цените са за материала, без
        изработката.
      </p>
      {list.sections.map((section) => (
        <section key={section.title}>
          <h3 className="mb-1 border-b-2 border-neutral-900 pb-0.5 font-semibold">{section.title}</h3>
          <ul>
            {section.rows.map((row, index) => (
              <li key={`${row.name}-${index}`} className="flex gap-2 border-b border-neutral-200 py-1.5">
                <span className="min-w-0 flex-1">
                  <span className="block">{row.name}</span>
                  {clientNote(row) && <span className="block text-xs text-neutral-500">{clientNote(row)}</span>}
                </span>
                <span className="shrink-0 text-right font-semibold whitespace-nowrap tabular-nums">{row.qty}</span>
                <span className="w-20 shrink-0 text-right whitespace-nowrap tabular-nums">
                  {row.priceEur != null ? formatEur(row.priceEur) : '—'}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <div className="border-t-2 border-neutral-900 pt-1.5">
        {list.sections
          .filter((section) => sectionSumEur(section) > 0)
          .map((section) => (
            <div key={section.title} className="flex justify-between py-0.5 tabular-nums">
              <span>{section.title}</span>
              <span>{formatEur(sectionSumEur(section))}</span>
            </div>
          ))}
        <div className="mt-1 flex justify-between border-t border-neutral-300 pt-1 text-base font-semibold tabular-nums">
          <span>Общо материали</span>
          <span>{formatEur(list.totalEur)}</span>
        </div>
        {list.missingPrices && (
          <p className="mt-1 text-xs text-neutral-500">Редовете с „—“ нямат цена и не влизат в сбора.</p>
        )}
      </div>
      <button
        type="button"
        className="flex items-center justify-center gap-1.5 rounded-lg border border-neutral-300 px-3 py-2 hover:bg-neutral-50"
        onClick={() => printShoppingList(list, { withPrices: true, forClient: true })}
      >
        <Printer className="h-4 w-4" />
        Принтирай или запази като PDF
      </button>
    </div>
  )
}
