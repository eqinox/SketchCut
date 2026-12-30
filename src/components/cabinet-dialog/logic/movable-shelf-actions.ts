import { MAX_SHELVES } from '@/lib/cabinets'
import type { FormBase } from '@/components/cabinet-dialog/logic/form-base'
import {
  displayedMovable, type MovableShelfUi, newMiddlePinShelf, newMovableShelf, shelfFromExisting,
} from '@/components/cabinet-dialog/logic/movable-shelves'

/**  */
export function movableShelfActions(form: FormBase) {
  const { params, innerH, movableShelves, shelfCount, layout, setMovableShelves, setShelfCount } = form
  const addPinShelfRows = (
    innerHMm: number,
    rows: MovableShelfUi[],
    evenCount: number,
    middle = false,
    gapIndex?: number,
    opening?: { start: number; end: number },
    resolved: { from: string; yBottom: number; yTop: number }[] = [],
  ): MovableShelfUi[] => {
    const current = displayedMovable(rows, evenCount, innerHMm, params.thickness)
    if (current.length >= MAX_SHELVES) return current
    if (middle) return [...current, newMiddlePinShelf(gapIndex)]
    if (current.length === 0) {
      const span = opening ? opening.end - opening.start : innerHMm
      return [...current, newMovableShelf(span, params.thickness, 0, opening ? gapIndex : undefined)]
    }
    return [...current, shelfFromExisting(current.length, resolved, opening, innerHMm, params.thickness)]
  }

  const addCabinetPinShelf = (middle = false, gapIndex?: number, opening?: { start: number; end: number }) => {
    const next = addPinShelfRows(
      innerH,
      movableShelves,
      shelfCount,
      middle,
      gapIndex,
      opening,
      layout.zones[0]?.movable ?? [],
    )
    setMovableShelves(next)
    setShelfCount(next.length)
  }
  return { addPinShelfRows, addCabinetPinShelf }
}
