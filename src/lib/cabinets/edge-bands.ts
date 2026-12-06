import { createContext } from 'react'
import { edgeSideThickness, type EdgeThickness, type GeneratedPanel } from './types'

/** One end face of a board, in drawing space: x0 the left end, y0 the top, z0 the front. */
export type BandFace = 'x0' | 'x1' | 'y0' | 'y1' | 'z0' | 'z1'

export interface EdgeBand {
  face: BandFace
  kind: EdgeThickness
}

/** Colours the 3D picture gives the edge, so it stands out from any board. */
export const EDGE_BAND_COLORS: Record<EdgeThickness, string> = {
  mm2: '#ef4444',
  mm05: '#2563eb',
}

/**
 * The cabinet's pieces, when the 3D picture should show which edges are banded. Null hides them.
 * Each board of the picture finds its piece and marks the edged ends.
 */
export const EdgeBandsContext = createContext<readonly GeneratedPanel[] | null>(null)

/** How far a drawn board may be off its piece and still be that piece (a side drawn with the door space). */
const SIZE_SLACK_MM = 30

type Axis = 'x' | 'y' | 'z'

function findPanel(
  panels: readonly GeneratedPanel[],
  size: Record<Axis, number>,
  piece: string | undefined,
): GeneratedPanel | null {
  const boards = panels.filter((panel) => panel.material !== 'hardboard')
  if (piece) {
    const named = boards.find((panel) => panel.pieceKeys?.includes(piece))
    if (named) return named
  }
  const [, a, b] = [size.x, size.y, size.z].sort((p, q) => p - q)
  let best: GeneratedPanel | null = null
  let bestErr = Infinity
  for (const panel of boards) {
    const lo = Math.min(panel.width, panel.height)
    const hi = Math.max(panel.width, panel.height)
    const errA = Math.abs(a! - lo)
    const errB = Math.abs(b! - hi)
    if (errA > SIZE_SLACK_MM || errB > SIZE_SLACK_MM) continue
    if (errA + errB < bestErr) {
      bestErr = errA + errB
      best = panel
    }
  }
  return best
}

/**
 * Which end faces of a drawn board are edged, and with which band. The piece's width runs along the
 * board's axis closest to it, its height along the other; the piece's top is the board's top or
 * front end, its left the board's left or front end, the way the pieces are written.
 */
export function bandsForBoard(
  panels: readonly GeneratedPanel[] | null,
  size: Record<Axis, number>,
  piece?: string,
): EdgeBand[] {
  if (!panels || panels.length === 0) return []
  const panel = findPanel(panels, size, piece)
  if (!panel) return []
  const axes: Axis[] = ['x', 'y', 'z']
  const thin = axes.reduce((m, axis) => (size[axis] < size[m] ? axis : m), 'x' as Axis)
  const [p, q] = axes.filter((axis) => axis !== thin) as [Axis, Axis]
  const fitW = (axis: Axis) => Math.abs(size[axis] - panel.width) + Math.abs(size[axis === p ? q : p] - panel.height)
  const axisW = fitW(p) <= fitW(q) ? p : q
  const axisH = axisW === p ? q : p
  // A short piece of a split board (the cap on a side) marks only the ends that are really the piece's.
  const ownsH = Math.abs(size[axisH] - panel.height) <= SIZE_SLACK_MM
  const ownsW = Math.abs(size[axisW] - panel.width) <= SIZE_SLACK_MM
  const bands: EdgeBand[] = []
  const add = (side: 'top' | 'bottom' | 'left' | 'right', face: BandFace) => {
    if (!panel.edges[side]) return
    bands.push({ face, kind: edgeSideThickness(panel.edges, side) })
  }
  // The top and bottom are the ends of the height: they are this board's own only when it runs the
  // whole height. The same for the left and right along the width.
  if (ownsH) {
    add('top', `${axisH}0`)
    add('bottom', `${axisH}1`)
  }
  if (ownsW) {
    add('left', `${axisW}0`)
    add('right', `${axisW}1`)
  }
  return bands
}
