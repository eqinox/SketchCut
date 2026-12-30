import { boxesOverlap, pieceSpan, pullToWallsAndBumps, type RoomPiece, type RoomPlan } from '@/lib/room'

/** A cabinet standing in the room: its box on the floor, how high it starts and how tall it is. */
export type Standing = { id: string; x: number; y: number; w: number; d: number; lift: number; h: number; turn: RoomPiece['turn']; on?: string }

type Spot = { x: number; y: number }
type Box = { w: number; d: number; lift: number; h: number }
type Turn = RoomPiece['turn']

/** The pieces that make one column with this one, the lowest first. Mostly just the piece itself. */
export function columnOf<T extends { id: string; on?: string }>(id: string, list: readonly T[]): T[] {
  let root = list.find((piece) => piece.id === id)
  if (!root) return []
  const seen = new Set([root.id])
  for (let under = root.on; under; under = root.on) {
    const next = list.find((piece) => piece.id === under)
    if (!next || seen.has(next.id)) break
    seen.add(next.id)
    root = next
  }
  const column = [root]
  for (;;) {
    const top = column[column.length - 1]!
    const next = list.find((piece) => piece.on === top.id && !column.includes(piece))
    if (!next) return column
    column.push(next)
  }
}

/** One box around a whole column. Its id and turn are those of the lowest piece. */
export function columnBox(column: Standing[]): Standing {
  const root = column[0]!
  const x = Math.min(...column.map((piece) => piece.x))
  const y = Math.min(...column.map((piece) => piece.y))
  return {
    id: root.id,
    turn: root.turn,
    lift: root.lift,
    x,
    y,
    w: Math.max(...column.map((piece) => piece.x + piece.w)) - x,
    d: Math.max(...column.map((piece) => piece.y + piece.d)) - y,
    h: column.reduce((sum, piece) => sum + piece.h, 0),
  }
}

/** Where each piece of a column stands in its box: one on another, the backs in line. */
export function seatColumn(box: Standing, column: Standing[]): { id: string; x: number; y: number; lift: number; turn: Turn }[] {
  let lift = box.lift
  return column.map((piece) => {
    const at = {
      id: piece.id,
      turn: box.turn,
      lift,
      x: box.turn === 1 ? box.x + box.w - piece.w : box.x,
      y: box.turn === 0 ? box.y + box.d - piece.d : box.y,
    }
    lift += piece.h
    return at
  })
}

/** Within this distance a cabinet is pulled right beside its neighbour, or in line with it. */
const NEIGHBOUR_PULL_MM = 80

/** Nothing else stands where the box would. A wall cabinet over a base one is fine. */
export function isFree(at: Spot, box: Box, others: Standing[]): boolean {
  return !others.some(
    (other) =>
      boxesOverlap({ ...at, w: box.w, d: box.d }, other) && at.x < other.x + other.w - 0.5 && other.x < at.x + box.w - 0.5 &&
      at.y < other.y + other.d - 0.5 && other.y < at.y + box.d - 0.5 &&
      box.lift < other.lift + other.h - 0.5 && other.lift < box.lift + box.h - 0.5,
  )
}

const inRoom = (room: RoomPlan, at: Spot, box: Box) =>
  at.x >= -0.5 && at.y >= -0.5 && at.x + box.w <= room.width + 0.5 && at.y + box.d <= room.depth + 0.5

/**
 * Where a moved cabinet really goes: right beside a cabinet it is close to (or in line with it).
 * Over another one it slides off to its nearest side, at most `reach` away. Null: no room there.
 */
export function settleSpot(room: RoomPlan, want: Spot, box: Box, others: Standing[], reach = 350): Spot | null {
  const lines = (axis: 'x' | 'y') => {
    const size = axis === 'x' ? 'w' : 'd'
    const cross = axis === 'x' ? 'y' : 'x'
    const crossSize = axis === 'x' ? 'd' : 'w'
    const own = box[size]
    return (range: number) =>
      others
        .filter((o) => want[cross] < o[cross] + o[crossSize] + range && o[cross] < want[cross] + box[crossSize] + range)
        .flatMap((o) => [o[axis] - own, o[axis] + o[size], o[axis], o[axis] + o[size] - own])
  }
  const nearest = (value: number, list: number[]) =>
    list.reduce<{ at: number; gap: number }>(
      (best, at) => (Math.abs(at - value) < best.gap ? { at, gap: Math.abs(at - value) } : best),
      { at: value, gap: NEIGHBOUR_PULL_MM + 0.01 },
    ).at
  const outside = !inRoom(room, want, box)
  if (outside && isFree(want, box, others)) return want
  const xs = lines('x')
  const ys = lines('y')
  // Against a wall already: that side stays there, the cabinet only slides along it.
  const onWallX = Math.abs(want.x) < 1 || Math.abs(want.x + box.w - room.width) < 1
  const onWallY = Math.abs(want.y) < 1 || Math.abs(want.y + box.d - room.depth) < 1
  const pulled = {
    x: onWallX ? want.x : nearest(want.x, xs(200)),
    y: onWallY ? want.y : nearest(want.y, ys(200)),
  }
  if (inRoom(room, pulled, box) && isFree(pulled, box, others)) return pulled
  const all = {
    x: [want.x, pulled.x, 0, room.width - box.w, ...xs(Infinity)],
    y: [want.y, pulled.y, 0, room.depth - box.d, ...ys(Infinity)],
  }
  let best: Spot | null = null
  let far = reach
  for (const x of all.x) {
    for (const y of all.y) {
      const away = Math.hypot(x - want.x, y - want.y)
      if (away > far || (best && away >= far)) continue
      if (!inRoom(room, { x, y }, box) || !isFree({ x, y }, box, others)) continue
      const clear = pullToWallsAndBumps(room, { x, y }, box, box.lift, box.h, 0)
      if (Math.abs(clear.x - x) > 1 || Math.abs(clear.y - y) > 1) continue
      best = { x, y }
      far = away
    }
  }
  return best
}

/**
 * How far a cabinet gets from `from` toward `want`: it stops against the first cabinet in its way
 * and slides along it, however fast it is pulled. One it already stands in does not hold it.
 */
export function slideSpot(from: Spot, want: Spot, box: Box, others: Standing[]): Spot {
  const inWay = others.filter(
    (o) => box.lift < o.lift + o.h - 0.5 && o.lift < box.lift + box.h - 0.5 && isFree(from, box, [o]),
  )
  const at = { x: from.x, y: from.y }
  let dx = want.x - from.x
  let dy = want.y - from.y
  for (let round = 0; round < 4 && (Math.abs(dx) > 0.01 || Math.abs(dy) > 0.01); round++) {
    // When the two boxes start and stop sharing the axis, as a part of this step.
    const span = (pos: number, size: number, step: number, o0: number, oSize: number): [number, number] => {
      const enter = o0 - size + 0.5
      const leave = o0 + oSize - 0.5
      if (Math.abs(step) < 0.01) return pos > enter && pos < leave ? [-Infinity, Infinity] : [Infinity, -Infinity]
      const a = (enter - pos) / step
      const b = (leave - pos) / step
      return a < b ? [a, b] : [b, a]
    }
    let first = 1
    let hit: { other: Standing; axis: 'x' | 'y' } | null = null
    for (const other of inWay) {
      const [x0, x1] = span(at.x, box.w, dx, other.x, other.w)
      const [y0, y1] = span(at.y, box.d, dy, other.y, other.d)
      const enter = Math.max(x0, y0)
      if (enter >= Math.min(x1, y1) || enter < 0 || enter >= first) continue
      first = enter
      hit = { other, axis: x0 >= y0 ? 'x' : 'y' }
    }
    if (!hit) return { x: Math.round((at.x + dx) * 100) / 100, y: Math.round((at.y + dy) * 100) / 100 }
    at.x += dx * first
    at.y += dy * first
    if (hit.axis === 'x') {
      at.x = dx > 0 ? hit.other.x - box.w : hit.other.x + hit.other.w
      dy *= 1 - first
      dx = 0
    } else {
      at.y = dy > 0 ? hit.other.y - box.d : hit.other.y + hit.other.d
      dx *= 1 - first
      dy = 0
    }
  }
  return at
}

/** One step of a drag: never through another cabinet, and pulled right beside one that is close. */
export function dragSpot(room: RoomPlan, from: Spot, want: Spot, box: Box, others: Standing[]): Spot {
  const stop = slideSpot(from, want, box, others)
  const slid = Math.abs(stop.x - want.x) > 0.5 || Math.abs(stop.y - want.y) > 0.5
  const clear = (at: Spot) => {
    const out = pullToWallsAndBumps(room, at, box, box.lift, box.h, 0, false)
    return Math.abs(out.x - at.x) <= 1 && Math.abs(out.y - at.y) <= 1
  }
  if (slid && !clear(stop)) return { x: from.x, y: from.y }
  const beside = settleSpot(room, stop, box, others, 0)
  return beside && clear(beside) ? beside : stop
}

/** Where two cabinets touch: a thin box in the room (x, y on the floor, z up). */
export type Seam = { id: string; axis: 'x' | 'y' | 'z'; x: number; y: number; z: number; w: number; d: number; h: number }

/** The cabinets this one stands right against, face to face. */
export function seamsOf(piece: Omit<Standing, 'turn'>, others: Standing[]): Seam[] {
  return others.flatMap((o): Seam[] => {
    if (o.id === piece.id) return []
    const x0 = Math.max(piece.x, o.x)
    const y0 = Math.max(piece.y, o.y)
    const z0 = Math.max(piece.lift, o.lift)
    const w = Math.min(piece.x + piece.w, o.x + o.w) - x0
    const d = Math.min(piece.y + piece.d, o.y + o.d) - y0
    const h = Math.min(piece.lift + piece.h, o.lift + o.h) - z0
    const touch = (mm: number) => Math.abs(mm) < 1
    const share = (mm: number) => mm > 10
    const axis = touch(w) && share(d) && share(h) ? 'x' : touch(d) && share(w) && share(h) ? 'y' : touch(h) && share(w) && share(d) ? 'z' : null
    return axis ? [{ id: o.id, axis, x: x0, y: y0, z: z0, w: Math.max(0, w), d: Math.max(0, d), h: Math.max(0, h) }] : []
  })
}

/** The back to the nearest wall, so the doors face into the room. */
export function turnToWall(room: Pick<RoomPlan, 'width' | 'depth'>, middle: Spot): Turn {
  const gaps: [number, Turn][] = [
    [room.depth - middle.y, 0],
    [room.width - middle.x, 1],
    [middle.y, 2],
    [middle.x, 3],
  ]
  return gaps.sort((a, b) => a[0] - b[0])[0]![1]
}

/** The box a cabinet let go at `point` takes: the back on the wall when it is near one. */
export function dropBox(room: RoomPlan, point: Spot, size: { w: number; d: number; h: number }, lift: number) {
  const turn = turnToWall(room, point)
  const span = pieceSpan(turn, size.w, size.d)
  const snap10 = (value: number) => Math.round(value / 10) * 10
  let x = Math.max(0, Math.min(Math.max(0, room.width - span.w), snap10(point.x - span.w / 2)))
  let y = Math.max(0, Math.min(Math.max(0, room.depth - span.d), snap10(point.y - span.d / 2)))
  const near = 500
  if (turn === 0 && room.depth - span.d - y < near) y = room.depth - span.d
  if (turn === 1 && room.width - span.w - x < near) x = room.width - span.w
  if (turn === 2 && y < near) y = 0
  if (turn === 3 && x < near) x = 0
  const box: Box = { ...span, lift, h: size.h }
  const at = pullToWallsAndBumps(room, { x, y }, box, lift, size.h, NEIGHBOUR_PULL_MM)
  return { turn, box, at }
}

/**
 * A cabinet in a new size, its back where it was. It grows to the side that has room; with none,
 * the cabinets in the same row move along. Returns the new spots, or null when it does not fit.
 */
export function placeResized(
  room: RoomPlan,
  piece: Standing,
  size: { w: number; d: number; h: number },
  others: Standing[],
): Map<string, Spot> | null {
  const span = pieceSpan(piece.turn, size.w, size.d)
  const box: Box = { ...span, lift: piece.lift, h: size.h }
  if (piece.lift + size.h > room.height + 0.5) return null
  const along: 'x' | 'y' = piece.turn % 2 === 0 ? 'x' : 'y'
  const len = along === 'x' ? 'w' : 'd'
  const [cross, deep] = along === 'x' ? (['y', 'd'] as const) : (['x', 'w'] as const)
  const start: Spot = {
    x: piece.turn === 1 ? piece.x + piece.w - span.w : piece.x,
    y: piece.turn === 0 ? piece.y + piece.d - span.d : piece.y,
  }
  const grow = span[len] - piece[len]
  const at = (shift: number): Spot => ({ ...start, [along]: start[along] + shift })
  const fits = (spot: Spot, rest: Standing[]) => {
    if (!inRoom(room, spot, box) || !isFree(spot, box, rest)) return false
    const clear = pullToWallsAndBumps(room, spot, box, box.lift, box.h, 0)
    return Math.abs(clear.x - spot.x) < 1 && Math.abs(clear.y - spot.y) < 1
  }
  const touches = (other: Standing, side: 1 | -1) =>
    Math.abs(side > 0 ? other[along] - piece[along] - piece[len] : other[along] + other[len] - piece[along]) < 2
  const row = others.filter((other) => other.turn === piece.turn)
  // Shrinking or growing, the side against a neighbour or a wall stays put.
  const total = along === 'x' ? room.width : room.depth
  const rightHeld = Math.abs(piece[along] + piece[len] - total) < 2 || row.some((other) => touches(other, 1))
  const leftHeld = piece[along] < 2 || row.some((other) => touches(other, -1))
  const shifts = rightHeld && !leftHeld ? [-grow, 0, -grow / 2] : [0, -grow, -grow / 2]
  for (const shift of shifts) {
    const spot = at(Math.round(shift))
    if (fits(spot, others)) return new Map([[piece.id, spot]])
  }
  if (grow <= 0) return null
  // Push the row along: first the cabinets after it, then those before it.
  for (const side of [1, -1] as const) {
    const moved = new Set<string>()
    // A tall one pushes both rows beside it, the base one and the wall one, and what those would run into.
    const pushing: Standing[] = [{ ...piece, h: size.h }]
    const chain = [...row].sort((a, b) => side * (a[along] - b[along]))
    for (const other of chain) {
      const near = side > 0 ? other[along] : other[along] + other[len]
      const pushed = pushing.some((from) => {
        const gap = side * (near - (side > 0 ? from[along] + from[len] : from[along]))
        return (
          gap >= -2 && gap <= Math.max(2, grow) &&
          from[cross] < other[cross] + other[deep] - 0.5 && other[cross] < from[cross] + from[deep] - 0.5 &&
          from.lift < other.lift + other.h - 0.5 && other.lift < from.lift + from.h - 0.5
        )
      })
      if (!pushed) continue
      moved.add(other.id)
      pushing.push(other)
    }
    if (moved.size === 0) continue
    const after = others.map((other) => (moved.has(other.id) ? { ...other, [along]: other[along] + side * grow } : other))
    const spot = at(side > 0 ? 0 : -grow)
    if (!fits(spot, after)) continue
    const clear = after
      .filter((other) => moved.has(other.id))
      .every((other) => {
        if (!inRoom(room, other, other) || !isFree(other, other, after.filter((o) => o.id !== other.id))) return false
        const free = pullToWallsAndBumps(room, other, other, other.lift, other.h, 0)
        return Math.abs(free.x - other.x) < 1 && Math.abs(free.y - other.y) < 1
      })
    if (!clear) continue
    return new Map([[piece.id, spot], ...after.filter((other) => moved.has(other.id)).map((other) => [other.id, { x: other.x, y: other.y }] as const)])
  }
  return null
}

/** A side of a cabinet, named by the room: `left` is toward the left wall. */
export type Side = 'left' | 'right' | 'front' | 'back' | 'top' | 'bottom'

/** Which of the cabinet's own sizes changes when this side is pulled. */
export function sideSize(side: Side, turn: Turn): 'w' | 'd' | 'h' {
  if (side === 'top' || side === 'bottom') return 'h'
  return (side === 'left' || side === 'right') === (turn % 2 === 0) ? 'w' : 'd'
}

/** A pulled side stops this close to a wall or a neighbour, right against it. */
const STRETCH_PULL_MM = 40

/**
 * One side pulled out by `by` mm (pushed in when negative), the opposite side staying where it is.
 * It stops at the wall, at the next cabinet and at a bump; otherwise the size goes in steps of 10 mm.
 */
export function stretchSide(room: RoomPlan, piece: Standing, side: Side, by: number, others: Standing[]): { by: number; box: Standing } {
  const low = side === 'left' || side === 'front' || side === 'bottom'
  const axes = {
    x: { from: piece.x, size: piece.w, total: room.width },
    y: { from: piece.y, size: piece.d, total: room.depth },
    z: { from: piece.lift, size: piece.h, total: room.height },
  }
  const axis = side === 'left' || side === 'right' ? 'x' : side === 'front' || side === 'back' ? 'y' : 'z'
  const spanOf = (p: Standing, a: 'x' | 'y' | 'z') => (a === 'x' ? [p.x, p.x + p.w] : a === 'y' ? [p.y, p.y + p.d] : [p.lift, p.lift + p.h]) as [number, number]
  const own = axes[axis]
  const edge = low ? own.from : own.from + own.size
  let most = low ? own.from : own.total - edge
  for (const other of others) {
    const beside = (['x', 'y', 'z'] as const).every((a) => {
      if (a === axis) return true
      const [a0, a1] = spanOf(piece, a)
      const [b0, b1] = spanOf(other, a)
      return a0 < b1 - 0.5 && b0 < a1 - 0.5
    })
    if (!beside) continue
    const [from, to] = spanOf(other, axis)
    const gap = low ? edge - to : from - edge
    if (gap > -1) most = Math.min(most, gap)
  }
  most = Math.max(0, most)
  const boxAt = (grow: number): Standing => ({
    ...piece,
    ...(axis === 'x' ? { w: piece.w + grow, x: low ? piece.x - grow : piece.x } : {}),
    ...(axis === 'y' ? { d: piece.d + grow, y: low ? piece.y - grow : piece.y } : {}),
    ...(axis === 'z' ? { h: piece.h + grow, lift: low ? piece.lift - grow : piece.lift } : {}),
  })
  const clear = (grow: number) => {
    const box = boxAt(grow)
    const at = pullToWallsAndBumps(room, box, box, box.lift, box.h, 0)
    return Math.abs(at.x - box.x) < 1 && Math.abs(at.y - box.y) < 1
  }
  if (by > 0 && clear(0) && !clear(most)) {
    let free = 0
    let taken = most
    while (taken - free > 1) {
      const mid = (free + taken) / 2
      if (clear(mid)) free = mid
      else taken = mid
    }
    most = Math.floor(free)
  }
  let grow = Math.round((own.size + by) / 10) * 10 - own.size
  if (by > 0 && by > most - STRETCH_PULL_MM) grow = most
  grow = Math.min(most, Math.max(grow, 50 - own.size))
  return { by: grow, box: boxAt(grow) }
}

// ── The worktop over the base cabinets ─────────────────────────────────────────

/** A gap this wide between two base cabinets is for an appliance: the worktop goes over it. */
const APPLIANCE_GAP_MM = 650
/** A base cabinet this much lower than the others is for something that stands on it, a cooker. */
export const LOW_CABINET_MM = 150

export type WorktopRun = {
  /** The room pieces it lies on. */
  over: string[]
  turn: Turn
  x: number
  y: number
  /** On the floor plan. */
  w: number
  d: number
  lift: number
  /** Along the cabinets, and front to back. */
  length: number
  depth: number
}

/**
 * The worktops for these base cabinets: one over each row that stands side by side, facing the
 * same way, with the same back line and height. In a corner the longer one goes to the wall and
 * the other stops at its edge.
 */
export function worktopRuns(room: RoomPlan, bases: Standing[], others: Standing[], depthFor: (over: string[]) => number): WorktopRun[] {
  const backOf = (p: Standing) => (p.turn === 0 ? p.y + p.d : p.turn === 1 ? p.x + p.w : p.turn === 2 ? p.y : p.x)
  const rows: Standing[][] = []
  for (const turn of [0, 1, 2, 3] as Turn[]) {
    const along = turn % 2 === 0 ? 'x' : 'y'
    const len = turn % 2 === 0 ? 'w' : 'd'
    const facing = bases.filter((p) => p.turn === turn).sort((a, b) => a[along] - b[along])
    const open: Standing[][] = []
    for (const piece of facing) {
      const top = piece.lift + piece.h
      const row = open.find((list) => {
        const last = list[list.length - 1]!
        const from = last[along] + last[len]
        const gap = piece[along] - from
        if (gap < -2 || gap > APPLIANCE_GAP_MM) return false
        if (Math.abs(backOf(last) - backOf(piece)) > 30 || Math.abs(last.lift + last.h - top) > 1) return false
        // Something taller in the gap (a tall cabinet) ends the worktop there. A low cabinet too: what stands on it needs the place.
        const between = { x: last.x, y: last.y, w: last.w, d: last.d, [along]: from, [len]: gap }
        const ends = (base: Standing) => base.lift + base.h > top + 1 || base.lift + base.h <= top - LOW_CABINET_MM
        if (gap >= 2 && bases.some((base) => ends(base) && !isFree(between, { ...between, lift: 0, h: top }, [base]))) return false
        return gap < 2 || isFree(between, { ...between, lift: top, h: 38 }, others)
      })
      if (row) row.push(piece)
      else open.push([piece])
    }
    rows.push(...open)
  }
  const runs = rows.map((row): WorktopRun & { from: number; to: number } => {
    const first = row[0]!
    const turn = first.turn
    const along = turn % 2 === 0 ? 'x' : 'y'
    const len = turn % 2 === 0 ? 'w' : 'd'
    const last = row[row.length - 1]!
    const deepest = Math.max(...row.map((p) => (turn % 2 === 0 ? p.d : p.w)))
    const over = row.map((p) => p.id)
    return {
      over,
      turn,
      from: first[along],
      to: last[along] + last[len],
      x: 0,
      y: 0,
      w: 0,
      d: 0,
      length: 0,
      depth: Math.max(depthFor(over), Math.round(deepest)),
      lift: Math.round(first.lift + first.h),
    }
  })
  const seat = (run: (typeof runs)[number]) => {
    const backs = bases.filter((p) => run.over.includes(p.id)).map(backOf)
    const back = run.turn < 2 ? Math.max(...backs) : Math.min(...backs)
    run.length = Math.round(run.to - run.from)
    const span = pieceSpan(run.turn, run.length, run.depth)
    run.w = span.w
    run.d = span.d
    run.x = Math.round(run.turn % 2 === 0 ? run.from : run.turn === 1 ? back - run.depth : back)
    run.y = Math.round(run.turn % 2 === 1 ? run.from : run.turn === 0 ? back - run.depth : back)
  }
  runs.sort((a, b) => b.to - b.from - (a.to - a.from))
  const done: typeof runs = []
  for (const run of runs) {
    const total = run.turn % 2 === 0 ? room.width : room.depth
    // Into a corner where the other row stands (or would): up to the wall.
    const corner = (at: 'from' | 'to') => {
      const gap = at === 'from' ? run.from : total - run.to
      if (gap < 1 || gap > 750) return false
      return runs.some((other) => {
        if (other === run || other.turn % 2 === run.turn % 2 || Math.abs(other.lift - run.lift) > 1) return false
        const atThisEnd = at === 'from' ? other.turn === (run.turn % 2 === 0 ? 3 : 2) : other.turn === (run.turn % 2 === 0 ? 1 : 0)
        const cross = run.turn % 2 === 0 ? room.depth : room.width
        const farBack = run.turn < 2
        const close = farBack ? cross - other.to : other.from
        return atThisEnd && close <= run.depth + 60
      })
    }
    if (corner('from')) run.from = 0
    if (corner('to')) run.to = total
    seat(run)
    for (const other of done) {
      if (Math.abs(other.lift - run.lift) > 38 || !boxesOverlap(run, other)) continue
      const [low, high] = run.turn % 2 === 0 ? [other.x, other.x + other.w] : [other.y, other.y + other.d]
      if (high < run.to && high - run.from <= run.to - low) run.from = high
      else run.to = low
      seat(run)
    }
    if (run.length >= 50) done.push(run)
  }
  return done.map(({ over, turn, x, y, w, d, lift, length, depth }) => ({ over, turn, x, y, w, d, lift, length, depth }))
}
