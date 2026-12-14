import { jsPDF } from 'jspdf'

/** A4 width at 96 dpi: the page is laid out at this width before it is turned into a PDF. */
const A4_CSS_W = 794
const MARGIN_MM = 10

/**
 * Turns a whole HTML page into an A4 PDF. The page is laid out in a hidden frame, photographed,
 * and cut into sheets between rows (`tr`, headings, blocks), never through a line of text.
 */
export async function htmlPagePdf(html: string): Promise<Blob> {
  const frame = document.createElement('iframe')
  frame.setAttribute('aria-hidden', 'true')
  frame.style.cssText = `position:fixed;left:-10000px;top:0;width:${A4_CSS_W}px;height:1123px;border:0;visibility:hidden`
  document.body.appendChild(frame)
  try {
    const doc = frame.contentDocument!
    doc.open()
    doc.write(html)
    doc.close()
    // The photograph puts text lower than the page does unless every line has a set height.
    const fix = doc.createElement('style')
    fix.textContent = '* { line-height: 1.3 !important; } h1, h2, h3 { padding-bottom: 6px !important; } td { padding-bottom: 7px !important; }'
    doc.head.appendChild(fix)
    await new Promise((resolve) => setTimeout(resolve, 150))
    const body = doc.body
    // Where a sheet may end: under a row, a heading or a block.
    const top = body.getBoundingClientRect().top
    const breaks = [...body.querySelectorAll('tr, h1, h2, h3, header, .date, .lead, .cabinets > div, .total > div, .totals > div, p')]
      .map((el) => el.getBoundingClientRect().bottom - top)
      .filter((y) => y > 0)
      .sort((a, b) => a - b)
    const scale = 2
    // Loaded only when a PDF is made: it is big.
    const { default: html2canvas } = await import('html2canvas')
    const canvas = await html2canvas(body, {
      scale,
      backgroundColor: '#ffffff',
      windowWidth: A4_CSS_W,
      width: A4_CSS_W,
      height: body.scrollHeight,
      logging: false,
    })
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
    const pageW = 210 - 2 * MARGIN_MM
    const pageH = 297 - 2 * MARGIN_MM
    const cssPerMm = A4_CSS_W / pageW
    const sheetCss = pageH * cssPerMm
    let from = 0
    let first = true
    const total = body.scrollHeight
    while (from < total - 1) {
      let to = Math.min(total, from + sheetCss)
      if (to < total) {
        const fit = breaks.filter((y) => y > from + 40 && y <= to)
        if (fit.length > 0) to = fit[fit.length - 1]!
      }
      const slice = document.createElement('canvas')
      slice.width = canvas.width
      slice.height = Math.max(1, Math.round((to - from) * scale))
      const ctx = slice.getContext('2d')!
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, slice.width, slice.height)
      ctx.drawImage(canvas, 0, Math.round(from * scale), canvas.width, slice.height, 0, 0, slice.width, slice.height)
      if (!first) pdf.addPage()
      first = false
      pdf.addImage(slice.toDataURL('image/jpeg', 0.92), 'JPEG', MARGIN_MM, MARGIN_MM, pageW, (to - from) / cssPerMm)
      from = to
    }
    return pdf.output('blob')
  } finally {
    frame.remove()
  }
}

const BAR_CSS = `
  .save-bar { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 12px; }
  .save-bar a, .save-bar button { font: 600 15px system-ui, sans-serif; padding: 10px 14px; border-radius: 10px; border: 1px solid #111; background: #fff; color: #111; text-decoration: none; cursor: pointer; }
  .save-bar .main { background: #111; color: #fff; }
  .save-bar [aria-disabled='true'] { opacity: .45; pointer-events: none; }
  .save-hint { font-size: 12px; color: #555; margin-bottom: 10px; }
  @media print { .save-bar, .save-hint { display: none !important; } }
`

/**
 * Buttons at the top of a page opened for printing: „Изтегли PDF“ (a real file, kept in the
 * downloads), „Сподели“ (on a phone: Files, Drive, Viber…) and „Принтирай“. The PDF is made by
 * `makePdf`; until it is ready the first button says so.
 */
/** `fileName` in Latin letters: a Cyrillic name is dropped by the browser and the file comes out as „download“. */
export function addSaveBar(win: Window, fileName: string, title: string, makePdf: () => Promise<Blob>): void {
  const doc = win.document
  const style = doc.createElement('style')
  style.textContent = BAR_CSS
  doc.head.appendChild(style)
  const bar = doc.createElement('div')
  bar.className = 'save-bar'
  bar.innerHTML =
    '<a class="main" aria-disabled="true">Подготвя PDF…</a>' +
    '<button type="button" class="share" style="display:none">Сподели</button>' +
    '<button type="button" class="print">Принтирай</button>'
  const hint = doc.createElement('p')
  hint.className = 'save-hint'
  hint.textContent = '„Изтегли PDF“ го записва в Изтеглени файлове, „Сподели“ го праща във Файлове, Drive, Viber…'
  doc.body.prepend(hint)
  doc.body.prepend(bar)
  const save = bar.querySelector('a')!
  const share = bar.querySelector<HTMLButtonElement>('.share')!
  bar.querySelector('.print')!.addEventListener('click', () => win.print())
  void makePdf()
    .then((blob) => {
      if (win.closed) return
      save.href = URL.createObjectURL(blob)
      save.download = fileName
      save.textContent = 'Изтегли PDF'
      save.removeAttribute('aria-disabled')
      const file = new File([blob], fileName, { type: 'application/pdf' })
      if (win.navigator.canShare?.({ files: [file] })) {
        share.style.display = ''
        share.addEventListener('click', () => {
          void win.navigator.share({ files: [file], title }).catch(() => {})
        })
      }
    })
    .catch(() => {
      save.textContent = 'PDF не се получи — ползвай „Принтирай“'
    })
}
