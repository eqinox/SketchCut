import { addSaveBar, htmlPagePdf } from '@/lib/print-save'
import { formatEur } from '@/lib/cabinets/estimate'
import { finishDate, formatDate, weeksLabel, workDaysLabel, workDaysNeeded } from '@/lib/lead-time'
import { clientNote, parseShoppingList, sectionSumEur, type ShoppingList } from '@/lib/shopping-list'

/**
 * What the client gets as an offer: the furniture, everything bought for it (as the shopping list),
 * the deposit, the work, the total and how long the work takes after the deposit.
 */
export type Offer = {
  /** When the link was made, ms. */
  createdAt: number
  totalEur: number
  /** Materials: what is bought with the deposit. */
  depositEur: number
  /** Minutes of cutting, edging, marking and assembly. */
  laborMinutes: number
  /** The workshop's work days, Monday 0 … Sunday 6. */
  workDays: number[]
  shopping: ShoppingList
}

export function parseOffer(raw: unknown): Offer | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined
  const row = raw as Record<string, unknown>
  const num = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? value : null)
  const total = num(row.totalEur)
  const deposit = num(row.depositEur)
  const shopping = parseShoppingList(row.shopping)
  if (total == null || deposit == null || !shopping) return undefined
  const days = Array.isArray(row.workDays) ? row.workDays.filter((day): day is number => Number.isInteger(day) && day >= 0 && day <= 6) : []
  return {
    createdAt: num(row.createdAt) ?? Date.now(),
    totalEur: total,
    depositEur: deposit,
    laborMinutes: Math.max(0, num(row.laborMinutes) ?? 0),
    workDays: days.length > 0 ? days : [5, 6],
    shopping,
  }
}

/** One work day more than the work takes, kept in hand. It is not in the price. */
export const RESERVE_WORK_DAYS = 1

/** The lead time, counted from a deposit given on `deposit`: the work, and one day in reserve. */
export function offerLeadTime(offer: Offer, deposit = new Date()) {
  const days = workDaysNeeded(offer.laborMinutes)
  const finish = finishDate(deposit, days > 0 ? days + RESERVE_WORK_DAYS : 0, offer.workDays)
  return {
    days,
    finish,
    weeks: finish ? weeksLabel(deposit, finish) : '',
    workDays: workDaysLabel(offer.workDays),
  }
}

/** The offer's number, short: the date and a few letters of the link. */
export function offerNumber(offer: Offer, linkId?: string): string {
  const d = new Date(offer.createdAt)
  const stamp = `${String(d.getDate()).padStart(2, '0')}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getFullYear()).slice(2)}`
  return linkId && linkId !== 'preview' ? `${stamp}-${linkId.slice(0, 4).toUpperCase()}` : stamp
}

function escapeHtml(text: string): string {
  return text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)
}

/** The offer on an A4 page, ready to print or save as PDF. */
export function printOffer(offer: Offer, linkId?: string): void {
  const win = window.open('', '_blank')
  if (!win) return
  const lead = offerLeadTime(offer)
  const labor = Math.max(0, offer.totalEur - offer.depositEur)
  const sections = offer.shopping.sections
    .map(
      (section) => `
      <h3>${escapeHtml(section.title)}</h3>
      <table><tbody>
        ${section.rows
          .map(
            (row) => `<tr>
              <td class="name">${escapeHtml(row.name)}${clientNote(row) ? `<div class="note">${escapeHtml(clientNote(row)!)}</div>` : ''}</td>
              <td class="qty">${escapeHtml(row.qty)}</td>
              <td class="price">${row.priceEur != null ? escapeHtml(formatEur(row.priceEur)) : '—'}</td>
            </tr>`,
          )
          .join('')}
        <tr class="sub"><td>Общо ${escapeHtml(section.title.toLowerCase())}</td><td></td><td class="price">${escapeHtml(formatEur(sectionSumEur(section)))}</td></tr>
      </tbody></table>`,
    )
    .join('')
  const page = `<!DOCTYPE html>
<html lang="bg">
<head>
  <meta charset="UTF-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1"/>
  <title>Оферта ${escapeHtml(offerNumber(offer, linkId))}</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: system-ui, sans-serif; color: #111; background: #fff; padding: 16px; font-size: 13px; }
    header { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 3px solid #111; padding-bottom: 8px; }
    h1 { font-size: 24px; letter-spacing: .5px; }
    .meta { text-align: right; color: #444; font-size: 12px; }
    h2 { font-size: 15px; margin: 16px 0 6px; }
    h3 { font-size: 13px; margin: 10px 0 2px; color: #333; }
    .cabinets div { padding: 2px 0; border-bottom: 1px solid #eee; }
    table { width: 100%; border-collapse: collapse; }
    tr { break-inside: avoid; }
    td { border-bottom: 1px solid #ddd; padding: 4px; vertical-align: top; }
    td.qty { width: 70px; text-align: right; white-space: nowrap; }
    td.price { width: 90px; text-align: right; white-space: nowrap; }
    tr.sub td { font-weight: 600; border-bottom: 2px solid #bbb; }
    .note { color: #666; font-size: 11px; }
    .totals { margin-top: 16px; border: 2px solid #111; border-radius: 6px; padding: 10px 12px; break-inside: avoid; }
    .totals div { display: flex; justify-content: space-between; padding: 3px 0; }
    .totals .sum { font-size: 18px; font-weight: 700; border-top: 1px solid #999; margin-top: 4px; padding-top: 6px; }
    .lead { margin-top: 12px; padding: 10px 12px; background: #f3f4f6; border-radius: 6px; break-inside: avoid; }
    .lead b { font-size: 15px; }
    .small { color: #555; font-size: 11px; margin-top: 10px; }
    @media print { @page { size: A4 portrait; margin: 14mm; } body { padding: 0; } }
  </style>
</head>
<body>
  <header>
    <h1>ОФЕРТА</h1>
    <div class="meta">№ ${escapeHtml(offerNumber(offer, linkId))}<br/>${escapeHtml(formatDate(new Date(offer.createdAt)))}</div>
  </header>
  <h2>Мебели</h2>
  <div class="cabinets">${offer.shopping.cabinets.map((line) => `<div>${escapeHtml(line)}</div>`).join('')}</div>
  <h2>Материали</h2>
  ${sections}
  <div class="totals">
    <div><span>Материали (капаро)</span><span>${escapeHtml(formatEur(offer.depositEur))}</span></div>
    <div><span>Изработка</span><span>${escapeHtml(formatEur(labor))}</span></div>
    <div class="sum"><span>Обща цена</span><span>${escapeHtml(formatEur(offer.totalEur))}</span></div>
  </div>
  ${lead.finish ? `<div class="lead">Срок за изработка: до <b>${escapeHtml(formatDate(lead.finish))}</b>, при капаро днес.</div>` : ''}
  <p class="small">Капарото покрива материалите: цели плочи, кант и фурнитура. Остатъкът се плаща при предаване.
  Цените на материалите са от доставчиците към датата на офертата.</p>
</body>
</html>`
  win.document.write(page)
  win.document.close()
  // The same offer as a PDF file, to keep or send from a phone.
  addSaveBar(win, `oferta-${offerNumber(offer, linkId)}.pdf`, 'Оферта', () => htmlPagePdf(page))
  win.onload = () => {
    win.focus()
    win.print()
  }
}
