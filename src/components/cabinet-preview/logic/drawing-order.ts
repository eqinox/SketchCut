import type { ReactNode } from 'react'

/** A board, or what stands in an opening, with its place in the cabinet: from it comes when it is drawn. */
export type PlacedPiece = { key: string; x: number; y: number; z: number; w: number; h: number; d: number; node: ReactNode }

/**
 * Which of two boards is drawn first: the one on the left, the lower one, the one further back.
 * 0 when neither covers the other on the drawing.
 */
function drawnFirst(a: PlacedPiece, b: PlacedPiece): number {
  const e = 0.5
  let turn = 0
  const say = (first: boolean, second: boolean) => {
    if (first === second) return true
    const now = first ? -1 : 1
    if (turn !== 0 && turn !== now) return false
    turn = now
    return true
  }
  // Two directions that say the opposite: on the drawing they stand side by side.
  if (!say(a.x + a.w <= b.x + e, b.x + b.w <= a.x + e)) return 0
  if (!say(a.y >= b.y + b.h - e, b.y >= a.y + a.h - e)) return 0
  if (!say(a.z >= b.z + b.d - e, b.z >= a.z + a.d - e)) return 0
  // One inside the depth of the other, as a rail at the back of an opening: the further one first.
  return turn !== 0 ? turn : Math.sign(b.z + b.d / 2 - (a.z + a.d / 2))
}

/** The boards in the order they are drawn, so what stands in front is drawn over what is behind it. */
export function inDrawingOrder(pieces: PlacedPiece[]): PlacedPiece[] {
  const left = [...pieces].sort((a, b) => a.x - b.x || b.y - a.y)
  const out: PlacedPiece[] = []
  while (left.length > 0) {
    const at = left.findIndex((piece) => left.every((other) => other === piece || drawnFirst(piece, other) <= 0))
    out.push(...left.splice(Math.max(0, at), 1))
  }
  return out
}

/** A door or a drawer front with its place. */
export type LaidFront = { x: number; y: number; w: number; h: number; node: ReactNode }

/** Seen from above and from the right: a front comes over the one on its left and the one under it. */
export function frontsInOrder(fronts: LaidFront[]): ReactNode[] {
  const before = (a: LaidFront, b: LaidFront) => {
    const below = a.y > b.y + b.h - 0.5
    const above = b.y > a.y + a.h - 0.5
    const left = b.x > a.x + a.w - 0.5
    const right = a.x > b.x + b.w - 0.5
    return (below || left) && !above && !right
  }
  const waiting = [...fronts]
  const out: ReactNode[] = []
  while (waiting.length > 0) {
    const free = waiting.findIndex((front) => !waiting.some((other) => other !== front && before(other, front)))
    out.push(waiting.splice(Math.max(0, free), 1)[0]!.node)
  }
  return out
}
