import { jsPDF } from 'jspdf'

/**
 * Black pencil on white paper, the same as „Чертеж“ in the app (`.pencil-drawing` in index.css):
 * every fill white, every line and number black. Put inside each drawing, so it holds in a PDF too.
 */
const PENCIL_CSS =
  ":is(polygon, path, rect, circle, ellipse, polyline, g)[fill]:not([fill='none']):not([fill='#111111']) { fill: #ffffff !important; }" +
  ":is(polygon, path, rect, circle, ellipse, line, polyline, g)[stroke]:not([stroke='none']):not([stroke='#ffffff']) { stroke: #000000 !important; }" +
  "text { fill: #000000 !important; font-family: system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif; } image { display: none; }"

export type DrawingFigure = { caption: string; markup: string; width: number; height: number }
export type DrawingSheet = { title: string; meta: string; figures: DrawingFigure[] }

/** A drawing from the page as a stand-alone black and white SVG, with its own size. */
export function pencilFigure(svg: SVGSVGElement, caption: string): DrawingFigure {
  const copy = svg.cloneNode(true) as SVGSVGElement
  const box = svg.viewBox?.baseVal
  const width = box && box.width > 0 ? box.width : svg.clientWidth || 800
  const height = box && box.height > 0 ? box.height : svg.clientHeight || 600
  copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
  copy.setAttribute('width', String(width))
  copy.setAttribute('height', String(height))
  copy.removeAttribute('style')
  copy.removeAttribute('class')
  const style = document.createElementNS('http://www.w3.org/2000/svg', 'style')
  style.textContent = PENCIL_CSS
  copy.insertBefore(style, copy.firstChild)
  return { caption, markup: copy.outerHTML, width, height }
}

function loadSvg(markup: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(new Blob([markup], { type: 'image/svg+xml;charset=utf-8' }))
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve(img)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('svg'))
    }
    img.src = url
  })
}

// A4 at 150 dpi. The words are drawn on the picture: the PDF's own fonts have no Cyrillic.
const PAGE_W = 1240
const PAGE_H = 1754
const MARGIN = 70

/** All the drawings as an A4 PDF: one cabinet per page, a long one goes on to the next page. */
export async function drawingsPdf(sheets: DrawingSheet[]): Promise<Blob> {
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  let first = true
  let canvas: HTMLCanvasElement | null = null
  let ctx: CanvasRenderingContext2D | null = null
  let y = 0
  const flush = () => {
    if (!canvas) return
    if (!first) pdf.addPage()
    first = false
    pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, 210, 297)
    canvas = null
    ctx = null
  }
  const newPage = (title: string, meta: string) => {
    flush()
    canvas = document.createElement('canvas')
    canvas.width = PAGE_W
    canvas.height = PAGE_H
    ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, PAGE_W, PAGE_H)
    ctx.fillStyle = '#000000'
    ctx.textBaseline = 'top'
    ctx.font = 'bold 38px system-ui, sans-serif'
    ctx.fillText(title, MARGIN, MARGIN)
    ctx.font = '26px system-ui, sans-serif'
    ctx.fillText(meta, MARGIN, MARGIN + 52)
    y = MARGIN + 104
  }
  for (const sheet of sheets) {
    newPage(sheet.title, sheet.meta)
    for (const figure of sheet.figures) {
      let img: HTMLImageElement
      try {
        img = await loadSvg(figure.markup)
      } catch {
        continue
      }
      const maxW = PAGE_W - 2 * MARGIN
      const captionH = figure.caption ? 36 : 0
      // As big as the rest of the page allows. Only a drawing that would come out small goes on
      // to the next page.
      const fit = () => Math.min(maxW / figure.width, (PAGE_H - MARGIN - y - captionH) / figure.height)
      if (fit() * figure.height < 420 && y > MARGIN + 104) newPage(`${sheet.title} (продължение)`, sheet.meta)
      const scale = Math.max(0.05, fit())
      const w = figure.width * scale
      const h = figure.height * scale
      const c = ctx as CanvasRenderingContext2D | null
      if (!c) continue
      if (figure.caption) {
        c.font = '24px system-ui, sans-serif'
        c.fillStyle = '#000000'
        c.fillText(figure.caption, MARGIN, y)
        y += 36
      }
      c.drawImage(img, MARGIN + (maxW - w) / 2, y, w, h)
      y += h + 30
    }
  }
  flush()
  return pdf.output('blob')
}
