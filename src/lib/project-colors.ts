import { isFridgeType } from '@/lib/cabinets/fridge'
import { dishwasherLegsMm, isDishwasherType } from '@/lib/cabinets/dishwasher'
import { isWorktopType } from '@/lib/cabinets/worktop'
import { parsePieceFinishes } from '@/lib/board-finishes'
import type { CabinetInstance } from '@/lib/cabinets'
import { isCombinationType } from '@/lib/cabinets/compose'

/** '' is the plain board a cabinet gets when no colour was chosen. */
export const PLAIN_BOARD = ''

export type ColorUse = {
  finishId: string
  /** Cabinets whose carcass is this colour. */
  carcass: number
  /** Cabinets whose doors and drawer fronts are this colour (also when they follow the carcass). */
  fronts: number
  /** Single pieces given this colour on their own (a side, a shelf…). */
  pieces: number
}

function idOf(value: unknown): string {
  return typeof value === 'string' ? value : PLAIN_BOARD
}

/** Every board colour the project uses, most used first. */
export function colorsInUse(cabinets: CabinetInstance[]): ColorUse[] {
  const uses = new Map<string, ColorUse>()
  const row = (finishId: string) => {
    let use = uses.get(finishId)
    if (!use) {
      use = { finishId, carcass: 0, fronts: 0, pieces: 0 }
      uses.set(finishId, use)
    }
    return use
  }
  for (const cabinet of cabinets) {
    if (isCombinationType(cabinet.typeId) || isWorktopType(cabinet.typeId) || isFridgeType(cabinet.typeId)) continue
    // Only a machine between two cabinets: no board of it to colour.
    if (isDishwasherType(cabinet.typeId) && cabinet.params.builtIn !== true && dishwasherLegsMm(cabinet.params) === 0) continue
    const carcass = idOf(cabinet.params.carcassFinishId)
    const front = idOf(cabinet.params.frontFinishId) || carcass
    row(carcass).carcass += 1
    row(front).fronts += 1
    for (const finishId of Object.values(parsePieceFinishes(cabinet.params.pieceFinishes))) {
      row(finishId).pieces += 1
    }
  }
  return [...uses.values()].sort(
    (a, b) => b.carcass + b.fronts + b.pieces - (a.carcass + a.fronts + a.pieces),
  )
}

/**
 * The same cabinet with one colour swapped for another wherever it is used: carcass, doors and
 * single pieces. Null when nothing changes.
 */
export function swapColor(
  params: Record<string, unknown>,
  from: string,
  to: string,
): Record<string, unknown> | null {
  if (from === to) return null
  const next: Record<string, unknown> = { ...params }
  let changed = false
  // Doors that follow the carcass are that colour too, so they change with it.
  if (idOf(params.carcassFinishId) === from) {
    if (to) next.carcassFinishId = to
    else delete next.carcassFinishId
    changed = true
  }
  const front = idOf(params.frontFinishId)
  if (front && front === from) {
    next.frontFinishId = to
    changed = true
  }
  // A door colour equal to the carcass is the same as "like the carcass".
  if (idOf(next.frontFinishId) && idOf(next.frontFinishId) === idOf(next.carcassFinishId)) {
    delete next.frontFinishId
  }
  const pieces = parsePieceFinishes(params.pieceFinishes)
  let piecesChanged = false
  for (const [piece, finishId] of Object.entries(pieces)) {
    if (finishId !== from) continue
    if (to) pieces[piece] = to
    else delete pieces[piece]
    piecesChanged = true
  }
  if (piecesChanged) {
    if (Object.keys(pieces).length > 0) next.pieceFinishes = pieces
    else delete next.pieceFinishes
    changed = true
  }
  return changed ? next : null
}

/** The colours every cabinet had when the user began trying new ones for one colour, by cabinet id. */
export type ColorStart = Record<string, Record<string, unknown>>

const COLOR_FIELDS = ['carcassFinishId', 'frontFinishId', 'pieceFinishes'] as const

export function colorStart(cabinets: CabinetInstance[]): ColorStart {
  return Object.fromEntries(
    cabinets.map((cabinet) => [cabinet.id, Object.fromEntries(COLOR_FIELDS.flatMap((key) => (cabinet.params[key] === undefined ? [] : [[key, cabinet.params[key]]])))]),
  )
}

/** The cabinets as they are now, in the colours they had at the start. */
export function inStartColors(cabinets: CabinetInstance[], start: ColorStart): CabinetInstance[] {
  return cabinets.map((cabinet) => {
    const colors = start[cabinet.id]
    if (!colors) return cabinet
    const params = { ...cabinet.params }
    for (const key of COLOR_FIELDS) delete params[key]
    return { ...cabinet, params: { ...params, ...colors } }
  })
}

const lookKey = (params: Record<string, unknown>) =>
  JSON.stringify([
    idOf(params.carcassFinishId),
    idOf(params.frontFinishId) || idOf(params.carcassFinishId),
    Object.entries(parsePieceFinishes(params.pieceFinishes)).sort(([a], [b]) => (a < b ? -1 : 1)),
  ])

/**
 * Every place that had `from` at the start gets `to`. Always counted from the start and not from the
 * colour tried last: trying a colour that is also elsewhere in the project must not join the two.
 */
export function tryColor(cabinets: CabinetInstance[], start: ColorStart, from: string, to: string): CabinetInstance[] {
  const before = inStartColors(cabinets, start)
  return cabinets.map((cabinet, index) => {
    if (isCombinationType(cabinet.typeId)) return cabinet
    const params = swapColor(before[index]!.params, from, to) ?? before[index]!.params
    return lookKey(params) === lookKey(cabinet.params) ? cabinet : { ...cabinet, params }
  })
}

/** The colour now being tried in place of `from`. Null when the cabinets were recoloured some other way since. */
export function triedColor(cabinets: CabinetInstance[], start: ColorStart, from: string): string | null {
  if (cabinets.length !== Object.keys(start).length || cabinets.some((cabinet) => !start[cabinet.id])) return null
  const now = new Set([from, PLAIN_BOARD, ...colorsInUse(cabinets).map((use) => use.finishId)])
  for (const to of now) {
    if (tryColor(cabinets, start, from, to).every((cabinet, index) => cabinet === cabinets[index])) return to
  }
  return null
}
