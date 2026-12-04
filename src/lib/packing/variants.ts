import type { PackingResult } from '@/types'
import {
  type Heuristic,
  type InternalSheet,
  applyPlacement,
  canFitOnSheet,
  cloneSheet,
  createInternalSheet,
  findBestOnSheet,
  sheetUsedArea,
} from './engine'
import { packSequential } from './optimizer'
import {
  type ExpandedPart,
  type PartInput,
  type SheetDef,
  buildResult,
  expandParts,
  expandSheetPool,
  finalizePackedSheet,
  seededShuffle,
  sortParts,
} from './types'

/** How many layouts to offer. */
export const LAYOUT_VARIANT_COUNT = 6
/** Time the search may take, ms. It stops earlier when it has tried every planned order. */
const SEARCH_BUDGET_MS = 1500
const SHUFFLE_ROUNDS = 120

type Pick = 'first' | 'best'

/**
 * Place the parts one by one on any sheet already opened (the first that takes it, or the one where
 * it fits snuggest), opening a new sheet only when none does. A part can land on an earlier sheet
 * after a later one is opened, which the sheet-by-sheet packer never does.
 */
function packOpenSheets(
  pool: SheetDef[],
  templates: SheetDef[],
  order: ExpandedPart[],
  heuristic: Heuristic,
  pick: Pick,
): { sheets: InternalSheet[]; unplaced: ExpandedPart[] } {
  const available = [...pool]
  const open: InternalSheet[] = []
  const unplaced: ExpandedPart[] = []
  let copies = 0
  for (const part of order) {
    let target: InternalSheet | null = null
    let spot: ReturnType<typeof findBestOnSheet> = null
    for (const sheet of open) {
      const c = findBestOnSheet(sheet, part, heuristic)
      if (!c) continue
      if (pick === 'first') {
        target = sheet
        spot = c
        break
      }
      if (!spot || c.score < spot.score) {
        target = sheet
        spot = c
      }
    }
    if (!target || !spot) {
      let def: SheetDef | undefined
      const idx = available.findIndex((s) => canFitOnSheet(s, part))
      if (idx >= 0) def = available.splice(idx, 1)[0]
      else {
        const mold = templates
          .filter((m) => canFitOnSheet(m, part))
          .sort((a, b) => b.width * b.height - a.width * a.height)[0]
        if (mold) def = { ...mold, id: `${mold.id}-${++copies}` }
      }
      if (!def) {
        unplaced.push(part)
        continue
      }
      target = createInternalSheet(def)
      spot = findBestOnSheet(target, part, heuristic)
      if (!spot) {
        unplaced.push(part)
        continue
      }
      open.push(target)
    }
    applyPlacement(target, part, spot)
  }
  return { sheets: open, unplaced }
}

/**
 * Try to empty the least used sheet into the gaps of the others. When every part on it finds a
 * place, that sheet is no longer needed. Repeats while it keeps saving sheets.
 */
function emptyLightestSheet(sheets: InternalSheet[], parts: Map<string, ExpandedPart>): InternalSheet[] {
  let current = sheets
  for (let round = 0; round < 4 && current.length > 1; round++) {
    const lightest = current.reduce((a, b) => (sheetUsedArea(b) < sheetUsedArea(a) ? b : a))
    const others = current.filter((s) => s !== lightest).map(cloneSheet)
    const moving = [...lightest.placed].sort((a, b) => b.width * b.height - a.width * a.height)
    let ok = true
    for (const placed of moving) {
      const part = parts.get(placedKey(placed))
      if (!part) {
        ok = false
        break
      }
      let best: { sheet: InternalSheet; spot: NonNullable<ReturnType<typeof findBestOnSheet>> } | null = null
      for (const sheet of others) {
        const spot = findBestOnSheet(sheet, part, 'bssf')
        if (spot && (!best || spot.score < best.spot.score)) best = { sheet, spot }
      }
      if (!best) {
        ok = false
        break
      }
      applyPlacement(best.sheet, part, best.spot)
    }
    if (!ok) break
    current = others
  }
  return current
}

/** Placed pieces only keep the part id and size; this finds the expanded part again. */
function placedKey(p: { partId: string; width: number; height: number; rotated: boolean }): string {
  const w = p.rotated ? p.height : p.width
  const h = p.rotated ? p.width : p.height
  return `${p.partId}|${w}|${h}`
}

function toResult(sheets: InternalSheet[], unplaced: ExpandedPart[], key: string): PackingResult {
  // Fullest sheets first: the offcut is all on the last one.
  const ordered = [...sheets].sort((a, b) => sheetUsedArea(b) - sheetUsedArea(a))
  const packed = ordered.map((s) => finalizePackedSheet(s.def, s.placed, s.freeRects))
  return {
    ...buildResult(packed, unplaced.length, key),
    unplaced: unplaced.map((part) => ({ label: part.label, width: part.width, height: part.height })),
  }
}

/** The same cut, whatever order the sheets or identical parts came in. */
function signature(result: PackingResult): string {
  return result.sheets
    .map((sheet) =>
      sheet.placed
        .map((p) => `${p.width}x${p.height}@${p.x},${p.y}`)
        .sort()
        .join(';'),
    )
    .sort()
    .join('|')
}

/** Area of the least used sheet: smaller means the waste is in one big offcut. */
function lightestUse(result: PackingResult): number {
  if (result.sheets.length === 0) return 0
  return Math.min(...result.sheets.map((s) => s.usedArea))
}

/** Area of the biggest offcut: one large usable piece beats many small ones. */
function biggestOffcut(result: PackingResult): number {
  let best = 0
  for (const sheet of result.sheets) for (const r of sheet.wasteRects) best = Math.max(best, r.width * r.height)
  return best
}

/** Fewest parts left over, then fewest sheets, then the biggest offcut, then the waste on one sheet. */
function compareResults(a: PackingResult, b: PackingResult): number {
  if (a.unplacedCount !== b.unplacedCount) return a.unplacedCount - b.unplacedCount
  if (a.sheets.length !== b.sheets.length) return a.sheets.length - b.sheets.length
  const offcut = biggestOffcut(b) - biggestOffcut(a)
  if (offcut !== 0) return offcut
  return lightestUse(a) - lightestUse(b)
}

/**
 * Many layouts — every sort order, several ways of choosing the spot, and shuffled orders — and
 * keep up to `count` different ones that need the fewest sheets (the least waste). Best first.
 */
export function packingVariants(
  sheetDefs: { id: string; width: number; height: number; quantity?: number; hasGrain?: boolean }[],
  parts: PartInput[],
  count = LAYOUT_VARIANT_COUNT,
): PackingResult[] {
  const expanded = expandParts(parts)
  if (expanded.length === 0) {
    return [{ success: true, sheets: [], totalWastePercent: 0, unplacedCount: 0, variantKey: 'empty' }]
  }
  const pool = expandSheetPool(sheetDefs)
  const templates: SheetDef[] = sheetDefs.map((s) => ({ id: s.id, width: s.width, height: s.height, hasGrain: s.hasGrain }))
  if (pool.length === 0 && templates.length === 0) {
    return [
      {
        success: false,
        sheets: [],
        totalWastePercent: 100,
        unplacedCount: expanded.length,
        unplaced: expanded.map((part) => ({ label: part.label, width: part.width, height: part.height })),
        variantKey: 'no-sheets',
      },
    ]
  }
  const byKey = new Map<string, ExpandedPart>()
  for (const part of expanded) byKey.set(`${part.partId}|${part.width}|${part.height}`, part)

  const started = Date.now()
  const found = new Map<string, PackingResult>()
  const keep = (result: PackingResult) => {
    const sig = signature(result)
    const old = found.get(sig)
    if (!old || compareResults(result, old) < 0) found.set(sig, result)
  }
  const heuristics: Heuristic[] = ['bssf', 'baf', 'cp']
  const picks: Pick[] = ['best', 'first']

  const orders: ExpandedPart[][] = []
  for (let i = 0; i < 10; i++) orders.push(sortParts(expanded, i))
  const byArea = sortParts(expanded, 0)
  for (let round = 1; round <= SHUFFLE_ROUNDS; round++) {
    // Mostly big parts first, with a little shuffling among neighbours, then fully shuffled orders.
    if (round % 3 === 0) orders.push(seededShuffle(byArea, round * 7919))
    else {
      const jittered = byArea
        .map((part, i) => ({ part, rank: i + (seededNoise(round * 104729 + i) - 0.5) * Math.max(3, byArea.length / 4) }))
        .sort((a, b) => a.rank - b.rank)
        .map((x) => x.part)
      orders.push(jittered)
    }
  }

  let run = 0
  for (const order of orders) {
    for (const heuristic of heuristics) {
      for (const pick of picks) {
        const { sheets, unplaced } = packOpenSheets(pool, templates, order, heuristic, pick)
        const tightened = unplaced.length === 0 ? emptyLightestSheet(sheets, byKey) : sheets
        keep(toResult(tightened, unplaced, `m${run++}`))
      }
    }
    if (run < 60) {
      // The original packer too, for the orders it was built for.
      keep(packSequential(pool, order, `s${run++}`, templates))
    }
    if (Date.now() - started > SEARCH_BUDGET_MS) break
  }

  const all = [...found.values()].sort(compareResults)
  const best = all[0]
  if (!best) return []
  // Only layouts as good as the best: same number of sheets, nothing left over.
  return all
    .filter((r) => r.unplacedCount === best.unplacedCount && r.sheets.length === best.sheets.length)
    .slice(0, count)
}

function seededNoise(seed: number): number {
  let s = seed >>> 0
  s = (s * 1664525 + 1013904223) >>> 0
  s = (s ^ (s >>> 16)) >>> 0
  return (s % 10000) / 10000
}
