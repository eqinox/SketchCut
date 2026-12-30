/** As in `createDrawCam`. */
const DEPTH_SCALE = 0.5

/** One board as the drawing painted it, in the order it was painted. */
export type PaintedBoard = {
  x: number
  y: number
  z: number
  w: number
  h: number
  d: number
  pick?: string
  /** Stands this much further forward than it is drawn: fronts are drawn on the edge of the sides they cover. */
  ahead?: number
  faces: { front?: boolean; top?: boolean; right?: boolean; left?: boolean; back?: boolean }
}

const EDGE = 0.01

/** How far back the line of sight through this point of the paper meets a face of the board. */
function faceDepth(b: PaintedBoard, face: 'front' | 'top' | 'right', sx: number, sy: number, KZ: number, KY: number): number | null {
  if (face === 'front') {
    const x = sx - b.z * KZ
    const y = sy + b.z * KY
    return x > b.x + EDGE && x < b.x + b.w - EDGE && y > b.y + EDGE && y < b.y + b.h - EDGE ? b.z : null
  }
  if (face === 'top') {
    const z = (b.y - sy) / KY
    const x = sx - z * KZ
    return z > b.z + EDGE && z < b.z + b.d - EDGE && x > b.x + EDGE && x < b.x + b.w - EDGE ? z : null
  }
  const z = (sx - b.x - b.w) / KZ
  const y = sy + z * KY
  return z > b.z + EDGE && z < b.z + b.d - EDGE && y > b.y + EDGE && y < b.y + b.h - EDGE ? z : null
}

const SEEN = ['front', 'top', 'right'] as const

export type WrongSpot = { drawn: string; shouldBe: string; points: number; at: [number, number] }

/**
 * Compares the painted drawing with the real thing: at every point of the paper the nearest board
 * has to be the one that shows. Finds a board painted over what stands in front of it, and a face
 * nobody painted.
 */
export function wrongSpots(boards: PaintedBoard[], angleDeg: number, tolerance = 4): WrongSpot[] {
  const KZ = DEPTH_SCALE * Math.cos((angleDeg * Math.PI) / 180)
  const KY = DEPTH_SCALE * Math.sin((angleDeg * Math.PI) / 180)
  const found = new Map<string, WrongSpot>()
  if (boards.length === 0) return []
  // The hardboard is 3 mm thin: only its face is drawn.
  const seen = boards.map((b) => (b.pick?.startsWith('back') ? (['front'] as const) : SEEN))
  const x0 = Math.min(...boards.map((b) => b.x + b.z * KZ))
  const x1 = Math.max(...boards.map((b) => b.x + b.w + (b.z + b.d) * KZ))
  const y0 = Math.min(...boards.map((b) => b.y - (b.z + b.d) * KY))
  const y1 = Math.max(...boards.map((b) => b.y + b.h - b.z * KY))
  const box = boards.map((b) => ({
    x0: b.x + b.z * KZ,
    x1: b.x + b.w + (b.z + b.d) * KZ,
    y0: b.y - (b.z + b.d) * KY,
    y1: b.y + b.h - b.z * KY,
  }))
  // A few hundred points across, whatever the size of the cabinet.
  const step = Math.max(3, (x1 - x0) / 400, (y1 - y0) / 400)
  type Hit = { z: number; b: PaintedBoard }
  const look = (sx: number, sy: number): { near: Hit; shown: Hit | null } | null => {
    let drawn: Hit | null = null
    let real: Hit | null = null
    boards.forEach((b, i) => {
      const r = box[i]!
      if (sx < r.x0 || sx > r.x1 || sy < r.y0 || sy > r.y1) return
      for (const face of seen[i]!) {
        const at = faceDepth(b, face, sx, sy, KZ, KY)
        if (at == null) continue
        const z = at - (b.ahead ?? 0)
        if (b.faces[face]) drawn = { z, b }
        if (!real || z < (real as Hit).z) real = { z, b }
      }
    })
    if (!real) return null
    const near = real as Hit
    const shown = drawn as Hit | null
    return shown && shown.z - near.z <= tolerance ? null : { near, shown }
  }
  for (let sy = y0 + 0.37; sy < y1; sy += step) {
    for (let sx = x0 + 0.41; sx < x1; sx += step) {
      const wrong = look(sx, sy)
      // On the seam of two boards there is nothing to see: a real mistake is wrong beside it too.
      if (!wrong || !look(sx + 0.6, sy + 0.6) || !look(sx - 0.6, sy - 0.6)) continue
      const { near, shown } = wrong
      const key = `${shown?.b.pick ?? 'nothing'} <- ${near.b.pick ?? '?'}`
      const spot = found.get(key)
      if (spot) spot.points += 1
      else found.set(key, { drawn: shown?.b.pick ?? (shown ? '?' : 'nothing'), shouldBe: near.b.pick ?? '?', points: 1, at: [Math.round(sx), Math.round(sy)] })
    }
  }
  return [...found.values()].filter((spot) => spot.points > 2)
}
