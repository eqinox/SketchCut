import type { SceneSolid } from '@/lib/cabinets/scene-solids'

/** One board, with some room to spare: a bigger difference is a cabinet meant to be lower. */
const LEVEL_WITHIN_MM = 30

type StandingFront = { id: string; typeId: string; turn: number; top: number }

/**
 * How much higher the handle of each lower kitchen cabinet stands, so the row is level. The cabinet
 * under a column is one board lower than the others, and its handle is measured from its own door.
 */
export function pullRaises(rows: StandingFront[]): Map<string, number> {
  const bases = rows.filter((row) => row.typeId === 'kitchen-base')
  const out = new Map<string, number>()
  for (const row of bases) {
    const higher = bases.filter((other) => other.turn === row.turn).map((other) => other.top - row.top)
    const raise = Math.max(0, ...higher.filter((mm) => mm <= LEVEL_WITHIN_MM))
    if (raise >= 1) out.set(row.id, raise)
  }
  return out
}

const raised = new WeakMap<SceneSolid[], Map<number, SceneSolid[]>>()

/** The same boards with the handles of the top doors higher. The same list again for the same question. */
export function withRaisedPulls(solids: SceneSolid[], raise: number): SceneSolid[] {
  if (!raise) return solids
  const known = raised.get(solids) ?? new Map<number, SceneSolid[]>()
  raised.set(solids, known)
  const ready = known.get(raise)
  if (ready) return ready
  const top = Math.min(...solids.map((solid) => ((solid.kind === 'door' || solid.kind === 'box') && solid.pull ? solid.y : Infinity)))
  const made = solids.map((solid): SceneSolid => {
    // Only a handle measured from the top edge: one in the middle of a drawer stays there.
    if (solid.kind === 'door' && solid.pull?.place?.edge === 'top' && solid.y - top < 1) return { ...solid, pull: { ...solid.pull, raise } }
    if (solid.kind === 'box' && solid.pull && (solid.pull.upright || solid.pull.place?.edge === 'top') && solid.y - top < 1) return { ...solid, pull: { ...solid.pull, raise } }
    return solid
  })
  known.set(raise, made)
  return made
}
