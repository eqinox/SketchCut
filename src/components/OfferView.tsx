import { CalendarDays, Printer } from 'lucide-react'
import { formatEur } from '@/lib/cabinets/estimate'
import { formatDate } from '@/lib/lead-time'
import { offerLeadTime, offerNumber, printOffer, type Offer } from '@/lib/offer'
import { clientNote, sectionSumEur } from '@/lib/shopping-list'

/**
 * The offer as the client reads it: the furniture, the materials with their prices, the deposit,
 * the work, the total and when it will be ready after the deposit.
 */
export function OfferView({ offer, linkId }: { offer: Offer; linkId?: string }) {
  const lead = offerLeadTime(offer)
  const labor = Math.max(0, offer.totalEur - offer.depositEur)
  return (
    <div className="flex flex-col gap-3 text-sm text-neutral-900">
      <div className="flex items-end justify-between border-b-2 border-neutral-900 pb-1.5">
        <p className="text-xl font-bold tracking-wide">ОФЕРТА</p>
        <p className="text-right text-xs text-neutral-600">
          № {offerNumber(offer, linkId)}
          <br />
          {formatDate(new Date(offer.createdAt))}
        </p>
      </div>

      <div className="rounded-lg border-2 border-neutral-900 p-3">
        <div className="flex justify-between py-0.5 tabular-nums">
          <span>Материали (капаро)</span>
          <span>{formatEur(offer.depositEur)}</span>
        </div>
        <div className="flex justify-between py-0.5 tabular-nums">
          <span>Изработка</span>
          <span>{formatEur(labor)}</span>
        </div>
        <div className="mt-1 flex justify-between border-t border-neutral-300 pt-1.5 text-lg font-bold tabular-nums">
          <span>Обща цена</span>
          <span>{formatEur(offer.totalEur)}</span>
        </div>
      </div>

      {lead.finish && (
        <div className="flex gap-2 rounded-lg bg-neutral-100 p-3">
          <CalendarDays className="mt-0.5 h-5 w-5 shrink-0" />
          <p>
            Срок за изработка: до <span className="font-semibold">{formatDate(lead.finish)}</span>, при капаро днес.
          </p>
        </div>
      )}

      <section>
        <h3 className="mb-1 font-semibold">Мебели</h3>
        <ul className="text-xs text-neutral-700">
          {offer.shopping.cabinets.map((line) => (
            <li key={line} className="border-b border-neutral-100 py-1">
              {line}
            </li>
          ))}
        </ul>
      </section>

      <h3 className="font-semibold">Материали</h3>
      {offer.shopping.sections.map((section) => (
        <section key={section.title}>
          <h4 className="mb-0.5 border-b border-neutral-400 text-[13px] font-medium text-neutral-700">{section.title}</h4>
          <ul>
            {section.rows.map((row, index) => (
              <li key={`${row.name}-${index}`} className="flex gap-2 border-b border-neutral-100 py-1">
                <span className="min-w-0 flex-1">
                  <span className="block">{row.name}</span>
                  {clientNote(row) && <span className="block text-xs text-neutral-500">{clientNote(row)}</span>}
                </span>
                <span className="shrink-0 text-right whitespace-nowrap tabular-nums">{row.qty}</span>
                <span className="w-20 shrink-0 text-right whitespace-nowrap tabular-nums">
                  {row.priceEur != null ? formatEur(row.priceEur) : '—'}
                </span>
              </li>
            ))}
          </ul>
          <p className="flex justify-between py-0.5 text-xs font-semibold tabular-nums">
            <span>Общо {section.title.toLowerCase()}</span>
            <span>{formatEur(sectionSumEur(section))}</span>
          </p>
        </section>
      ))}

      <p className="text-xs text-neutral-500">
        Капарото покрива материалите: цели плочи, кант и фурнитура. Остатъкът се плаща при предаване. Офертата е за проекта, както е
        направен. Ако смените цветове или дръжки, новата цена е горе вдясно.
      </p>
      <button
        type="button"
        className="flex items-center justify-center gap-1.5 rounded-lg border border-neutral-300 px-3 py-2 hover:bg-neutral-50"
        onClick={() => printOffer(offer, linkId)}
      >
        <Printer className="h-4 w-4" />
        Принтирай или запази като PDF
      </button>
    </div>
  )
}
