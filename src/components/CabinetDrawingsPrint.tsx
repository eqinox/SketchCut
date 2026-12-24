import { useEffect, useRef, useState } from 'react'
import { FileDown, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { CabinetPreview } from '@/components/CabinetPreview'
import { getCabinetType, type CabinetInstance } from '@/lib/cabinets'
import { cabinetOuterSize, isCombinationType } from '@/lib/cabinets/compose'
import { isRoomMadeType } from '@/lib/cabinets/dishwasher'
import type { BoardFinish } from '@/lib/board-finishes'
import { drawingsPdf, pencilFigure, type DrawingSheet } from '@/lib/drawings-pdf'

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!)
}

/**
 * „Чертежи (PDF)“: every cabinet's line drawing with its sizes, one cabinet per page, in a new tab
 * that opens the print window. There it is printed or saved as a PDF (on a phone: Share → Print).
 * The drawings are drawn off screen, the same as „Чертеж“ in the cabinet dialog with the size lines on.
 */
export function CabinetDrawingsPrint({ cabinets, finishes }: { cabinets: CabinetInstance[]; finishes?: BoardFinish[] }) {
  const [drawing, setDrawing] = useState(false)
  const winRef = useRef<Window | null>(null)
  const hostRef = useRef<HTMLDivElement>(null)
  // A set with shared doors has no drawing of its own: its cabinets have theirs.
  const rows = cabinets
    .map((cabinet, index) => ({ cabinet, index }))
    .filter(({ cabinet }) => !isCombinationType(cabinet.typeId) && !isRoomMadeType(cabinet.typeId))

  useEffect(() => {
    if (!drawing) return
    // Give the drawings a moment to lay out, then copy them into the print page.
    const timer = window.setTimeout(() => {
      const win = winRef.current
      const host = hostRef.current
      setDrawing(false)
      if (!win || win.closed || !host) return
      const sheets: DrawingSheet[] = rows.flatMap(({ cabinet, index }) => {
        const box = host.querySelector(`[data-cabinet="${cabinet.id}"]`)
        if (!box) return []
        const svgs = [...box.querySelectorAll('svg[role="img"]')].filter((svg) => !svg.parentElement?.closest('svg'))
        const label = `Ш${index + 1} · ${cabinet.name}`
        const figures = svgs.map((svg) => {
          // The card's own title: „3D Изглед отпред“, „Чекмедже, чело 143 / 142 мм · 4 бр.“…
          const title = svg.closest('[data-drawing-title]')?.getAttribute('data-drawing-title') ?? svg.getAttribute('aria-label') ?? ''
          // A drawer box is often cut and made away from its cabinet: its drawing says whose it is.
          return pencilFigure(svg as SVGSVGElement, /^Чекмедже/i.test(title) ? `${label} · ${title}` : title)
        })
        const size = (() => {
          try {
            const outer = cabinetOuterSize(cabinet.typeId, cabinet.params)
            return `${Math.round(outer.w)} × ${Math.round(outer.h + outer.feet)} × ${Math.round(outer.d)} мм`
          } catch {
            return ''
          }
        })()
        const type = getCabinetType(cabinet.typeId)?.name ?? ''
        const qty = cabinet.quantity > 1 ? ` · ${cabinet.quantity} бр.` : ''
        return [{ title: label, meta: `${[type, size].filter(Boolean).join(' · ')}${qty}`, figures }]
      })
      const pages = sheets
        .map(
          (sheet) => `<section class="page">
            <h1>${escapeHtml(sheet.title)}</h1>
            <p class="meta">${escapeHtml(sheet.meta)}</p>
            ${
              sheet.figures
                .map((figure) => `<figure>${figure.caption ? `<figcaption>${escapeHtml(figure.caption)}</figcaption>` : ''}${figure.markup}</figure>`)
                .join('') || '<p class="meta">Няма чертеж за този шкаф.</p>'
            }
          </section>`,
        )
        .join('')
      const date = new Date().toLocaleDateString('bg-BG')
      win.document.open()
      win.document.write(`<!DOCTYPE html>
<html lang="bg">
<head>
  <meta charset="UTF-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1"/>
  <title>SketchCut — Чертежи на шкафовете</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: system-ui, sans-serif; color: #111; background: #fff; padding: 12px; }
    .top { font-size: 12px; color: #555; margin-bottom: 8px; }
    .bar { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 12px; }
    .bar a, .bar button { font: 600 15px system-ui, sans-serif; padding: 10px 14px; border-radius: 10px; border: 1px solid #111; background: #fff; color: #111; text-decoration: none; cursor: pointer; }
    .bar .main { background: #111; color: #fff; }
    .bar [aria-disabled='true'] { opacity: .45; pointer-events: none; }
    .page { break-after: page; page-break-after: always; padding-bottom: 12px; }
    .page:last-child { break-after: auto; page-break-after: auto; }
    h1 { font-size: 18px; }
    .meta { font-size: 13px; color: #333; margin: 2px 0 8px; }
    figure { break-inside: avoid; page-break-inside: avoid; margin-bottom: 10px; }
    figcaption { font-size: 12px; color: #555; margin-bottom: 2px; }
    svg { display: block; width: 100%; height: auto; max-height: 24cm; }
    @page { size: A4; margin: 10mm; }
    @media print { body { padding: 0; } .top, .bar { display: none; } }
  </style>
</head>
<body>
  <div class="bar">
    <a id="save" class="main" aria-disabled="true">Подготвя PDF…</a>
    <button id="share" type="button" style="display:none">Сподели</button>
    <button id="print" type="button">Принтирай</button>
  </div>
  <p class="top">Чертежи на шкафовете · ${escapeHtml(date)}. „Изтегли PDF“ го записва в Изтеглени файлове, „Сподели“ го праща във Файлове, Drive, Viber…</p>
  ${pages}
</body>
</html>`)
      win.document.close()
      const doc = win.document
      doc.getElementById('print')?.addEventListener('click', () => win.print())
      // The real PDF file, for saving: made here, then handed to the buttons on that page.
      const fileName = `chertezhi-shkafove-${new Date().toISOString().slice(0, 10)}.pdf`
      void drawingsPdf(sheets)
        .then((blob) => {
          if (win.closed) return
          const save = doc.getElementById('save') as HTMLAnchorElement | null
          if (save) {
            save.href = URL.createObjectURL(blob)
            save.download = fileName
            save.textContent = 'Изтегли PDF'
            save.removeAttribute('aria-disabled')
          }
          const file = new File([blob], fileName, { type: 'application/pdf' })
          const nav = win.navigator
          const share = doc.getElementById('share')
          if (share && nav.canShare?.({ files: [file] })) {
            share.style.display = ''
            share.addEventListener('click', () => {
              void nav.share({ files: [file], title: 'Чертежи на шкафовете' }).catch(() => {})
            })
          }
        })
        .catch(() => {
          const save = doc.getElementById('save')
          if (save) save.textContent = 'PDF не се получи — ползвай „Принтирай“'
        })
      win.setTimeout(() => win.print(), 400)
    }, 900)
    return () => window.clearTimeout(timer)
    // The drawings are taken once per click.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drawing])

  if (rows.length === 0) return null

  return (
    <>
      <Button
        type="button"
        variant="outline"
        className="w-full"
        disabled={drawing}
        onClick={() => {
          // Opened right away, while the click still counts: a tab opened later is blocked.
          const win = window.open('', '_blank')
          if (win) {
            win.document.write('<p style="font-family:system-ui,sans-serif;padding:16px">Подготвят се чертежите…</p>')
          }
          winRef.current = win
          setDrawing(true)
        }}
      >
        {drawing ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileDown className="h-4 w-4" />}
        {drawing ? 'Подготвя чертежите…' : 'Чертежи на всички шкафове (PDF)'}
      </Button>
      {drawing && (
        <div
          ref={hostRef}
          aria-hidden
          style={{ position: 'fixed', left: -10000, top: 0, width: 900, pointerEvents: 'none' }}
        >
          {rows.map(({ cabinet }) => (
            <div key={cabinet.id} data-cabinet={cabinet.id}>
              <CabinetPreview
                typeId={cabinet.typeId}
                params={{ ...cabinet.params }}
                drawStyle="line"
                showDimLines
                showFronts={false}
                doorView="hidden"
                finishes={finishes}
              />
            </div>
          ))}
        </div>
      )}
    </>
  )
}
