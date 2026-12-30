/** A size number as the drawing puts it, before the numbers are set apart. */
export type DimNumber = {
  x: number
  y: number
  label: string
  fontSize: number
  /** Degrees. */
  rotate?: number
  /** Length of its line: along it the number may slide. */
  run?: number
  /** How far its line is from the middle of the number, across the letters: down for an upright number. */
  off?: number
  /** A name in a frame, not a size. It belongs to this place on the paper and never leaves it. */
  within?: { x0: number; y0: number; x1: number; y1: number }
}

/** As it is kept on the drawn number, and read back from there. */
export function writeDimNumber({ x, y, fontSize, rotate = 0, run = 0, off = 0, within }: Omit<DimNumber, 'label'>): string {
  return [x, y, fontSize, rotate, run, off, ...(within ? [within.x0, within.y0, within.x1, within.y1] : [])].join('|')
}

export function readDimNumber(data: string, label: string): DimNumber {
  const [x, y, fontSize, rotate, run, off, x0, y0, x1, y1] = data.split('|').map(Number)
  return {
    x: x!, y: y!, fontSize: fontSize!, rotate, run, off, label,
    ...(y1 === undefined ? {} : { within: { x0: x0!, y0: y0!, x1: x1!, y1 } }),
  }
}

/** How wide the letters are, in heights of the letters. */
function letters(label: string): number {
  let em = 0
  for (const ch of label) em += ',. ·'.includes(ch) ? 0.3 : 0.62
  return em
}

/** The frame round a name. */
export function nameTagSize(label: string, fontSize: number): { w: number; h: number } {
  return { w: fontSize * (letters(label) + 0.7), h: fontSize * 1.36 }
}

/** How a number moves so that it is not over another one. */
export type NumberShift = { dx: number; dy: number; scale: number }

type Shape = { x: number; y: number; along: number; across: number; ux: number; uy: number; font: number }

/** Digits are all as wide as each other, in every font the app is drawn with. */
function shapeOf(n: DimNumber): Shape {
  const turn = ((n.rotate ?? 0) * Math.PI) / 180
  const frame = n.within && nameTagSize(n.label, n.fontSize)
  return {
    x: n.x,
    y: n.y,
    along: frame ? frame.w / 2 : (n.fontSize * letters(n.label)) / 2,
    across: frame ? frame.h / 2 : n.fontSize * 0.37,
    ux: Math.cos(turn),
    uy: Math.sin(turn),
    font: n.fontSize,
  }
}

/** How deep one is in the other, with this much of the letter's height kept between them. 0 is apart. */
function depthBetween(a: Shape, b: Shape, gapEm: number): number {
  const gap = gapEm * Math.min(a.font, b.font)
  const dx = b.x - a.x
  const dy = b.y - a.y
  let least = Infinity
  for (const [ax, ay] of [[a.ux, a.uy], [-a.uy, a.ux], [b.ux, b.uy], [-b.uy, b.ux]] as const) {
    const reach = (s: Shape) => s.along * Math.abs(s.ux * ax + s.uy * ay) + s.across * Math.abs(-s.uy * ax + s.ux * ay)
    const inside = reach(a) + reach(b) + gap - Math.abs(dx * ax + dy * ay)
    if (inside <= 0) return 0
    least = Math.min(least, inside)
  }
  return least
}

const GAP_EM = 0.22
const SCALES = [1, 0.85, 0.72, 0.6, 0.5, 0.4]

/** Are these two written over each other? */
export function numbersMeet(a: DimNumber, b: DimNumber, gapEm = 0): boolean {
  return depthBetween(shapeOf(a), shapeOf(b), gapEm) > 0
}

/** The number where it stands after its shift. */
export function shiftNumber(n: DimNumber, shift: NumberShift): DimNumber {
  return { ...n, x: n.x + shift.dx, y: n.y + shift.dy, fontSize: n.fontSize * shift.scale }
}

/** Is all of it inside its place on the paper? */
function staysIn({ x, y, along, across, ux, uy }: Shape, place: NonNullable<DimNumber['within']>): boolean {
  const w = along * Math.abs(ux) + across * Math.abs(uy)
  const h = along * Math.abs(uy) + across * Math.abs(ux)
  const e = 0.5
  return x - w >= place.x0 - e && x + w <= place.x1 + e && y - h >= place.y0 - e && y + h <= place.y1 + e
}

/** Is a name still in the opening or on the page it belongs to? */
export function staysInPlace(n: DimNumber): boolean {
  return !n.within || staysIn(shapeOf(n), n.within)
}

/** A number this far from its line, or nearer, is still read as the number of that line. */
export function lineReach(fontSize: number, scale = 1): number {
  return fontSize * (0.37 * scale + 0.5)
}

/** The nearest place where a number is over none of the others. It never leaves its line. */
function findPlace(n: DimNumber, others: Shape[]): { shift: NumberShift; shape: Shape } {
  let best = { cost: Infinity, shift: { dx: 0, dy: 0, scale: 1 }, shape: shapeOf(n) }
  const step = n.fontSize * 0.12
  for (const scale of SCALES) {
    const base = shapeOf({ ...n, fontSize: n.fontSize * scale })
    const slide = Math.max(n.fontSize, (n.run ?? 0) / 2 - base.along)
    const steps = Math.max(1, Math.min(24, Math.floor(slide / step)))
    for (let a = -steps; a <= steps; a += 1) {
      const along = (a / steps) * slide
      for (let c = -18; c <= 18; c += 1) {
        const across = c * step
        const cost = Math.abs(along) * 0.6 + Math.abs(across) + (1 - scale) * n.fontSize * 5
        if (cost >= best.cost) continue
        if (!n.within && Math.abs((n.off ?? 0) - across) > lineReach(n.fontSize, scale)) continue
        const dx = along * base.ux - across * base.uy
        const dy = along * base.uy + across * base.ux
        const shape = { ...base, x: base.x + dx, y: base.y + dy }
        if (n.within && !staysIn(shape, n.within)) continue
        // Still over another one: only when nothing else is left, and then the least of it.
        const over = others.reduce((sum, other) => sum + depthBetween(shape, other, GAP_EM), 0)
        const total = cost + (over > 0 ? n.fontSize * 20 + over * 10 : 0)
        if (total < best.cost) best = { cost: total, shift: { dx, dy, scale }, shape }
      }
    }
  }
  return best
}

/**
 * Sets apart the numbers of one drawing that are over each other. The larger one stays; the other
 * slides along its line or steps beside it, as little as it can, and is written smaller only when
 * there is no room.
 */
export function spreadNumbers(numbers: DimNumber[]): NumberShift[] {
  const shifts: NumberShift[] = numbers.map(() => ({ dx: 0, dy: 0, scale: 1 }))
  const shapes = numbers.map(shapeOf)
  const meets = (i: number) => shapes.some((other, j) => j !== i && depthBetween(shapes[i]!, other, GAP_EM) > 0)
  const crowded = () => numbers.map((_, i) => i).filter(meets)
  const place = (i: number, others: Shape[]) => {
    const found = findPlace(numbers[i]!, others)
    shifts[i] = found.shift
    shapes[i] = found.shape
  }
  const first = crowded()
  const settled = shapes.filter((_, i) => !first.includes(i))
  first.sort((a, b) => numbers[b]!.fontSize - numbers[a]!.fontSize || a - b)
  for (const i of first) {
    place(i, settled)
    settled.push(shapes[i]!)
  }
  // One that found no room: the one in its way moves too.
  for (let round = 0; round < 4; round += 1) {
    const still = crowded()
    if (still.length === 0) break
    still.sort((a, b) => numbers[a]!.fontSize - numbers[b]!.fontSize || a - b)
    for (const i of still) if (meets(i)) place(i, shapes.filter((_, j) => j !== i))
  }
  return shifts
}

/** Sets the numbers of a drawn sketch apart, on the page itself, so print and PDF take them as they stand. */
export function spreadDrawnNumbers(svg: SVGSVGElement) {
  const marks = [...svg.querySelectorAll<SVGGElement>('g[data-dim-number]')].filter((mark) => mark.closest('svg') === svg)
  const numbers = marks.map((mark) => readDimNumber(mark.dataset.dimNumber!, mark.textContent ?? ''))
  spreadNumbers(numbers).forEach(({ dx, dy, scale }, i) => {
    const mark = marks[i]!
    const { x, y } = numbers[i]!
    if (dx === 0 && dy === 0 && scale === 1) mark.removeAttribute('transform')
    else mark.setAttribute('transform', `translate(${x + dx} ${y + dy}) scale(${scale}) translate(${-x} ${-y})`)
  })
}
