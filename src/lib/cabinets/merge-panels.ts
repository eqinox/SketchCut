import type { GeneratedPanel } from './types'

/**
 * The same piece twice (two drawer columns with the same drawers: the same name, size, edge and
 * decor) shown once, with the pieces added up. Only for the list on the screen; the parts for
 * cutting stay as they are.
 */
export function mergeSamePanels(panels: readonly GeneratedPanel[]): GeneratedPanel[] {
  const out: GeneratedPanel[] = []
  const at = new Map<string, number>()
  for (const panel of panels) {
    const key = JSON.stringify([
      panel.name,
      panel.role,
      panel.width,
      panel.height,
      panel.material ?? '',
      panel.finishId ?? '',
      panel.edges,
      panel.note ?? '',
      panel.highlightColor ?? '',
      panel.excludeFromCutting === true,
    ])
    const index = at.get(key)
    if (index == null) {
      at.set(key, out.length)
      out.push({ ...panel })
      continue
    }
    const same = out[index]!
    same.quantity += panel.quantity
    if (panel.pieceKeys?.length) same.pieceKeys = [...(same.pieceKeys ?? []), ...panel.pieceKeys]
  }
  return out
}
