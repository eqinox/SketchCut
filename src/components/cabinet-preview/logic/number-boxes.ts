export type DimBox = { x: number; y: number; w: number; h: number }

/** Width of a dimension number. Digits are ~0.62 em; the comma is narrower. */
function dimLabelWidth(label: string, fontSize: number): number {
  let em = 0
  for (const ch of label) {
    if (ch === ',' || ch === '.') em += 0.32
    else if (ch === ' ') em += 0.28
    else if (ch === '1') em += 0.4
    else em += 0.62
  }
  return fontSize * Math.max(0.95, em)
}

export function dimLabelBox(cx: number, cy: number, label: string, fontSize: number, rotated: boolean): DimBox {
  const along = dimLabelWidth(label, fontSize)
  const across = fontSize * 1.05
  if (rotated) return { x: cx - across / 2, y: cy - along / 2, w: across, h: along }
  return { x: cx - along / 2, y: cy - across / 2, w: along, h: across }
}

function dimBoxesOverlap(a: DimBox, b: DimBox, gap = 8): boolean {
  return a.x < b.x + b.w + gap && a.x + a.w + gap > b.x && a.y < b.y + b.h + gap && a.y + a.h + gap > b.y
}

export function fitLabelX(
  centerX: number,
  labelY: number,
  label: string,
  font: number,
  obstacles: DimBox[],
  lo: number,
  hi: number,
): number | null {
  const step = Math.max(8, font * 0.22)
  const reach = Math.max(Math.abs(hi - centerX), Math.abs(centerX - lo), step)
  const xs = [centerX]
  for (let d = step; d <= reach + 0.1; d += step) xs.push(centerX + d, centerX - d)
  for (const x of xs) {
    if (x < Math.min(lo, hi) || x > Math.max(lo, hi)) continue
    const box = dimLabelBox(x, labelY, label, font, false)
    if (!obstacles.some((o) => dimBoxesOverlap(box, o))) return x
  }
  return null
}
