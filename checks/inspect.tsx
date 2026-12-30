import { useContext } from 'react'
import { vi } from 'vitest'
import type { PaintedBoard } from './draw-check'
import type { DrawCam } from '@/lib/cabinets/draw-3d'
import type { SceneSolid } from '@/lib/cabinets/scene-solids'
import { lineReach, numbersMeet, readDimNumber, shiftNumber, spreadNumbers, staysInPlace, type DimNumber } from '@/lib/cabinets/dim-numbers'

const seen = vi.hoisted(() => ({ boards: [] as unknown[], solids: [] as unknown[], lines: [] as unknown[], numbers: [] as unknown[], angle: 30, cam: null as unknown, placed: false }))
// The drawing is made for real; every board and size line it paints and every solid 3D gets is written down.
vi.mock('@/lib/cabinets/draw-3d', async (original) => {
  const real = await original<typeof import('@/lib/cabinets/draw-3d')>()
  return {
    ...real,
    Board: (props: Parameters<typeof real.Board>[0]) => {
      const { x, y, z = 0, w, h, d, pick, faces = real.BOX_FACES } = props
      if (w > 0.4 && h > 0.4) seen.boards.push({ x, y, z, w, h, d, pick, faces })
      seen.angle = props.cam.depthAngle
      seen.cam = props.cam
      return real.Board(props)
    },
    DimLine: (props: Parameters<typeof real.DimLine>[0]) => {
      seen.lines.push(props)
      return real.DimLine(props)
    },
    DimText: (props: Parameters<typeof real.DimText>[0]) => {
      if (props.label) seen.numbers.push(props)
      return real.DimText(props)
    },
  }
})
vi.mock('@/lib/cabinets/scene-solids', async (original) => {
  const real = await original<typeof import('@/lib/cabinets/scene-solids')>()
  return {
    ...real,
    useCaptureSolid: (solid: SceneSolid | null) => {
      const place = useContext(real.DrawPlaceContext)
      // On the paper everything is where it is drawn; for the 3D it is moved to its place there.
      if (solid) seen.solids.push(seen.placed ? real.placeSolid(solid, place) : solid)
    },
  }
})
vi.stubGlobal('localStorage', { getItem: () => null, setItem() {}, removeItem() {} })

const { renderToStaticMarkup } = await import('react-dom/server')
const { CabinetPreview } = await import('@/components/CabinetPreview')
const { InsideNamesContext } = await import('@/lib/cabinets/draw-3d')
const { generateCabinet } = await import('@/lib/cabinets')
const { frontsInOneLine } = await import('@/lib/cabinets/zones')
const { wrongSpots } = await import('./draw-check')

type Box = { piece: string; x0: number; x1: number; y0: number; y1: number; z0: number; z1: number }

type SizeLine = { x1: number; y1: number; x2: number; y2: number }

const FRONT = /^(door|drawer-front)/

function samePiece(a: Box, b: Box): boolean {
  const over = (lo1: number, hi1: number, lo2: number, hi2: number) => Math.min(hi1, hi2) - Math.max(lo1, lo2)
  const x = over(a.x0, a.x1, b.x0, b.x1)
  const y = over(a.y0, a.y1, b.y0, b.y1)
  const z = over(a.z0, a.z1, b.z0, b.z1)
  return x > 0.5 && z > 0.5 && y > -0.5
}

/** One cabinet drawn: what was painted, and each board in its place. */
export function draw(typeId: string, params: Record<string, unknown>, showFronts: boolean, model = false) {
  seen.boards = []
  seen.solids = []
  seen.lines = []
  seen.numbers = []
  seen.placed = model
  const html = renderToStaticMarkup(
    <CabinetPreview typeId={typeId} params={params} part="main" drawStyle="line" captureSolids={model} showFronts={showFronts} showDimLines showOpeningDims />,
  )
  if (seen.boards.length === 0) throw new Error('Проверката не вижда чертежа: `./inspect` трябва да се зареди първо.')
  const pieces: Box[] = []
  for (const solid of seen.solids as SceneSolid[]) {
    if (solid.kind !== 'box' || !solid.piece || solid.metal || solid.glass || solid.piece.startsWith('leg-')) continue
    const box: Box = { piece: solid.piece, x0: solid.x, x1: solid.x + solid.w, y0: solid.y, y1: solid.y + solid.h, z0: solid.z, z1: solid.z + solid.d }
    // A board is sometimes drawn in parts, one over the other. The same name elsewhere is another board.
    for (;;) {
      const part = pieces.findIndex((piece) => piece.piece === box.piece && samePiece(piece, box))
      if (part < 0) break
      const old = pieces.splice(part, 1)[0]!
      Object.assign(box, { x0: Math.min(old.x0, box.x0), x1: Math.max(old.x1, box.x1), y0: Math.min(old.y0, box.y0), y1: Math.max(old.y1, box.y1), z0: Math.min(old.z0, box.z0), z1: Math.max(old.z1, box.z1) })
    }
    pieces.push(box)
  }
  const solids = seen.solids as SceneSolid[]
  const sizes = solids.filter((solid) => solid.kind === 'dim')
  const boxes = solids.filter((solid) => solid.kind === 'box')
  const rods = solids.filter((solid) => solid.kind === 'rail')
  const thin = [...html.matchAll(/<line x1="([^"]+)" y1="([^"]+)" x2="([^"]+)" y2="([^"]+)"/g)].map(([, ...at]): SizeLine => {
    const [x1, y1, x2, y2] = at.map(Number) as [number, number, number, number]
    return { x1, y1, x2, y2 }
  })
  return { painted: seen.boards as PaintedBoard[], pieces, boxes, rods, angle: seen.angle, cam: seen.cam as DrawCam, lines: seen.lines as SizeLine[], thin, sizes, numbers: seen.numbers as DimNumber[] }
}

/** A front that covers the edges of the sides, not one that stands between them. */
function overlays(piece: string, params: Record<string, unknown>): boolean {
  if (!FRONT.test(piece) || piece.startsWith('door-slide')) return false
  // A door under drawers is on their line.
  const { innerDoors, innerDrawerFronts } = frontsInOneLine(params as Parameters<typeof frontsInOneLine>[0])
  return piece.startsWith('door') ? innerDoors !== true : innerDrawerFronts !== true
}

const mm = (n: number) => Math.round(n * 10) / 10
const numberOn = (label: string) => Number(label.replace(/\s/g, '').replace(',', '.'))

/** The numbers written on the boards themselves, by board. */
export function numbersOnBoards(typeId: string, params: Record<string, unknown>): Record<string, number> {
  return Object.fromEntries(draw(typeId, params, false).sizes.flatMap((size) => (size.of ? [[size.of, numberOn(size.label)]] : [])))
}

/** The drawing with the names of its openings and pages: what is written, and what is wrong with where it is. */
export function namesOn(typeId: string, params: Record<string, unknown>): { names: string[]; mistakes: string[] } {
  const mistakes: string[] = []
  let names: string[] = []
  for (const showOpeningDims of [false, true]) {
    seen.lines = []
    const html = renderToStaticMarkup(
      <InsideNamesContext.Provider value={{ openings: 'names', pages: true, shelves: true }}>
        <CabinetPreview typeId={typeId} params={params} part="main" drawStyle="line" showOpeningDims={showOpeningDims} />
      </InsideNamesContext.Provider>,
    )
    const marks = [...html.matchAll(/<g data-dim-number="([^"]+)">(.*?)<\/text>/g)].map(([, data, inner]) => readDimNumber(data!, inner!.replace(/<[^>]+>/g, '')))
    const shifts = spreadNumbers(marks)
    const placed = marks.map((mark, i) => shiftNumber(mark, shifts[i]!))
    mistakes.push(...strayNumbers(marks, placed, seen.lines as SizeLine[]))
    const own = placed.filter((mark) => mark.within)
    names = own.map((mark) => mark.label)
    if (new Set(names).size !== names.length) mistakes.push(`едно име на две места: ${names.join(', ')}`)
    for (const name of own) {
      if (!staysInPlace(name)) mistakes.push(`„${name.label}“ излиза от мястото си`)
      for (const other of placed) {
        if (other !== name && numbersMeet(name, other)) mistakes.push(`„${name.label}“ е върху ${other.label}`)
      }
    }
  }
  return { names, mistakes }
}

/** Numbers that ended away from the line they are the size of. */
function strayNumbers(numbers: DimNumber[], placed: DimNumber[], lines: SizeLine[]): string[] {
  return placed.flatMap((number, i) => {
    const { run = 0, label, x, y, fontSize } = number
    if (number.within || run < 0.5) return []
    const level = !number.rotate
    const own = lines.some(({ x1, y1, x2, y2 }) => {
      const [lo, hi, across] = level ? [Math.min(x1, x2), Math.max(x1, x2), y1 - y] : [Math.min(y1, y2), Math.max(y1, y2), x1 - x]
      const along = level ? x : y
      const beyond = Math.max(lo - along, along - hi, 0)
      return near(hi - lo, run) && Math.abs(across) < lineReach(numbers[i]!.fontSize, fontSize / numbers[i]!.fontSize) + 1 && beyond < numbers[i]!.fontSize * 1.2
    })
    return own ? [] : [`числото ${label} не е до чертата си`]
  })
}

const near = (a: number, b: number, by = 0.6) => Math.abs(a - b) < by

type Solid = { x: number; y: number; z: number; w: number; h: number; d: number }

/** Everything a size can reach. The mirror board of a vanity has its own outer sizes. */
function solidsOf({ boxes, rods }: ReturnType<typeof draw>): { all: Solid[]; wholes: Solid[] } {
  const all: Solid[] = [...boxes, ...rods.map((rod) => ({ ...rod, z: Math.min(rod.z0, rod.z1), d: rod.d + Math.abs(rod.z1 - rod.z0) }))]
  const whole = (list: Solid[]): Solid => {
    const [x, y] = [Math.min(...list.map((one) => one.x)), Math.min(...list.map((one) => one.y))]
    // The outer sizes are measured at the very front, also when the sides begin a little behind it.
    return { x, y, z: 0, w: Math.max(...list.map((one) => one.x + one.w)) - x, h: Math.max(...list.map((one) => one.y + one.h)) - y, d: Math.max(...list.map((one) => one.z + one.d)) }
  }
  const mirror = boxes.filter((box) => box.piece === 'mirror-board')
  const cabinet = boxes.filter((box) => box.assembly === 'feet' || (box.piece && box.piece !== 'mirror-board' && !FRONT.test(box.piece)))
  return { all, wholes: [cabinet, mirror].filter((list) => list.length > 0).map(whole) }
}

/**
 * Size lines on the paper with an end in the air. A line ends at the front edge of the board it is
 * measured to; down and to the left it may also end further in, on the face that is seen. Or a thin line
 * goes from its end to that place.
 */
function looseLines(view: ReturnType<typeof draw>): string[] {
  const { lines, thin, cam } = view
  const { all, wholes } = solidsOf(view)
  const at = (x: number, y: number, z: number) => cam.proj(x, y, z)
  /** How far back a point of the paper is, on a face this high. */
  const depthAt = (faceY: number, y: number) => (y - at(0, faceY, 0).y) / (at(0, 0, 1).y - at(0, 0, 0).y)
  const reaches = (x: number, y: number, level: boolean) =>
    all.some((box) => {
      const [a, b] = [at(box.x, box.y, box.z), at(box.x + box.w, box.y + box.h, box.z)]
      const [back, slope] = [at(box.x, box.y, box.z + box.d), (at(0, 0, 1).x - at(0, 0, 0).x) / (at(0, 0, 1).y - at(0, 0, 0).y)]
      if (level) {
        if (y > a.y - 1 && y < b.y + 1 && (near(a.x, x) || near(b.x, x))) return true
        // On the right face of a board: it goes back up and to the right.
        const right = b.x + (back.x - a.x)
        const rise = (x - b.x) / slope
        return x > b.x - 0.6 && x < right + 0.6 && y > a.y + rise - 1 && y < b.y + rise + 1
      }
      if (x > a.x - 1 && x < b.x + 1 && (near(a.y, y) || near(b.y, y))) return true
      // On the upper face of a board.
      const depth = depthAt(box.y, y)
      const shift = depth * (at(0, 0, 1).x - at(0, 0, 0).x)
      return depth > box.z - 2 && depth < box.z + box.d + 2 && x > at(box.x, 0, 0).x + shift - 1 && x < at(box.x + box.w, 0, 0).x + shift + 1
    })
  const out: string[] = []
  for (const { x1, y1, x2, y2 } of lines) {
    const level = near(y1, y2)
    // Slanted ones go back along the depth. A gap of nothing has no line to speak of.
    if ((!level && !near(x1, x2)) || (level && near(x1, x2))) continue
    const ends = [[x1, y1], [x2, y2]] as const
    // As long as the whole cabinet, and beside it: anywhere between its front and its back corner.
    const outer = wholes.some((box) => {
      const [front, back] = [at(box.x, box.y, box.z), at(box.x, box.y, box.z + box.d)]
      const [size, from, to] = level ? [box.w, front.x, back.x] : [box.h, back.y, front.y]
      const start = level ? Math.min(x1, x2) : Math.min(y1, y2)
      return near(Math.abs(level ? x2 - x1 : y2 - y1), size) && start > from - 0.6 && start < to + 0.6
    })
    if (outer) continue
    const besideAll = !level && wholes.every((box) => x1 < at(box.x, 0, 0).x)
    for (const [x, y] of ends) {
      if (reaches(x, y, level)) continue
      if (besideAll && all.some((box) => [box.y, box.y + box.h].some((face) => near(at(0, face, box.z).y, y) || near(at(0, face, 0).y, y)))) continue
      // A cabinet that is open at the top is measured to the upper edge of its sides, one on feet to the floor.
      const edge = (box: Solid) =>
        (wholes.some((whole) => near(whole.y, box.y)) && near(at(0, box.y, box.z).y, y)) ||
        (wholes.some((whole) => near(whole.y + whole.h, box.y + box.h)) && near(at(0, box.y + box.h, box.z).y, y))
      if (!level && all.some(edge)) continue
      const foot = level && thin.some((one) => near(one.x1, x) && near(one.x2, x) && ((near(one.y1, y) && reaches(x, one.y2, true)) || (near(one.y2, y) && reaches(x, one.y1, true))))
      if (!foot) out.push(`${level ? 'хоризонталната' : 'изправената'} черта от ${mm(level ? x1 : y1)} до ${mm(level ? x2 : y2)} (на ${mm(level ? y : x)}) не опира при ${mm(level ? x : y)}`)
    }
  }
  return out
}

/** The same in 3D: both ends touch a board. The outer sizes stand beside the cabinet. */
function looseSizes(view: ReturnType<typeof draw>): string[] {
  const { all, wholes } = solidsOf(view)
  const within = (value: number, from: number, size: number) => value > from - 1.1 && value < from + size + 1.1
  const touches = (x: number, y: number, z: number) => all.some((box) => within(x, box.x, box.w) && within(y, box.y, box.h) && within(z, box.z, box.d))
  const [cabinet] = wholes as [Solid]
  const out: string[] = []
  for (const { tag, label, x0, y0, z0, x1, y1, z1 } of view.sizes) {
    if (tag) continue
    const ends = [[x0, y0, z0], [x1, y1, z1]] as const
    if (ends.every(([x, y]) => !within(x, cabinet.x, cabinet.w) || !within(y, cabinet.y, cabinet.h))) continue
    for (const [x, y, z] of ends) {
      // Under two rails the middle is open: the size ends level with them.
      const underRails = view.boxes.some((box) => box.piece?.startsWith('rail-') && within(x, box.x, box.w) && near(y, box.y + box.h))
      const open = !near(y0, y1) && (underRails || near(y, cabinet.y) || near(y, cabinet.y + cabinet.h))
      if (!open && !touches(x, y, z)) out.push(`чертата за ${label} не опира при ${mm(x)}:${mm(y)}:${mm(z)}`)
    }
  }
  return out
}

/** Every mistake found in one cabinet, in words. Empty is right. */
export function inspectCabinet(typeId: string, params: Record<string, unknown>): string[] {
  const out: string[] = []
  const inside = draw(typeId, params, false)
  const closed = draw(typeId, params, true)

  // 1. What stands in front is what shows.
  for (const [name, view] of [['без врати', inside], ['с врати', closed]] as const) {
    const sideFront = view.pieces.find((piece) => piece.piece === 'side-left')?.z0 ?? 0
    // Without a name are the small things: shelf pins, tracks, handles, glass.
    const painted = view.painted.filter((board) => board.pick).map((board) =>
      // Overlay fronts are drawn on the sides' own line; on the cabinet they stand in front of it.
      board.pick && overlays(board.pick, params) && board.z === 0 && sideFront < board.d
        ? { ...board, ahead: board.d }
        : board,
    )
    for (const spot of wrongSpots(painted, view.angle)) {
      out.push(`чертеж ${name}: вижда се „${spot.drawn}“, а отпред е „${spot.shouldBe}“ (${spot.points} точки, напр. ${spot.at.join(':')})`)
    }
  }

  // 2. Every board is cut as big as it is drawn, and nothing is drawn that is not cut.
  const cut = generateCabinet(typeId, params).panels
  const thickness = Number(params.thickness) || 18
  const left = [...closed.pieces]
  const sizesOf = (piece: Box) => [piece.x1 - piece.x0, piece.y1 - piece.y0, piece.z1 - piece.z0].sort((a, b) => a - b)
  /** The drawn board with this name; of several, the one nearest in size. */
  const take = (key: string, want: number[]) => {
    const far = (piece: Box) => Math.abs(sizesOf(piece)[1]! - want[0]!) + Math.abs(sizesOf(piece)[2]! - want[1]!)
    const same = left.filter((piece) => piece.piece === key || (key === 'back' && piece.piece.startsWith('back')))
    const best = same.sort((a, b) => far(a) - far(b))[0]
    if (best) left.splice(left.indexOf(best), 1)
    return best
  }
  for (const panel of cut) {
    const keys = panel.role === 'back' ? Array.from({ length: panel.quantity }, () => 'back') : (panel.pieceKeys ?? [])
    const band = (side: 'top' | 'bottom' | 'left' | 'right') => (panel.edges[side] && panel.edges.thickness === 'mm2' && /без канта/.test(panel.note ?? '') ? 2 : 0)
    const want = [panel.width + band('left') + band('right'), panel.height + band('top') + band('bottom')].sort((a, b) => a - b)
    for (const key of keys) {
      const piece = take(key, want)
      if (!piece) {
        out.push(`реже се, но го няма на чертежа: ${panel.name} (${key}) ${mm(panel.width)} × ${mm(panel.height)}`)
        continue
      }
      const sizes = sizesOf(piece)
      // Fronts are drawn over the whole cabinet; the 1.5 mm gap on each side is only in the cut.
      // A sliding door is drawn with its two aluminium profiles.
      const more = key.startsWith('door-slide') ? 41 : FRONT.test(key) ? 3.01 : 0
      const off = (drawn: number, asked: number) => drawn - asked > 1.01 + more || asked - drawn > 1.01
      if (off(sizes[1]!, want[0]!) || off(sizes[2]!, want[1]!)) {
        out.push(`${panel.name} (${key}): реже се ${mm(want[0]!)} × ${mm(want[1]!)}, а е начертано ${mm(sizes[1]!)} × ${mm(sizes[2]!)}`)
      }
      const thick = panel.material === 'hardboard' ? 3 : thickness
      if (Math.abs(sizes[0]! - thick) > 0.6) out.push(`${panel.name} (${key}): дебелина ${mm(sizes[0]!)} на чертежа, а е ${thick}`)
    }
  }
  for (const piece of left) out.push(`на чертежа е, но не се реже: ${piece.piece}`)
  // The number written on a board is the size it is cut to.
  for (const size of [...inside.sizes, ...closed.sizes]) {
    if (!size.of) continue
    const board = cut.find((panel) => panel.pieceKeys?.includes(size.of!))
    if (numberOn(size.label) !== board?.height) out.push(`на ${size.of} пише ${size.label}, а се реже ${board ? mm(board.height) : 'нищо'}`)
  }

  // 3. No board runs into another, no front into another front. Under 1 mm is only rounding.
  const carcass = inside.pieces
  const fronts = closed.pieces.filter((piece) => FRONT.test(piece.piece))
  // An outer front is drawn on the edge of the sides, so only the ones between them are held against the boards.
  const between = fronts.filter((piece) => !overlays(piece.piece, params) && !piece.piece.startsWith('door-slide'))
  const groups: (readonly [Box, Box[]])[] = [
    ...carcass.map((piece, i) => [piece, carcass.slice(i + 1)] as const),
    ...fronts.map((piece, i) => [piece, fronts.slice(i + 1)] as const),
    ...between.map((piece) => [piece, carcass.filter((board) => !board.piece.startsWith('filler'))] as const),
  ]
  groups.forEach(([a, group]) => {
    for (const b of group) {
      const x = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)
      const y = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0)
      const z = Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0)
      if (x > 1.01 && y > 1.01 && z > 1.01) out.push(`${a.piece} и ${b.piece} влизат едно в друго (${mm(x)} × ${mm(y)} × ${mm(z)})`)
    }
  })

  // A front between the sides does not rub on the board under it.
  for (const front of between) {
    for (const board of carcass) {
      const x = Math.min(front.x1, board.x1) - Math.max(front.x0, board.x0)
      const z = Math.min(front.z1, board.z1) - Math.max(front.z0, board.z0)
      const gap = board.y0 - front.y1
      if (x > 1.01 && z > 1.01 && gap > -1.01 && gap < 2.99) out.push(`${front.piece} е на ${mm(gap)} мм над ${board.piece}, а трябва поне на 3`)
    }
  }

  // 4. The back ends with the bottom: not lower, not higher.
  const bottoms = carcass.filter((piece) => piece.piece.startsWith('bottom'))
  if (bottoms.length > 0) {
    const under = Math.max(...bottoms.map((piece) => piece.y1))
    for (const back of carcass.filter((piece) => piece.piece.startsWith('back'))) {
      if (Math.abs(under - back.y1 - 1) > 0.6) out.push(`${back.piece} свършва на ${mm(under - back.y1)} мм от долния край на дъното, а трябва на 1`)
    }
  }

  // 5. Every size line is upright, level or along the depth, on the paper and in 3D, and as long as its number.
  const slope = Math.tan((closed.angle * Math.PI) / 180)
  for (const { x1, y1, x2, y2 } of [...inside.lines, ...closed.lines]) {
    const dx = x2 - x1
    const dy = y2 - y1
    if (Math.abs(dx) > 0.5 && Math.abs(dy) > 0.5 && Math.abs(dy + dx * slope) > 0.5) {
      out.push(`чертата с размера е под наклон: от ${mm(x1)}:${mm(y1)} до ${mm(x2)}:${mm(y2)}`)
    }
  }
  for (const size of [...inside.sizes, ...closed.sizes]) {
    const along = [size.x1 - size.x0, size.y1 - size.y0, size.z1 - size.z0].filter((far) => Math.abs(far) > 0.5)
    if (along.length > 1) out.push(`размерът ${size.label} в 3D е под наклон`)
    const upright = along.length === 1 && Math.abs(size.y1 - size.y0) > 0.5
    if (upright && Math.abs(Math.abs(along[0]!) - numberOn(size.label)) > 1.01) out.push(`чертата за ${size.label} е дълга ${mm(Math.abs(along[0]!))}`)
  }

  // 6. No number is written over another, and each is beside its own line.
  for (const [name, view] of [['без врати', inside], ['с врати', closed]] as const) {
    const shifts = spreadNumbers(view.numbers)
    const numbers = view.numbers.map((number, i) => shiftNumber(number, shifts[i]!))
    for (const text of strayNumbers(view.numbers, numbers, view.lines)) out.push(`чертеж ${name}: ${text}`)
    numbers.forEach((a, i) => {
      for (const b of numbers.slice(i + 1)) {
        if (numbersMeet(a, b)) out.push(`чертеж ${name}: числата ${a.label} и ${b.label} се застъпват`)
      }
    })
  }

  // 7. Every drawer box has its two runners, and each stands exactly under it. An opening too narrow
  // for a box has only the front.
  const drawers = Map.groupBy(closed.boxes.filter((box) => box.slide && !box.piece && !box.assembly), (box) => box.slide!.id)
  const runners = closed.boxes.filter((box) => box.assembly === 'slide')
  for (const [id, box] of drawers) {
    const sides = box.filter((board) => board.w < board.d)
    const x0 = Math.min(...sides.map((side) => side.x))
    const x1 = Math.max(...sides.map((side) => side.x + side.w))
    const bottom = Math.max(...sides.map((side) => side.y + side.h))
    const beside = [-1, 1].map((way) =>
      runners.filter((runner) => (way < 0 ? Math.abs(runner.x - x0) : Math.abs(runner.x + runner.w - x1)) < 40).map((runner) => mm(runner.y + runner.h - bottom)),
    )
    beside.forEach((off, i) => {
      if (!off.includes(0)) out.push(`${id}: водачът ${i === 0 ? 'отляво' : 'отдясно'} не е под чекмеджето (разлика ${off.join(', ') || 'няма водач'})`)
    })
  }

  // 8. Both ends of every size line reach the board that is measured.
  for (const [name, view] of [['без врати', inside], ['с врати', closed]] as const) {
    for (const text of looseLines(view)) out.push(`чертеж ${name}: ${text}`)
  }
  for (const text of looseSizes(draw(typeId, params, true, true))) out.push(`3D: ${text}`)
  return out
}
