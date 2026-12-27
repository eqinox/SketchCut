import { formatMm } from '../utils'
import type { InteriorLayout } from './zones'
import type { GeneratedPanel, PanelHole } from './types'

/**
 * The part of a cooker hood's pipe that is in one wall cabinet (`room-duct.ts` lays all of it). `x` is
 * from the cabinet's left side seen from the front, `y` up from its bottom, `b` out from its back.
 */
export type DuctPoint = { x: number; y: number; b: number }
export type Duct = { dia: number; paths: { points: DuctPoint[] }[] }

export function parseDuct(raw: unknown): Duct | null {
  const src = (raw ?? {}) as { dia?: unknown; paths?: unknown }
  if (typeof src.dia !== 'number' || !(src.dia > 0) || !Array.isArray(src.paths)) return null
  const paths = src.paths.flatMap((path: unknown) => {
    const list = (path as { points?: unknown } | null)?.points
    if (!Array.isArray(list)) return []
    const points = list.flatMap((point: unknown): DuctPoint[] => {
      const p = (point ?? {}) as Record<string, unknown>
      return [p.x, p.y, p.b].every((v) => typeof v === 'number' && Number.isFinite(v)) ? [{ x: p.x as number, y: p.y as number, b: p.b as number }] : []
    })
    return points.length > 1 ? [{ points }] : []
  })
  return paths.length > 0 ? { dia: src.dia, paths } : null
}

/** The boards of a wall cabinet, in the pipe's own measures. `x0`/`y0`: the board's left and lower edge. */
type ShelfBoard = { key: string; x0: number; x1: number; y0: number; y1: number }
type Upright = { key: string; x: number; y0: number; y1: number }

export function shelfBoards(layout: InteriorLayout, T: number): ShelfBoard[] {
  const fixed = layout.shelves.flatMap((shelf): ShelfBoard[] => {
    const bays =
      shelf.spanX0 != null && shelf.spanX1 != null
        ? [{ x0: shelf.spanX0, x1: shelf.spanX1 }]
        : shelf.columnIndex == null
          ? layout.columns
          : layout.columns.slice(shelf.columnIndex, shelf.columnIndex + 1)
    return bays.map((bay) => ({ key: `shelf-${shelf.specIndex}`, x0: T + bay.x0, x1: T + bay.x1, y0: T + shelf.yBottom, y1: T + shelf.yTop }))
  })
  const movable = layout.zones.flatMap((zone) =>
    zone.movable.map((shelf, i): ShelfBoard => {
      const y0 = T + zone.y0 + shelf.yBottom
      return { key: `shelf-${zone.id}-${i}`, x0: T + zone.x0, x1: T + zone.x0 + zone.innerW, y0, y1: y0 + T }
    }),
  )
  return [...fixed, ...movable]
}

function uprights(layout: InteriorLayout, T: number, innerH: number): Upright[] {
  return [
    ...layout.partitions.filter((part) => part.riseMm == null).map((part) => ({ key: `divider-${part.specIndex}`, x: T + part.xLeft + T / 2, y0: T, y1: T + innerH })),
    ...layout.partialPartitions.map((part) => ({ key: `divider-${part.specIndex}`, x: T + part.xLeft + T / 2, y0: T + (part.y0 ?? 0), y1: T + (part.y0 ?? 0) + part.height })),
  ]
}

/** One round opening: which board, and where its middle is. */
export type DuctHole = {
  piece: string
  /** Along the board and up it (or back from its front edge), for the drawing. */
  at: DuctPoint
  text: string
}

export function ductHoles(duct: Duct, box: { width: number; height: number; thickness: number }, layout: InteriorLayout): DuctHole[] {
  const T = box.thickness
  const out: DuctHole[] = []
  const lying = (piece: string, name: string, x0: number, at: DuctPoint) =>
    out.push({ piece, at, text: `Отвор Ø${formatMm(duct.dia)} мм за въздуховода${name}: средата е на ${formatMm(at.x - x0)} мм от левия край (гледано отпред) и ${formatMm(at.b)} мм от задния.` })
  const standing = (piece: string, name: string, y0: number, at: DuctPoint) =>
    out.push({ piece, at, text: `Отвор Ø${formatMm(duct.dia)} мм за въздуховода${name}: средата е на ${formatMm(at.y - y0)} мм от долния край и ${formatMm(at.b)} мм от задния.` })
  for (const { points } of duct.paths) {
    for (let i = 1; i < points.length; i++) {
      const from = points[i - 1]!
      const to = points[i]!
      if (from.y !== to.y) {
        const [lo, hi] = [Math.min(from.y, to.y), Math.max(from.y, to.y)]
        const through = (y: number) => lo < y && hi > y
        for (const shelf of shelfBoards(layout, T)) {
          if (from.x > shelf.x0 && from.x < shelf.x1 && through((shelf.y0 + shelf.y1) / 2)) lying(shelf.key, '', shelf.x0, { ...from, y: shelf.y1 })
        }
        if (through(box.height - T / 2)) lying('top', '', T, { ...from, y: box.height })
      } else if (from.x !== to.x) {
        const [lo, hi] = [Math.min(from.x, to.x), Math.max(from.x, to.x)]
        // The end on a cabinet's edge goes on into the next cabinet.
        const through = (x: number) => lo < x && hi > x
        if (from.y < 0 || from.y > box.height) continue
        if (through(T / 2)) standing('side-left', '', 0, { ...from, x: T })
        for (const part of uprights(layout, T, box.height - 2 * T)) if (through(part.x) && from.y > part.y0 && from.y < part.y1) standing(part.key, '', part.y0, { ...from, x: part.x + T / 2 })
        if (through(box.width - T / 2)) standing('side-right', '', 0, { ...from, x: box.width })
      } else if (Math.min(from.b, to.b) <= 0 && from.y > 0 && from.y < box.height && from.x > 0 && from.x < box.width) {
        out.push({
          piece: 'back',
          at: { ...from, b: 0 },
          text: `Отвор Ø${formatMm(duct.dia)} мм във фазера за въздуховода: средата е на ${formatMm(from.x)} мм от левия край на шкафа (гледано отпред) и ${formatMm(from.y)} мм от долния.`,
        })
      }
    }
  }
  return out
}

/** Marks the holes on the boards. A board with a hole gets a row of its own when the others like it have none. */
export function cutDuctHoles(panels: GeneratedPanel[], holes: DuctHole[], dia: number): GeneratedPanel[] {
  let left = holes
  return panels.flatMap((panel): GeneratedPanel[] => {
    const back = panel.role === 'back'
    const keys = back ? Array.from({ length: panel.quantity }, () => 'back') : panel.pieceKeys
    if (!keys) return [panel]
    const plain: number[] = []
    const cut: GeneratedPanel[] = []
    keys.forEach((key, i) => {
      const own = left.filter((hole) => hole.piece === key)
      if (own.length === 0) {
        plain.push(i)
        return
      }
      left = left.filter((hole) => !own.includes(hole))
      const hole: PanelHole = { kind: 'round', diameter: dia }
      cut.push({
        ...panel,
        quantity: 1,
        note: [panel.note, ...own.map((item) => item.text)].filter(Boolean).join(' '),
        hole,
        ...(panel.pieceKeys ? { pieceKeys: [key] } : {}),
        ...(panel.pinRows ? { pinRows: [panel.pinRows[i]!] } : {}),
      })
    })
    if (cut.length === 0) return [panel]
    const rest: GeneratedPanel[] =
      plain.length > 0
        ? [{ ...panel, quantity: plain.length, ...(panel.pieceKeys ? { pieceKeys: plain.map((i) => keys[i]!) } : {}), ...(panel.pinRows ? { pinRows: plain.map((i) => panel.pinRows![i]!) } : {}) }]
        : []
    return [...rest, ...cut]
  })
}
