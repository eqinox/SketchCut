import { useEffect, useRef, useState } from 'react'
import { FileDown, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { CabinetPreview } from '@/components/CabinetPreview'
import { getCabinetType, type CabinetInstance } from '@/lib/cabinets'
import { cabinetOuterSize, isCombinationType } from '@/lib/cabinets/compose'
import type { BoardFinish } from '@/lib/board-finishes'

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
    .filter(({ cabinet }) => !isCombinationType(cabinet.typeId))

  useEffect(() => {
    if (!drawing) return
    // Give the drawings a moment to lay out, then copy them into the print page.
    const timer = window.setTimeout(() => {
      const win = winRef.current
      const host = hostRef.current
      setDrawing(false)
      if (!win || win.closed || !host) return
      const pages = rows
        .map(({ cabinet, index }) => {
          const box = host.querySelector(`[data-cabinet="${cabinet.id}"]`)
          if (!box) return ''
          const svgs = [...box.querySelectorAll('svg[role="img"]')].filter((svg) => !svg.parentElement?.closest('svg'))
          const figures = svgs
            .map((svg) => {
              const copy = svg.cloneNode(true) as SVGSVGElement
              copy.style.height = 'auto'
              copy.style.width = '100%'
              copy.style.background = '#ffffff'
              // The card's own title: „3D Изглед отпред“, „Чекмедже, чело 143 / 142 мм · 4 бр.“…
              const label = svg.closest('[data-drawing-title]')?.getAttribute('data-drawing-title') ?? svg.getAttribute('aria-label') ?? ''
              return `<figure class="pencil-drawing">${label ? `<figcaption>${escapeHtml(label)}</figcaption>` : ''}${copy.outerHTML}</figure>`
            })
            .join('')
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
          return `<section class="page">
            <h1>Ш${index + 1} · ${escapeHtml(cabinet.name)}</h1>
            <p class="meta">${escapeHtml([type, size].filter(Boolean).join(' · '))}${escapeHtml(qty)}</p>
            ${figures || '<p class="meta">Няма чертеж за този шкаф.</p>'}
          </section>`
        })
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
    .page { break-after: page; page-break-after: always; padding-bottom: 12px; }
    .page:last-child { break-after: auto; page-break-after: auto; }
    h1 { font-size: 18px; }
    .meta { font-size: 13px; color: #333; margin: 2px 0 8px; }
    figure { break-inside: avoid; page-break-inside: avoid; margin-bottom: 10px; }
    figcaption { font-size: 12px; color: #555; margin-bottom: 2px; }
    svg { display: block; width: 100%; height: auto; max-height: 24cm; }
    /* Black pencil on white paper, the same as „Чертеж“ in the app: every fill white, every line and number black. */
    .pencil-drawing :is(polygon, path, rect, circle, ellipse, polyline, g)[fill]:not([fill='none']):not([fill='#111111']) { fill: #ffffff !important; }
    .pencil-drawing :is(polygon, path, rect, circle, ellipse, line, polyline, g)[stroke]:not([stroke='none']):not([stroke='#ffffff']) { stroke: #000000 !important; }
    .pencil-drawing text { fill: #000000 !important; }
    .pencil-drawing image { display: none; }
    @page { size: A4; margin: 10mm; }
    @media print { body { padding: 0; } .top { display: none; } }
  </style>
</head>
<body>
  <p class="top">Чертежи на шкафовете · ${escapeHtml(date)} · За PDF: Принтирай → Запази като PDF.</p>
  ${pages}
</body>
</html>`)
      win.document.close()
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
