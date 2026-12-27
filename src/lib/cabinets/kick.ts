import { DEFAULT_ASSEMBLY_TIME_SETTINGS, type AssemblyStep, type AssemblyTimeSettings } from '@/lib/assembly-time'
import { DEFAULT_HARDWARE_SETTINGS, shopPrice, type HardwareSettings } from '@/lib/settings'
import { formatMm } from '../utils'
import { wholeWorktops } from '../worktop-stock'
import { BALKAN_SOURCE } from './balkanyug'
import { pricedLine } from './hardware'
import { KITCHEN_BASE_JOINERY } from './joinery'
import { DEFAULT_KICK_ID, KICK_THICK_MM, kickPart, kickTitle, shopKick, sizeFor, type KickPart, type KickSize, type ShopKick } from './kick-stock'
import { emptyLabor, type CabinetGeneratorResult, type CabinetTypeDefinition, type HardwareItem } from './types'
import { isWorktopType } from './worktop'

/**
 * The plinth in front of the legs of a row of base cabinets, with a piece along a side that is open.
 * Made in the room: it follows its cabinets like the worktop does. It is bought ready: no board is cut
 * and no edge is counted for it.
 */
export const KICK_TYPE_ID = 'kick'

export function isKickType(typeId: string): boolean {
  return typeId === KICK_TYPE_ID
}

/** Lies over or under the cabinets and moves with them: nothing bumps into it. */
export function followsCabinets(typeId: string): boolean {
  return isWorktopType(typeId) || isKickType(typeId)
}

/** Behind the front edge of the cabinet's sides, like the plinth of the other cabinets. */
export const KICK_INSET_MM = 20

export type KickParams = {
  /** Which one from the shop. */
  kickId: string
  /** All of the row. */
  width: number
  /** As high as the legs. */
  height: number
  /** From its face to the back of the cabinets. */
  depth: number
  thickness: number
  /** The lengths of the front pieces, from the left. */
  boards: number[]
  /** A piece along the left or the right side now. */
  left: boolean
  right: boolean
  /** The ends where one can go: nothing stands there. */
  openLeft: boolean
  openRight: boolean
  /** Switched off by hand. */
  noLeft: boolean
  noRight: boolean
  /** The ends where it turns into the plinth of another row: this one pays the corner. */
  turns: number
  over: string[]
}

export function parseKickParams(raw: Record<string, unknown>): KickParams {
  const num = (key: string, usual: number) => {
    const value = raw[key]
    return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : usual
  }
  const width = num('width', 2000)
  const boards = Array.isArray(raw.boards) ? raw.boards.filter((mm): mm is number => typeof mm === 'number' && mm > 0) : []
  return {
    kickId: shopKick(typeof raw.kickId === 'string' ? raw.kickId : DEFAULT_KICK_ID).id,
    width,
    height: num('height', 100),
    depth: num('depth', 540),
    thickness: num('thickness', KICK_THICK_MM),
    boards: Math.abs(boards.reduce((sum, mm) => sum + mm, 0) - width) <= 2 ? boards : [width],
    left: raw.left === true,
    right: raw.right === true,
    openLeft: raw.openLeft === true,
    openRight: raw.openRight === true,
    noLeft: raw.noLeft === true,
    noRight: raw.noRight === true,
    turns: num('turns', 0),
    over: Array.isArray(raw.over) ? raw.over.filter((id): id is string => typeof id === 'string') : [],
  }
}

/** Every piece cut for it: the front ones from the left, then the sides. */
export function kickLengths(p: KickParams): number[] {
  const side = p.depth - p.thickness
  return [...p.boards, ...(p.left ? [side] : []), ...(p.right ? [side] : [])]
}

export const KICK_PART_NAMES: Record<KickPart['kind'], [one: string, many: string]> = {
  corner: ['ъгъл 90°', 'ъгли 90°'],
  bend: ['чупещ ъгъл', 'чупещи ъгли'],
  cap: ['тапа', 'тапи'],
  join: ['съединител', 'съединители'],
}

export type KickCost = {
  kick: ShopKick
  size: KickSize
  /** Of a whole one. */
  wholeEur: number
  /** Whole ones are paid, not only the part that is used. */
  whole: boolean
  /** How many whole ones this plinth pays. 0: it comes out of what is left of another one's. */
  count: number
  /** All the lengths cut from them, those of the other plinths too. */
  lengths: number[]
  /** The plinth itself, without the corners. */
  eur: number
  parts: { part: KickPart; count: number; eur: number }[]
  /** What the shop does not have in this colour and height. */
  missing: KickPart['kind'][]
}

type PriceSettings = Pick<HardwareSettings, 'billWholeKicks' | 'shopPricesEur'>

/** The price of a plinth. `cabinets`: the project, where another plinth may come out of the same one. */
export function kickCost(p: KickParams, prices: PriceSettings, cabinets: readonly { typeId: string; params: Record<string, unknown> }[] = []): KickCost {
  const kick = shopKick(p.kickId)
  const size = sizeFor(kick.sizes, p.height)!
  const wholeEur = shopPrice(prices, `balkan-${size.code}`, size.eur)
  const all = cabinets.flatMap((cabinet) => (isKickType(cabinet.typeId) ? [parseKickParams(cabinet.params)] : []))
  const key = (item: KickParams) => item.over.join()
  const at = p.over.length > 0 ? all.findIndex((item) => key(item) === key(p)) : -1
  // While it is being changed the project still has it as it was.
  const kicks = at < 0 ? [p] : all.map((item, index) => (index === at ? p : item))
  const together = kicks.filter((item) => item === p || (item.kickId === kick.id && sizeFor(kick.sizes, item.height) === size))
  const whole = prices.billWholeKicks
  const lengths = (whole ? together : [p]).flatMap(kickLengths)
  const count = whole && together[0] === p ? wholeWorktops(lengths, kick.long) : 0
  const eur = whole ? count * wholeEur : (lengths.reduce((sum, mm) => sum + mm, 0) / kick.long) * wholeEur

  const sides = Number(p.left) + Number(p.right)
  const needed: [KickPart['kind'], number][] = [
    ['corner', sides + p.turns],
    // An end that is seen and has no piece along the side is closed.
    ['cap', Number(p.openLeft && !p.left) + Number(p.openRight && !p.right)],
    ['join', p.boards.length - 1],
  ]
  const parts: KickCost['parts'] = []
  const missing: KickPart['kind'][] = []
  for (const [kind, quantity] of needed) {
    if (quantity === 0) continue
    const part = kickPart(kick, kind, size.high) ?? (kind === 'corner' ? kickPart(kick, 'bend', size.high) : undefined)
    if (part) parts.push({ part, count: quantity, eur: shopPrice(prices, `balkan-${part.code}`, part.eur) })
    else missing.push(kind)
  }
  return { kick, size, wholeEur, whole, count, lengths, eur: Math.round(eur * 100) / 100, parts, missing }
}

/** Everything that is paid for it, its corners too. */
export function kickTotalEur(cost: KickCost): number {
  return cost.parts.reduce((sum, row) => sum + row.count * row.eur, cost.eur)
}

function generateKick(raw: Record<string, unknown>, settings?: unknown, cabinets?: readonly { typeId: string; params: Record<string, unknown> }[]): CabinetGeneratorResult {
  const given = settings as { hardware?: HardwareSettings; assemblyTime?: AssemblyTimeSettings } | undefined
  const each = given?.assemblyTime?.installKickMinutes ?? DEFAULT_ASSEMBLY_TIME_SETTINGS.installKickMinutes
  const p = parseKickParams(raw)
  const cost = kickCost(p, given?.hardware ?? DEFAULT_HARDWARE_SETTINGS, cabinets)
  const { kick, size } = cost
  const own = kickLengths(p)
  const name = `${kickTitle(kick)}, ${formatMm(size.high)} мм`
  const hardware: HardwareItem[] = []
  const notes = [
    `Цокълът се купува готов. Не влиза в разкроя и не се кантира.`,
    `Цокъл под долните шкафове: ${p.boards.map(formatMm).join(' + ')} мм отпред${p.left || p.right ? `; отстрани ${formatMm(p.depth - p.thickness)} мм` : ''}.`,
    ...(size.high > p.height + 1 ? [`Цокълът е висок ${formatMm(size.high)} мм, крачетата са ${formatMm(p.height)} мм: сваля се до ${formatMm(p.height)} мм.`] : []),
    ...(size.high < p.height - 1 ? [`Най-високият такъв цокъл е ${formatMm(size.high)} мм, а крачетата са ${formatMm(p.height)} мм.`] : []),
    ...cost.missing.map((kind) => `${KICK_PART_NAMES[kind][0][0]!.toUpperCase()}${KICK_PART_NAMES[kind][0].slice(1)} за този цокъл в магазина няма.`),
  ]
  if (cost.whole && cost.count === 0) notes.push(`${own.map(formatMm).join(' + ')} мм излизат от остатъка на другия цокъл.`)
  else if (cost.whole)
    hardware.push(
      pricedLine(
        { id: `kick-${size.code}`, name: `${name} × ${formatMm(kick.long)} мм`, unitPriceEur: cost.wholeEur },
        cost.count,
        `${BALKAN_SOURCE}, код ${size.code}; за ${cost.lengths.map(formatMm).join(' + ')} мм`,
      ),
    )
  else {
    const mm = own.reduce((sum, long) => sum + long, 0)
    hardware.push(pricedLine({ id: `kick-${size.code}-${mm}`, name: `${name} × ${formatMm(mm)} мм`, unitPriceEur: cost.eur }, 1, `${BALKAN_SOURCE}, код ${size.code}; ${own.map(formatMm).join(' + ')} мм`))
  }
  for (const { part, count, eur } of cost.parts) {
    const title = part.name.toLowerCase().includes(part.color.toLowerCase()) ? part.name : `${part.name}, ${part.color}`
    hardware.push(pricedLine({ id: `kick-${part.code}`, name: `${title}, ${formatMm(part.high)} мм`, unitPriceEur: eur }, count, `${BALKAN_SOURCE}, код ${part.code}`))
  }
  const minutes = each * own.length
  const steps: AssemblyStep[] =
    minutes > 0
      ? [{ id: 'kick', label: 'Слагане на цокъла', minutes, quantity: own.length, unitOne: 'парче', unitMany: 'парчета', hint: 'хваща се за крачетата на шкафовете' }]
      : []
  return {
    joinery: KITCHEN_BASE_JOINERY,
    labor: { ...emptyLabor(), assemblyMinutes: minutes, assemblySteps: steps },
    hardware,
    notes,
    panels: [],
  }
}

export const kickType: CabinetTypeDefinition = {
  id: KICK_TYPE_ID,
  name: 'Цокъл',
  category: 'kitchen-base',
  description: 'Готов цокъл пред крачетата на долните кухненски шкафове.',
  defaultParams: {},
  generate: generateKick,
}
