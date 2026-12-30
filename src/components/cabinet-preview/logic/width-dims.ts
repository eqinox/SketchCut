import { dimLabelBox, fitLabelX, type DimBox } from '@/components/cabinet-preview/logic/number-boxes'
import { isOverallPartitionMeasure, type WidthSpan } from '@/components/cabinet-preview/logic/open-spans'
import { writeOnce } from '@/components/cabinet-preview/logic/once'
import type { InteriorLayout } from '@/lib/cabinets'
import type { DrawCam, DrawPt } from '@/lib/cabinets/draw-3d'
import { formatMm } from '@/lib/utils'

/** Extra viewBox under the cabinet, only when a width number could not stay inside. */
export function widthDimPad(fontSize: number, rows: number): number {
  const pitch = Math.max(48, fontSize * 1.35)
  const n = Math.max(1, rows)
  return Math.max(28, fontSize * 0.45) + (n - 1) * pitch + fontSize * 1.25
}

export function widthDimInsideY(innerFloorY: number, fontSize: number, trackMm = 0): number {
  return innerFloorY - trackMm - Math.max(44, fontSize * 0.4)
}

/** A width with its place on the paper and in the 3D picture. */
export type WidthDim = {
  offsetMm: number
  /** Runs across another divider and is drawn under the cabinet. */
  overall: boolean
  /** The two faces it is between, and how far back they are. */
  x0: number
  x1: number
  za: number
  zb: number
  /** What it measures begins this much over the floor. */
  rise: number
  /** The line: its height, its depth in 3D (it touches both faces) and its two ends on the paper. */
  yy: number
  /** Its height in 3D. There it is always between the faces, also when the paper has it under the cabinet. */
  y3: number
  z: number
  a: DrawPt
  b: DrawPt
  /** Its number on the paper. */
  labelX: number
  labelY: number
  font: number
}

export function placeWidthDims(input: {
  partitions: InteriorLayout['partitions']
  leftovers: WidthSpan[]
  cam: DrawCam
  innerLeft: number
  insideY: number
  /** Under the cabinet, for those with no room inside. Without it they stay in the opening. */
  outsideY?: number
  /** The opening the widths are in. A line with its number may move up or down in it to get clear of the others. */
  between: { top: number; bottom: number }
  /** Every width stands at this depth, whatever the depth of the two faces, so the line is level. */
  z: number
  /** Depth of the front edge of the face at this width (a set-back page, or a side). */
  faceZ: (x: number) => number
  fontSize: number
  obstacles: DimBox[]
}): { places: WidthDim[]; outsideRows: number } {
  const lineDepth = input.z
  const [ceiling, ground] = [input.between.top, input.between.bottom].map((y) => input.cam.proj(input.innerLeft, y, lineDepth).y) as [number, number]
  /** Numbers already in the opening this wide. */
  const numbersIn = ({ startX, endX }: { startX: number; endX: number }) => {
    const [a, b] = [startX, endX].map((x) => input.cam.proj(input.innerLeft + x, input.insideY, input.faceZ(x)).x) as [number, number]
    return input.obstacles.filter((box) => {
      const x = box.x + box.w / 2
      return x > Math.min(a, b) && x < Math.max(a, b) && box.y < ground && box.y + box.h > ceiling
    }).length
  }
  /** From one face of an opening to the other, not over a page. */
  const isOpening = (p: { startX: number; endX: number }) =>
    !input.partitions.some((page) => Math.min(Math.max(p.startX, p.endX), page.xRight) - Math.max(Math.min(p.startX, p.endX), page.xLeft) > 0.5)
  const all = [
    ...input.partitions
      .filter((p) => p.from !== 'middle')
      .map((p) => {
        const overall = isOverallPartitionMeasure(p, input.partitions)
        return { startX: p.startX, endX: p.endX, offsetMm: p.offsetMm, overall, za: undefined, zb: undefined, rise: 0 }
      }),
    ...input.leftovers
      .map((p) => ({ za: undefined, zb: undefined, rise: 0, ...p, overall: false })),
  ]
  const raw = writeOnce(
    all,
    (a, b) => !a.overall && !b.overall && Math.abs(a.offsetMm - b.offsetMm) < 0.5 && (a.za == null) === (b.za == null) && (a.za != null || (isOpening(a) && isOpening(b))),
    numbersIn,
  ).sort((a, b) => Number(a.overall) - Number(b.overall))
  const obstacles = [...input.obstacles]
  let outsideRows = 0
  const places: WidthDim[] = raw.map((p) => {
    const worldA = input.innerLeft + p.startX
    const worldB = input.innerLeft + p.endX
    const za = p.za ?? input.faceZ(p.startX)
    const zb = p.zb ?? input.faceZ(p.endX)
    const lineAt = (yy: number) => ({
      a: { x: input.cam.proj(worldA, yy, za).x, y: input.cam.proj(worldA, yy, lineDepth).y },
      b: { x: input.cam.proj(worldB, yy, zb).x, y: input.cam.proj(worldB, yy, lineDepth).y },
    })
    const put = (yy: number, labelX: number, labelY: number, font: number, y3 = yy): WidthDim => ({
      offsetMm: p.offsetMm, overall: p.overall, x0: worldA, x1: worldB, za, zb, rise: p.rise ?? 0, yy, y3, z: Math.max(za, zb), ...lineAt(yy), labelX, labelY, font,
    })
    const { a, b } = lineAt(input.insideY)
    const centerX = (a.x + b.x) / 2
    const lineY = a.y
    const spanLo = Math.min(a.x, b.x)
    const spanHi = Math.max(a.x, b.x)
    const label = formatMm(p.offsetMm)
    const labelWiderThan = (font: number, lo: number, hi: number) => {
      const box = dimLabelBox(0, 0, label, font, false)
      return box.w + Math.max(2, font * 0.08) > Math.abs(hi - lo)
    }
    /** Center range that keeps the whole number between the two faces. */
    const contain = (font: number, lo: number, hi: number) => {
      const box = dimLabelBox(0, 0, label, font, false)
      const pad = Math.max(2, font * 0.08)
      const innerLo = Math.min(lo, hi) + box.w / 2 + pad
      const innerHi = Math.max(lo, hi) - box.w / 2 - pad
      if (innerHi < innerLo - 0.5) return null
      return { lo: innerLo, hi: innerHi }
    }
    /** On its line, and the line this much lower than the others of the row (or higher, under 0). */
    const atLine = (font: number, lower = 0) => {
      const bounds = contain(font, spanLo, spanHi)
      if (!bounds) return null
      const labelY = lineY + lower - font * 0.62
      const x = fitLabelX(centerX, labelY, label, font, obstacles, bounds.lo, bounds.hi)
      if (x == null) return null
      obstacles.push(dimLabelBox(x, labelY, label, font, false))
      return put(input.insideY + lower, x, labelY, font, input.insideY)
    }
    /** The number does not leave its line: they move together, as little as they can. */
    const moved = (font: number) => {
      const step = Math.max(12, font * 0.4)
      const up = input.insideY - font * 1.3 - input.between.top
      const down = input.between.bottom - input.insideY - font * 0.2
      for (let far = step; far <= Math.max(up, down); far += step) {
        const place = (far <= up ? atLine(font, -far) : null) ?? (far <= down ? atLine(font, far) : null)
        if (place) return place
      }
      return null
    }
    const placeOutside = () => {
      const { outsideY } = input
      if (outsideY == null) {
        // No room anywhere: small on its line, and `spreadNumbers` finds the best of it.
        const font = input.fontSize * 0.42
        return put(input.insideY, centerX, lineY - font * 0.62, font)
      }
      const pitch = Math.max(48, input.fontSize * 1.35)
      const scales = [1, 0.9, 0.8, 0.7, 0.6, 0.5, 0.42]
      for (const scale of scales) {
        const font = input.fontSize * scale
        if (labelWiderThan(font, spanLo, spanHi)) continue
        const bounds = contain(font, spanLo, spanHi)
        if (!bounds) continue
        for (let row = 0; row < 4; row += 1) {
          const yy = outsideY + row * pitch
          const labelY = yy + font * 0.62
          const x = fitLabelX(centerX, labelY, label, font, obstacles, bounds.lo, bounds.hi)
          if (x != null) {
            outsideRows = Math.max(outsideRows, row + 1)
            obstacles.push(dimLabelBox(x, labelY, label, font, false))
            return put(yy, x, labelY, font, input.insideY - (row + 1) * font * 0.5)
          }
        }
      }
      outsideRows = Math.max(outsideRows, 1)
      const font = input.fontSize * 0.42
      return put(outsideY, centerX, outsideY + font * 0.62, font, input.insideY - font * 0.5)
    }
    if (p.overall) return placeOutside()
    const fitted = atLine(input.fontSize)
    if (fitted) return fitted
    const minFont = Math.max(16, Math.round(input.fontSize * 0.45))
    let font = input.fontSize
    if (labelWiderThan(font, spanLo, spanHi)) {
      for (font = input.fontSize - 10; font >= minFont - 0.5; font -= 10) {
        const smaller = atLine(font)
        if (smaller) return smaller
        if (!labelWiderThan(font, spanLo, spanHi)) break
      }
    }
    const raised = moved(Math.max(minFont, font))
    if (raised) return raised
    for (let next = Math.max(minFont, font) - 10; next >= minFont - 0.5; next -= 10) {
      const smaller = atLine(next) ?? moved(next)
      if (smaller) return smaller
    }
    return placeOutside()
  })
  return { places, outsideRows }
}
