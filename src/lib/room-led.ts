import { KITCHEN_WALL_TYPE_ID, parseKitchenWallParams, wallLedLength } from '@/lib/cabinets/kitchen-wall'
import type { MirrorHalo } from '@/lib/cabinets/mirror'
import { columnOf } from '@/lib/room-place'
import type { StandingCabinet } from '@/lib/worktops'

export type LedChange = { cabinetId: string; params: Record<string, unknown> }

/** The wall cabinets of the room, each one once. Not the upper part of a column. */
function wallCabinets(standing: StandingCabinet[]): StandingCabinet[] {
  const seen = new Set<string>()
  return standing.filter((row) => {
    if (row.typeId !== KITCHEN_WALL_TYPE_ID || seen.has(row.cabinetId) || columnOf(row.id, standing).length > 1) return false
    seen.add(row.cabinetId)
    return true
  })
}

/** This cabinet has a light under it. */
export function hasWallLed(cabinet: { typeId: string; params: Record<string, unknown> }): boolean {
  return cabinet.typeId === KITCHEN_WALL_TYPE_ID && wallLedLength(parseKitchenWallParams(cabinet.params)) > 0
}

const lit = (row: StandingCabinet) => wallLedLength(parseKitchenWallParams(row.params)) > 0

/** What light is under the wall cabinets now, how long the strips are, and how many cabinets could carry one. */
export function roomLed(standing: StandingCabinet[]): { tone: MirrorHalo | null; metres: number; lit: number; places: number } {
  const cabinets = wallCabinets(standing)
  const on = cabinets.filter(lit)
  const metres = on.reduce((sum, row) => {
    const pieces = standing.filter((other) => other.cabinetId === row.cabinetId).length
    return sum + (Math.ceil(wallLedLength(parseKitchenWallParams(row.params)) / 100) / 10) * pieces
  }, 0)
  const places = cabinets.filter((row) => lit({ ...row, params: { ...row.params, led: 'warm' } })).length
  return { tone: on[0] ? parseKitchenWallParams(on[0].params).led : null, metres, lit: on.length, places }
}

/** The one with the power supply: a cabinet that stands in the room once, or it would be counted twice. */
function carrier(rows: StandingCabinet[], standing: StandingCabinet[]): StandingCabinet | undefined {
  return rows.find((row) => standing.filter((other) => other.cabinetId === row.cabinetId).length === 1) ?? rows[0]
}

/** The same light under all the wall cabinets (null: none), with one power supply and one switch for all of them. */
export function planLed(standing: StandingCabinet[], tone: MirrorHalo | null): LedChange[] {
  const rows = wallCabinets(standing).map((row) => ({ ...row, params: { ...row.params, led: tone ?? '', ledPower: false } }))
  const power = carrier(rows.filter(lit), standing)
  return rows.map((row) => ({ cabinetId: row.cabinetId, params: { ...row.params, ledPower: row === power } }))
}

/** One power supply for all of the room's strips: when its cabinet goes another one takes it, and a second one is dropped. Null: there is one. */
export function planLedPower(standing: StandingCabinet[]): LedChange[] | null {
  const rows = wallCabinets(standing).filter(lit)
  const having = rows.filter((row) => parseKitchenWallParams(row.params).ledPower)
  if (rows.length === 0 || having.length === 1) return null
  const power = carrier(having.length > 0 ? having : rows, standing)
  return (having.length > 0 ? having.filter((row) => row !== power) : [power!]).map((row) => ({ cabinetId: row.cabinetId, params: { ...row.params, ledPower: row === power } }))
}
