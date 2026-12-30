import { KITCHEN_WALL_TYPE_ID, parseKitchenWallParams, wallCarcassDepth, wallInterior } from '@/lib/cabinets/kitchen-wall'
import { parseDuct, shelfBoards, type Duct, type DuctPoint } from '@/lib/cabinets/duct'
import { isFillerType } from '@/lib/cabinets/filler'
import { followsCabinets } from '@/lib/cabinets/kick'
import type { RoomPlan } from '@/lib/room'
import { alongGrowsRight, DRAFT_OPENING_ID, openingsIn, type RoomOpening, type RoomWall } from '@/lib/room-openings'
import type { StandingCabinet } from '@/lib/worktops'

/** Left between the pipe and a board that runs along it. */
const CLEAR_MM = 5
/** How high a built-in hood is inside its cabinet. */
export const BUILT_IN_HOOD_MM = 180

const WALLS_OF: Record<StandingCabinet['turn'], { behind: RoomWall; left: RoomWall; right: RoomWall }> = {
  0: { behind: 'back', left: 'left', right: 'right' },
  1: { behind: 'right', left: 'back', right: 'front' },
  2: { behind: 'front', left: 'right', right: 'left' },
  3: { behind: 'left', left: 'front', right: 'back' },
}

export function wallsAround(turn: StandingCabinet['turn']) {
  return WALLS_OF[turn]
}

export type DuctPlan = {
  /** The pipe in each wall cabinet it goes through. */
  ducts: Map<string, Duct>
  /** Why it cannot be laid. Then the pipe goes straight up, as with no hole in the wall. */
  problem: string
  /** Shelves in its way. */
  warnings: string[]
  /** The other cabinets it goes through, by project id. */
  through: string[]
}

export function wallPipe(room: RoomPlan): RoomOpening | undefined {
  return openingsIn(room).find((opening) => opening.kind === 'vent' && opening.id !== DRAFT_OPENING_ID)
}

/** The cabinet whose hood goes to the pipe: with two hoods, the first one. */
export function ductHood(standing: StandingCabinet[]): StandingCabinet | undefined {
  return standing.find((row) => row.typeId === KITCHEN_WALL_TYPE_ID && parseKitchenWallParams(row.params).hasHood)
}

/** The way of the pipe from the hood to the hole in the wall. Null: no hood, or no hole in a wall. */
export function layDuct(room: RoomPlan, standing: StandingCabinet[], nameOf: (cabinetId: string) => string): DuctPlan | null {
  const hood = ductHood(standing)
  const pipe = wallPipe(room)
  if (!hood || !pipe) return null
  const p = parseKitchenWallParams(hood.params)
  const T = p.thickness
  const r = p.hoodDiameter / 2
  const walls = WALLS_OF[hood.turn]
  const flat = hood.turn % 2 === 0
  const leftIsLow = hood.turn === 0 || hood.turn === 3
  // Along the row, growing to the right as seen from the front; and out from the wall behind.
  const start = (row: StandingCabinet) => (leftIsLow ? row[flat ? 'x' : 'y'] : -(row[flat ? 'x' : 'y'] + row[flat ? 'w' : 'd']))
  const long = (row: StandingCabinet) => row[flat ? 'w' : 'd']
  const total = flat ? room.depth : room.width
  const span = (row: StandingCabinet) => row[flat ? 'd' : 'w']
  const cross = (row: StandingCabinet) => row[flat ? 'y' : 'x']
  const behind = (row: StandingCabinet) => (hood.turn < 2 ? total - cross(row) - span(row) : cross(row))
  const middle = pipe.along + pipe.span / 2
  const z = Math.round(pipe.sill + pipe.height / 2)
  const from = start(hood)
  const sc = from + long(hood) / 2
  const offset = behind(hood)
  const depth = wallCarcassDepth(hood.params)
  const bc = offset + depth / 2
  const plan = (problem: string): DuctPlan => ({ ducts: new Map(), problem, warnings: [], through: [] })

  let st: number
  let bt = bc
  if (pipe.wall === walls.behind) st = leftIsLow ? middle : -middle
  else if (pipe.wall === walls.left || pipe.wall === walls.right) {
    const roomLong = flat ? room.width : room.depth
    const left = pipe.wall === walls.left
    st = leftIsLow ? (left ? 0 : roomLong) : left ? -roomLong : 0
    bt = hood.turn < 2 ? total - middle : middle
    if (bt < offset + r + CLEAR_MM || bt > offset + depth - r - CLEAR_MM) {
      return plan(`Тръбата на съседната стена трябва да е зад вратите: средата ѝ между ${Math.ceil(offset + r + CLEAR_MM)} и ${Math.floor(offset + depth - r - CLEAR_MM)} мм от стената зад шкафа.`)
    }
  } else return plan('Тръбата е на срещуположната стена. Премести я на стената зад шкафовете или на съседна.')

  const bottom = hood.lift
  const top = hood.lift + hood.h
  const body = p.hoodShape === 'rect' ? BUILT_IN_HOOD_MM : 0
  const inLow = Math.ceil(bottom + T + body + r + CLEAR_MM)
  const inHigh = Math.floor(top - T - r - CLEAR_MM)
  const over = Math.ceil(top + r + CLEAR_MM)
  const inside = z >= inLow && z <= inHigh
  if (!inside && z < over) {
    return plan(
      `Тръбата се пада върху ${z > inHigh ? 'плота' : 'дъното'} на шкафа с абсорбатора. Средата ѝ трябва да е между ${inLow} и ${inHigh} мм от пода${over + r <= room.height ? `, или над ${over} мм` : ''}.`,
    )
  }

  // What stands where the pipe goes along the row.
  const [lo, hi] = [Math.min(sc, st), Math.max(sc, st)]
  const crossed: StandingCabinet[] = []
  const warnings: string[] = []
  for (const row of standing) {
    if (row === hood || followsCabinets(row.typeId) || isFillerType(row.typeId)) continue
    const [a, c] = [start(row), start(row) + long(row)]
    if (c <= lo - (st < sc ? r : 0) + 1 || a >= hi + (st > sc ? r : 0) - 1) continue
    if (behind(row) >= bc + r || behind(row) + span(row) <= Math.min(bc, bt) - r) continue
    if (row.lift >= z + r || row.lift + row.h <= z - r) continue
    const name = nameOf(row.cabinetId)
    if (row.typeId !== KITCHEN_WALL_TYPE_ID || row.turn !== hood.turn) return plan(`На пътя на въздуховода е ${name}. През него не може да се мине: премести тръбата или шкафа.`)
    const own = parseKitchenWallParams(row.params)
    const [min, max] = [Math.ceil(row.lift + own.thickness + r + CLEAR_MM), Math.floor(row.lift + row.h - own.thickness - r - CLEAR_MM)]
    if (z < min || z > max) return plan(`Въздуховодът се удря в ${z < min ? 'дъното' : 'плота'} на ${name}. Средата на тръбата трябва да е между ${min} и ${max} мм от пода.`)
    if (st > a - r && st < c + r && pipe.wall === walls.behind && (st < a + own.thickness + r || st > c - own.thickness - r)) {
      return plan(`Тръбата се пада зад страницата на ${name}. Премести я поне с ${Math.ceil(Math.min(Math.abs(st - a - own.thickness - r), Math.abs(st - c + own.thickness + r)))} мм наляво или надясно.`)
    }
    crossed.push(row)
  }
  if (inside && pipe.wall === walls.behind) {
    const [a, c] = [from + T + r, from + long(hood) - T - r]
    const near = st > from - r && st < from + long(hood) + r
    if (near && (st < a || st > c)) return plan(`Тръбата се пада зад страницата на шкафа с абсорбатора. Премести я поне с ${Math.ceil(Math.min(Math.abs(st - a), Math.abs(st - c)))} мм наляво или надясно.`)
  }
  for (const row of inside ? [hood, ...crossed] : crossed) {
    const own = parseKitchenWallParams(row.params)
    const at = z - row.lift
    const [a, c] = [Math.max(lo, start(row)) - start(row) - r, Math.min(hi, start(row) + long(row)) - start(row) + r]
    for (const shelf of shelfBoards(wallInterior(own), own.thickness)) {
      if (shelf.x1 <= a || shelf.x0 >= c || shelf.y1 <= at - r || shelf.y0 >= at + r) continue
      const low = Math.round(at - r - (shelf.y1 - shelf.y0))
      const high = Math.round(at + r)
      warnings.push(`${nameOf(row.cabinetId)}: рафтът на ${Math.round(shelf.y0)} мм от долния край пречи на въздуховода. Премести го под ${low} или над ${high} мм.`)
    }
  }

  for (const row of [hood, ...crossed]) {
    const times = standing.filter((other) => other.cabinetId === row.cabinetId).length
    if (times > 1) warnings.push(`${nameOf(row.cabinetId)} стои на ${times} места в стаята: дупките излизат във всичките.`)
  }

  type Point = { s: number; z: number; b: number }
  const way: Point[] = [{ s: sc, z: bottom + T + body, b: bc }]
  const put = (point: Point) => {
    const last = way[way.length - 1]!
    if (Math.abs(last.s - point.s) + Math.abs(last.z - point.z) + Math.abs(last.b - point.b) > 0.5) way.push(point)
  }
  put({ s: sc, z, b: bc })
  put({ s: sc, z, b: bt })
  put({ s: st, z, b: bt })
  if (pipe.wall === walls.behind) put({ s: st, z, b: 0 })
  // Each cabinet keeps the part that is in it; what is out in the open goes with the hood's.
  const ownerAt = (s: number) => crossed.find((row) => s > start(row) && s < start(row) + long(row)) ?? hood
  const paths = new Map<StandingCabinet, Point[][]>()
  let last: StandingCabinet | null = null
  const add = (owner: StandingCabinet, a: Point, c: Point) => {
    const list = paths.get(owner) ?? []
    if (owner === last && list.length > 0) list[list.length - 1]!.push(c)
    else list.push([a, c])
    paths.set(owner, list)
    last = owner
  }
  for (let i = 1; i < way.length; i++) {
    const a = way[i - 1]!
    const c = way[i]!
    const cuts = crossed.flatMap((row) => [start(row), start(row) + long(row)]).filter((s) => (s - a.s) * (s - c.s) < -0.01)
    const stops = [...new Set(cuts)].sort((one, two) => (c.s > a.s ? one - two : two - one)).map((s) => ({ ...a, s }))
    const chain = [a, ...stops, c]
    for (let j = 1; j < chain.length; j++) add(ownerAt((chain[j - 1]!.s + chain[j]!.s) / 2), chain[j - 1]!, chain[j]!)
  }
  const ducts = new Map<string, Duct>()
  for (const [row, list] of paths) {
    const local = (point: Point): DuctPoint => ({ x: Math.round(point.s - start(row)), y: Math.round(point.z - row.lift), b: Math.round(point.b - behind(row)) })
    ducts.set(row.cabinetId, { dia: p.hoodDiameter, paths: list.map((points) => ({ points: points.map(local) })) })
  }
  return { ducts, problem: '', warnings, through: crossed.map((row) => row.cabinetId) }
}

/** The wall cabinets whose part of the pipe has to change. Null: all of them are right. */
export function planDuct(plan: DuctPlan | null, cabinets: { id: string; typeId: string; params: Record<string, unknown> }[]): { cabinetId: string; params: Record<string, unknown> }[] | null {
  const changes = cabinets.flatMap((cabinet) => {
    if (cabinet.typeId !== KITCHEN_WALL_TYPE_ID) return []
    const next = plan?.ducts.get(cabinet.id) ?? null
    if (JSON.stringify(parseDuct(cabinet.params.duct)) === JSON.stringify(next)) return []
    const { duct: _was, ...rest } = cabinet.params
    void _was
    return [{ cabinetId: cabinet.id, params: next ? { ...rest, duct: next } : rest }]
  })
  return changes.length > 0 ? changes : null
}

/** Where a new pipe goes: behind the hood's cabinet, near its top, clear of the shelves. */
export function firstPipe(standing: StandingCabinet[]): { wall: RoomWall; along: number; up: number } | null {
  const hood = ductHood(standing)
  if (!hood) return null
  const p = parseKitchenWallParams(hood.params)
  const r = p.hoodDiameter / 2
  const flat = hood.turn % 2 === 0
  const high = hood.h - p.thickness - r - CLEAR_MM - 10
  const low = p.thickness + (p.hoodShape === 'rect' ? BUILT_IN_HOOD_MM : 0) + r + CLEAR_MM
  const shelves = shelfBoards(wallInterior(p), p.thickness)
  let at = high
  while (at > low && shelves.some((shelf) => shelf.y1 > at - r && shelf.y0 < at + r)) at -= 10
  if (at <= low) at = high
  return { wall: WALLS_OF[hood.turn].behind, along: flat ? hood.x + hood.w / 2 : hood.y + hood.d / 2, up: Math.round((hood.lift + at) / 10) * 10 }
}

/** On this wall, level with the middle of the hood: the pipe's middle along it. */
export function pipeStart(hood: StandingCabinet, wall: RoomWall): number {
  if (wall === WALLS_OF[hood.turn].behind) return hood.turn % 2 === 0 ? hood.x + hood.w / 2 : hood.y + hood.d / 2
  const half = wallCarcassDepth(hood.params) / 2
  const back = hood.turn === 0 ? hood.y + hood.d : hood.turn === 1 ? hood.x + hood.w : hood.turn === 2 ? hood.y : hood.x
  return Math.round(hood.turn < 2 ? back - half : back + half)
}

/** From the left end of the wall, seen from inside the room, to the pipe's middle. And back. */
export function pipeFromLeft(room: RoomPlan, pipe: Pick<RoomOpening, 'wall' | 'along' | 'span'>, set?: number): number {
  const long = pipe.wall === 'front' || pipe.wall === 'back' ? room.width : room.depth
  const value = set ?? pipe.along + pipe.span / 2
  return alongGrowsRight(pipe.wall) ? value : long - value
}
