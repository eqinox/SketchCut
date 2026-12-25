/** Doors and drawers that run into something as they open, and how to say it. */

/** A door that opens this far is wide enough; less is worth a warning. */
export const DOOR_ENOUGH_DEG = 88

export type FrontRef = { id: string; pieceId: string; kind: 'door' | 'drawer' | 'lift' }

export type KnockWhat =
  | { kind: 'piece'; pieceId: string }
  | { kind: 'front'; front: FrontRef }
  | { kind: 'wall' | 'floor' | 'bump' | 'radiator' | 'hinge' | 'socket' | 'switch' | 'sill' | 'roomDoor' }

export type Knock = {
  front: FrontRef
  what: KnockWhat
  /** How far it gets: degrees for a door, a share (0 to 1) for a drawer. */
  reach: number
  /** How far the drawer slides out in all, mm. */
  travel: number
  /** Only when both fronts are open at once. */
  together?: boolean
}

export type KnockNote = { key: string; text: string; detail: string; ids: string[]; /** A door stopped by something on the wall beside its cabinet. */ atWall?: boolean }

const ONE = { door: 'вратата', drawer: 'чекмеджето', lift: 'подматрачната рамка' } as const
const MANY = { door: 'врати', drawer: 'чекмеджета', lift: 'рамки' } as const

const upper = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

function whatText(what: KnockWhat, own: string, nameOf: (pieceId: string) => string): string {
  if (what.kind === 'piece') return `в „${nameOf(what.pieceId)}“`
  if (what.kind === 'front') {
    const door = what.front.kind === 'door' ? 'във вратата' : 'в чекмеджето'
    return what.front.pieceId === own ? `${door} на същия шкаф` : `${door} на „${nameOf(what.front.pieceId)}“`
  }
  if (what.kind === 'wall') return 'в стената'
  if (what.kind === 'floor') return 'в пода'
  if (what.kind === 'radiator') return 'в радиатора'
  if (what.kind === 'hinge') return 'в пантата'
  if (what.kind === 'socket') return 'в контакта на стената'
  if (what.kind === 'switch') return 'в ключа за лампата'
  if (what.kind === 'sill') return 'в дъската под прозореца'
  if (what.kind === 'roomDoor') return 'във вратата на стаята'
  return 'в издатината на стената'
}

function whatKey(what: KnockWhat): string {
  if (what.kind === 'piece') return `piece:${what.pieceId}`
  if (what.kind === 'front') return `front:${what.front.pieceId}:${what.front.kind}`
  return what.kind
}

/** One line for all the like fronts of a cabinet that run into the same thing. */
export function knockNotes(knocks: Knock[], nameOf: (pieceId: string) => string): KnockNote[] {
  const groups = new Map<string, Knock[]>()
  for (const knock of knocks) {
    const key = [knock.front.pieceId, knock.front.kind, whatKey(knock.what), knock.together ? 'both' : ''].join('|')
    groups.set(key, [...(groups.get(key) ?? []), knock])
  }
  return [...groups].map(([key, rows]) => {
    const worst = rows.reduce((a, b) => (b.reach < a.reach ? b : a))
    const { front, what } = worst
    const name = nameOf(front.pieceId)
    const count = new Set(rows.map((row) => row.front.id)).size
    if (worst.together && what.kind === 'front') {
      return {
        key,
        text: `„${name}“ и „${nameOf(what.front.pieceId)}“`,
        detail: `${front.kind === what.front.kind ? `Двете ${MANY[front.kind]}` : `${upper(ONE[front.kind])} и ${ONE[what.front.kind]}`} се удрят, ако са отворени едновременно.`,
        ids: [what.front.id, front.id],
      }
    }
    const who = count > 1 ? `${count} ${MANY[front.kind]} се удрят` : `${upper(ONE[front.kind])} се удря`
    const out = Math.round(worst.travel * worst.reach)
    const how =
      front.kind === 'drawer'
        ? `${count > 1 ? 'Излизат' : 'Излиза'} ${out} от ${Math.round(worst.travel)} мм, трябват още ${Math.max(1, Math.round(worst.travel) - out)} мм.`
        : front.kind === 'lift'
          ? `Вдига се само до ${Math.round(worst.reach)}°.`
          : `${count > 1 ? 'Отварят се' : 'Отваря се'} само до ${Math.round(worst.reach)}°.`
    // A drawer stopped by its own door: that door is opened first.
    const first = what.kind === 'front' ? [what.front.id] : []
    const atWall = front.kind === 'door' && (what.kind === 'wall' || what.kind === 'sill' || what.kind === 'radiator' || what.kind === 'bump')
    return { key, text: `„${name}“`, detail: `${who} ${whatText(what, front.pieceId, nameOf)}. ${how}`, ids: [...first, worst.front.id], ...(atWall ? { atWall } : {}) }
  })
}

/** Said at the moment a front stops on its way open. */
export function stopText(front: FrontRef, what: KnockWhat, nameOf: (pieceId: string) => string): string {
  return `${upper(ONE[front.kind])} спря: удря се ${whatText(what, front.pieceId, nameOf)}.`
}
