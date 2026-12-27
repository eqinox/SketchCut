import { ensureFinishSheets, type BoardFinish } from '@/lib/board-finishes'
import { partKind, sheetKind } from '@/lib/cabinets/materials'
import { defaultKronospanBoard, kronospanBoardByFinishId, kronospanPriceLabel, shopBoardPrice } from '@/lib/kronospan-color'
import type { Part, Sheet } from '@/types'

/**
 * Whether a decor has a direction. Wood decors do. Plain colours (white, grey, the colour
 * group) do not, so parts cut from them can be turned either way. Unknown decors: undefined.
 */
export function finishHasGrain(finishId: string): boolean | undefined {
  const board =
    kronospanBoardByFinishId(finishId) ??
    (finishId.startsWith('krono-') ? defaultKronospanBoard(finishId.slice('krono-'.length)) : undefined)
  if (!board) return undefined
  return board.group === 'Дървесни' || board.group === 'Камък и бетон'
}

/**
 * The sheet list holds only the boards the parts are cut from, and the фазер.
 * A board nobody uses any more (a colour that was swapped away, the plain board once every
 * cabinet has a colour) is taken off. Each decor board knows whether it has grain, and its price
 * moves when the shop changes it.
 */
export function syncSheets(sheets: Sheet[], parts: Part[], finishes: BoardFinish[]): Sheet[] {
  const withNew = ensureFinishSheets(sheets, parts, finishes)
  const chipParts = parts.filter((part) => partKind(part) === 'chipboard')
  const usedDecors = new Set(chipParts.flatMap((part) => (part.finishId ? [part.finishId] : [])))
  const usesPlain = chipParts.some((part) => !part.finishId)
  const kept = withNew.filter((sheet) => {
    if (sheetKind(sheet) === 'hardboard') return true
    if (sheet.finishId) return usedDecors.has(sheet.finishId)
    // With no parts yet the plain board stays as the starting sheet.
    return usesPlain || chipParts.length === 0
  })
  return kept.map((was) => {
    const priceEur = was.finishId && was.priceEur ? shopBoardPrice(was.finishId, was.priceEur) : was.priceEur
    const sheet = priceEur === was.priceEur ? was : { ...was, priceEur }
    if (sheet.grainByHand) return sheet
    // Фазер is the same all over, so its parts turn freely.
    if (sheetKind(sheet) === 'hardboard') return sheet.hasGrain === false ? sheet : { ...sheet, hasGrain: false }
    if (!sheet.finishId) return sheet
    const grain = finishHasGrain(sheet.finishId)
    return grain === undefined || grain === sheet.hasGrain ? sheet : { ...sheet, hasGrain: grain }
  })
}

/** „Нови цени на плочи: K689 82,20 → 86,40 €“ for a project whose boards cost something else now. Null when none does. */
export function movedPricesNote(sheets: Sheet[]): string | null {
  const moved = sheets.flatMap((sheet) => {
    if (!sheet.finishId || !sheet.priceEur) return []
    const now = shopBoardPrice(sheet.finishId, sheet.priceEur)
    const code = kronospanBoardByFinishId(sheet.finishId)?.code
    return now === sheet.priceEur ? [] : [`${code} ${kronospanPriceLabel(sheet.priceEur).replace(' €', '')} → ${kronospanPriceLabel(now)}`]
  })
  if (moved.length === 0) return null
  return `Нови цени на плочи в магазина: ${moved.slice(0, 3).join(', ')}${moved.length > 3 ? ` и още ${moved.length - 3}` : ''}`
}

/** True when the part's board has no grain: then it turns either way, whatever its own setting says. */
export function partOnSmoothBoard(part: Part, sheets: Sheet[]): boolean {
  const kind = partKind(part)
  const board = sheets.find(
    (sheet) => sheetKind(sheet) === kind && (kind === 'hardboard' || (sheet.finishId ?? '') === (part.finishId ?? '')),
  )
  return board?.hasGrain === false
}
