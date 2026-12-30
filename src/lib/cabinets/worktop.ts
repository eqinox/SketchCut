import { positiveOr } from '@/lib/saved-fields'
import { DEFAULT_ASSEMBLY_TIME_SETTINGS, type AssemblyStep, type AssemblyTimeSettings } from '@/lib/assembly-time'
import { DEFAULT_HARDWARE_SETTINGS, shopPrice, type HardwareSettings } from '@/lib/settings'
import { formatMm } from '../utils'
import { decorTitle, WORKTOP_KIND_NAMES, worktopBrand, worktopByFinishId } from '../worktop-decors'
import { shopWorktop, wholeWorktops, type ShopWorktop } from '../worktop-stock'
import { BALKAN_SOURCE } from './balkanyug'
import { pricedLine } from './hardware'
import { KITCHEN_BASE_JOINERY } from './joinery'
import { DEFAULT_STRIP_ID, shopStrip, stripPart, stripPriceKey, stripSize, stripTitle, type ShopStrip, type StripPart } from './strip-stock'
import { itemFront, itemName, itemSize, parseWorktopItems, type WorktopItem } from './worktop-items'
import { emptyLabor, type CabinetGeneratorResult, type CabinetTypeDefinition, type HardwareItem } from './types'

/**
 * A kitchen worktop laid over the base cabinets. It is kept in the project like a cabinet, so it
 * stands in the room, in the price, the shopping list and the client's link. It is bought ready,
 * a whole one at a time: no boards are cut and no edge is counted for it.
 */
export const WORKTOP_TYPE_ID = 'worktop'

export function isWorktopType(typeId: string): boolean {
  return typeId === WORKTOP_TYPE_ID
}

/** Until a colour is chosen: oak. */
export const DEFAULT_WORKTOP_COLOR = '#b98a56'

/** The splashback: a ready board on the wall, standing on the worktop. Kaindl's are thicker (`splashThickness`). */
export const SPLASH_THICKNESS_MM = 10

/** Cut out of the splashback for a window or a socket: from its left end and up from the worktop. */
export type SplashCut = { x: number; up: number; w: number; h: number }

export type StripSide = 'stripBack' | 'stripLeft' | 'stripRight'

/**
 * How the water strip ends at one end of the worktop. `wall`: it stops at something and needs nothing;
 * `open`: its end is seen; `turn`: it meets the strip of another worktop in the corner; `on`: another one's goes on from there.
 * `past`: how far it goes over the end of the worktop that lies in the corner.
 */
export type StripEnd = { at: 'wall' | 'open' | 'turn' | 'on'; past: number }
export const PLAIN_STRIP_END: StripEnd = { at: 'wall', past: 0 }

export type WorktopParams = {
  /** Length along the cabinets. */
  width: number
  /** Front to back. */
  depth: number
  /** Thickness. */
  height: number
  color: string
  /** The decor's id: a Kronospan worktop (`worktop-decors.ts`), or a board in older kitchens. */
  finishId: string
  /** Hobs and sinks. */
  items: WorktopItem[]
  /** A splashback behind it, up to the wall cabinets. One board goes from the left to the right, behind all the worktops in the row. */
  splash: boolean
  splashHeight: number
  /** How far over this worktop the board starts: a low cabinet has a cooker on it, the splashback is level with the others. */
  splashUp: number
  /** The board is the one of the worktop next to it, that lies on this cabinet; '' is its own. */
  splashBy: string
  /** Its own decor, a wall panel or a board; '' is like the worktop. */
  splashFinishId: string
  splashColor: string
  /** How far it goes past the worktop's ends, in a corner. */
  splashLeft: number
  splashRight: number
  splashCuts: SplashCut[]
  /** A water strip along the back and along the ends, seen from the front. */
  stripBack: boolean
  stripLeft: boolean
  stripRight: boolean
  /** Which one from the shop. */
  stripId: string
  /** Seen from the front. The room knows what stands there. */
  stripEnds: { left: StripEnd; right: StripEnd }
  /** The room pieces it lies on. It follows them when they are moved or changed. */
  over: string[]
}

export const DEFAULT_WORKTOP_PARAMS: WorktopParams = {
  width: 2000,
  depth: 635,
  height: 38,
  color: DEFAULT_WORKTOP_COLOR,
  finishId: '',
  items: [],
  splash: false,
  splashHeight: 600,
  splashUp: 0,
  splashBy: '',
  splashFinishId: '',
  splashColor: '',
  splashLeft: 0,
  splashRight: 0,
  splashCuts: [],
  stripBack: false,
  stripLeft: false,
  stripRight: false,
  stripId: DEFAULT_STRIP_ID,
  stripEnds: { left: PLAIN_STRIP_END, right: PLAIN_STRIP_END },
  over: [],
}

export function parseWorktopParams(raw: Record<string, unknown>): WorktopParams {
  const d = DEFAULT_WORKTOP_PARAMS
  const num = (key: 'width' | 'depth' | 'height') => positiveOr(raw[key], d[key])
  const past = (value: unknown) => positiveOr(value, 0)
  const stripEnd = (side: 'left' | 'right'): StripEnd => {
    const src = ((raw.stripEnds ?? {}) as Record<string, unknown>)[side] as Partial<StripEnd> | undefined
    const at = (['open', 'turn', 'on'] as const).find((kind) => kind === src?.at) ?? 'wall'
    return { at, past: past(src?.past) }
  }
  return {
    width: num('width'),
    depth: num('depth'),
    height: num('height'),
    color: typeof raw.color === 'string' && /^#[0-9a-f]{6}$/i.test(raw.color) ? raw.color : d.color,
    finishId: typeof raw.finishId === 'string' ? raw.finishId : '',
    items: parseWorktopItems(raw.items),
    splash: raw.splash === true,
    splashHeight: typeof raw.splashHeight === 'number' && raw.splashHeight > 0 ? raw.splashHeight : d.splashHeight,
    splashUp: past(raw.splashUp),
    splashBy: typeof raw.splashBy === 'string' ? raw.splashBy : '',
    splashFinishId: typeof raw.splashFinishId === 'string' ? raw.splashFinishId : '',
    splashColor: typeof raw.splashColor === 'string' && /^#[0-9a-f]{6}$/i.test(raw.splashColor) ? raw.splashColor : '',
    splashLeft: past(raw.splashLeft),
    splashRight: past(raw.splashRight),
    splashCuts: Array.isArray(raw.splashCuts)
      ? raw.splashCuts.flatMap((cut: unknown): SplashCut[] => {
          const src = (cut ?? {}) as Record<string, unknown>
          return [src.x, src.up, src.w, src.h].every((v) => typeof v === 'number' && Number.isFinite(v))
            ? [{ x: src.x as number, up: src.up as number, w: src.w as number, h: src.h as number }]
            : []
        })
      : [],
    stripBack: raw.stripBack === true,
    stripLeft: raw.stripLeft === true,
    stripRight: raw.stripRight === true,
    stripId: shopStrip(typeof raw.stripId === 'string' ? raw.stripId : DEFAULT_STRIP_ID).id,
    stripEnds: { left: stripEnd('left'), right: stripEnd('right') },
    over: Array.isArray(raw.over) ? raw.over.filter((id): id is string => typeof id === 'string') : [],
  }
}

/** The board behind this worktop is its own, not the one of the worktop next to it. */
export function ownsSplash(p: Pick<WorktopParams, 'splash' | 'splashBy'>): boolean {
  return p.splash && !p.splashBy
}

/** How much of the worktop's depth the splashback takes. One that starts higher takes nothing. */
export function splashBehind(p: Pick<WorktopParams, 'splash' | 'splashUp' | 'splashFinishId'>): number {
  return p.splash && p.splashUp === 0 ? splashThickness(p) : 0
}

/** The splashback's whole length: with what goes into the corners and behind the worktops beside this one. */
export function splashLength(p: WorktopParams): number {
  return p.width + p.splashLeft + p.splashRight
}

/** The water strip's pieces. At the back it stands before the splashback, the end ones come up to it. */
export function stripLengths(p: WorktopParams): Partial<Record<StripSide, number>> {
  const side = p.depth - splashBehind(p) - (p.stripBack ? shopStrip(p.stripId).deep : 0)
  return { ...(p.stripBack ? { stripBack: p.width + p.stripEnds.left.past + p.stripEnds.right.past } : {}), ...(p.stripLeft ? { stripLeft: side } : {}), ...(p.stripRight ? { stripRight: side } : {}) }
}

export const STRIP_NAMES: Record<StripSide, string> = { stripBack: 'отзад', stripLeft: 'отляво', stripRight: 'отдясно' }

/** Where the water strip would lie on the hob or on the sink: the worktop is too narrow behind them, or they are too near its end. */
export function stripBumps(p: WorktopParams): string[] {
  const { deep } = shopStrip(p.stripId)
  return p.items.flatMap((item) => {
    const size = itemSize(item)
    const name = item.kind === 'hob' ? 'котлоните' : 'мивката'
    const gaps: [on: boolean, where: string, gap: number][] = [
      [p.stripBack, 'Зад', p.depth - splashBehind(p) - itemFront(item, p.depth) - size.d],
      [p.stripLeft, 'Отляво до', item.at - size.w / 2],
      [p.stripRight, 'Отдясно до', p.width - item.at - size.w / 2],
    ]
    return gaps.flatMap(([on, where, gap]) => (on && gap < deep - 0.5 ? [`${where} ${name} има ${formatMm(Math.max(0, Math.round(gap)))} мм, а водобранът е широк ${formatMm(deep)} мм: ще стъпи върху ${item.kind === 'hob' ? 'тях' : 'нея'}.`] : []))
  })
}

/** The splashback's thickness: Kaindl's are 15 mm. */
export function splashThickness(p: Pick<WorktopParams, 'splashFinishId'>): number {
  const own = worktopByFinishId(p.splashFinishId)
  return own?.kind === 'kaindl' ? own.stock.mm : SPLASH_THICKNESS_MM
}

/** What a worktop or a splashback costs, and how it comes out. */
export type WorktopCost = {
  /** The whole one it is cut from. */
  stock: { long: number; deep: number; mm: number }
  /** The one in the shop. */
  shop?: ShopWorktop
  /** His own price for a whole one is kept by this; '' when there is no such decor. */
  priceKey: string
  /** For a whole one. 0: not known. */
  wholeEur: number
  from: 'own' | 'shop' | 'metre' | null
  /** Whole ones are paid, not only the part that is used. */
  whole: boolean
  /** How many whole ones this one pays. 0: it comes out of what is left of another worktop's. */
  count: number
  /** All the lengths cut from them, those of the other worktops too. */
  lengths: number[]
  eur: number
}

type PriceSettings = Pick<HardwareSettings, 'worktopEurPerM' | 'splashEurPerM' | 'billWholeWorktops' | 'billWholeSplashes' | 'worktopPricesEur'> & Partial<Pick<HardwareSettings, 'shopPricesEur'>>

/** The backs are this big, both Kronospan's and Kaindl's. */
const SPLASH_STOCK = { long: 4100, deep: 640 }
const TOP_LONG_MM = 4100

function stockOf(p: WorktopParams, back: boolean) {
  // With no colour of its own the splashback is in the worktop's; a board of the cabinets is not in this shop.
  const finishId = back ? p.splashFinishId || p.finishId : p.finishId
  const found = worktopByFinishId(finishId)
  const shop = shopWorktop(finishId, back ? Math.min(p.splashHeight, SPLASH_STOCK.deep) : p.depth, back)
  const size = back ? { ...SPLASH_STOCK, mm: splashThickness(p) } : { long: TOP_LONG_MM, deep: p.depth, mm: p.height }
  const stock = shop ? { long: shop.long, deep: shop.deep, mm: shop.mm } : size
  const priceKey = shop ? `gstroy-${shop.id}` : found ? `${finishId}${back ? '-back' : ''}` : ''
  return { stock, shop, priceKey, same: priceKey || `${finishId}|${back ? p.splashColor || p.color : p.color}|${stock.deep}|${stock.mm}` }
}

/** The splashback goes in rows when it is higher than a whole one. */
const splashRows = (p: WorktopParams) => Math.max(1, Math.ceil(p.splashHeight / SPLASH_STOCK.deep))

function costOf(p: WorktopParams, back: boolean, all: WorktopParams[], prices: PriceSettings): WorktopCost {
  const { stock, shop, priceKey, same } = stockOf(p, back)
  const perMeter = back ? prices.splashEurPerM : prices.worktopEurPerM
  const own = priceKey ? (prices.worktopPricesEur[priceKey] ?? 0) : 0
  const [wholeEur, from]: [number, WorktopCost['from']] =
    own > 0 ? [own, 'own'] : shop?.eur ? [shopPrice(prices, priceKey, shop.eur), 'shop'] : perMeter > 0 ? [Math.round(perMeter * stock.long) / 1000, 'metre'] : [0, null]
  const lengthsOf = (top: WorktopParams) => (back ? Array.from({ length: splashRows(top) }, () => splashLength(top)) : [top.width])
  const whole = back ? prices.billWholeSplashes : prices.billWholeWorktops
  const mine = lengthsOf(p)
  if (!whole) {
    const eur = Math.round((mine.reduce((sum, mm) => sum + mm, 0) / stock.long) * wholeEur * 100) / 100
    return { stock, shop, priceKey, wholeEur, from, whole, count: 0, lengths: mine, eur }
  }
  // Two short worktops come out of one whole: the first of them in the project pays it.
  const key = (top: WorktopParams) => top.over.join()
  const at = p.over.length > 0 ? all.findIndex((top) => key(top) === key(p)) : -1
  // While it is being changed the project still has it as it was.
  const tops = at < 0 ? [p] : all.map((top, index) => (index === at ? p : top))
  const together = tops.filter((top) => top === p || ((!back || ownsSplash(top)) && stockOf(top, back).same === same))
  const lengths = together.flatMap(lengthsOf)
  const count = together[0] === p ? wholeWorktops(lengths, stock.long) : 0
  return { stock, shop, priceKey, wholeEur, from, whole, count, lengths, eur: Math.round(count * wholeEur * 100) / 100 }
}

/** The price of a worktop and its splashback. `cabinets`: the project, where another worktop may come out of the same one. */
export function worktopCosts(p: WorktopParams, prices: PriceSettings, cabinets: readonly { typeId: string; params: Record<string, unknown> }[] = []): { top: WorktopCost; splash: WorktopCost | null } {
  const all = cabinets.flatMap((cabinet) => (isWorktopType(cabinet.typeId) ? [parseWorktopParams(cabinet.params)] : []))
  return { top: costOf(p, false, all, prices), splash: ownsSplash(p) ? costOf(p, true, all, prices) : null }
}

export const STRIP_PART_NAMES: Record<StripPart['kind'], [one: string, many: string]> = {
  in: ['вътрешен ъгъл', 'вътрешни ъгли'],
  out: ['външен ъгъл', 'външни ъгли'],
  cap: ['тапа', 'тапи'],
  capLeft: ['лява тапа', 'леви тапи'],
  capRight: ['дясна тапа', 'десни тапи'],
}

export type StripCost = {
  strip: ShopStrip
  /** Of a whole one. */
  wholeEur: number
  /** Whole ones are paid, not only the part that is used. */
  whole: boolean
  /** How many whole ones this worktop pays. 0: it comes out of what is left of another one's. */
  count: number
  /** All the lengths cut from them, those of the other worktops too. */
  lengths: number[]
  /** The strip itself, without the corners. */
  eur: number
  parts: { part: StripPart; count: number; eur: number }[]
  /** What the shop does not have for it. */
  missing: StripPart['kind'][]
}

/** The price of a worktop's water strip, null when it has none. `cabinets`: the project, where another one may come out of the same strip. */
export function stripCost(
  p: WorktopParams,
  prices: Pick<HardwareSettings, 'billWholeStrips' | 'shopPricesEur'>,
  cabinets: readonly { typeId: string; params: Record<string, unknown> }[] = [],
): StripCost | null {
  const own = Object.values(stripLengths(p))
  if (own.length === 0) return null
  const strip = shopStrip(p.stripId)
  const wholeEur = shopPrice(prices, stripPriceKey(strip), strip.eur)
  const all = cabinets.flatMap((cabinet) => (isWorktopType(cabinet.typeId) ? [parseWorktopParams(cabinet.params)] : []))
  const at = p.over.length > 0 ? all.findIndex((top) => top.over.join() === p.over.join()) : -1
  // While it is being changed the project still has it as it was.
  const tops = at < 0 ? [p] : all.map((top, index) => (index === at ? p : top))
  const together = tops.filter((top) => top === p || (top.stripId === strip.id && Object.keys(stripLengths(top)).length > 0))
  const whole = prices.billWholeStrips
  const lengths = whole ? together.flatMap((top) => Object.values(stripLengths(top))) : own
  const count = whole && together[0] === p ? wholeWorktops(lengths, strip.long) : 0
  const eur = whole ? count * wholeEur : (own.reduce((sum, mm) => sum + mm, 0) / strip.long) * wholeEur

  let corners = 0
  const needed: [StripPart['kind'], number][] = (['left', 'right'] as const).map((side) => {
    const end = p.stripEnds[side].at
    const along = side === 'left' ? p.stripLeft : p.stripRight
    if (p.stripBack && (along || end === 'turn')) corners++
    // Along the side its end at the front is seen, unless the strip of the next worktop goes on from it.
    const cap = along ? end !== 'on' : p.stripBack && end === 'open'
    return [side === 'left' ? 'capLeft' : 'capRight', Number(cap)]
  })
  needed.unshift(['in', corners])
  const parts: StripCost['parts'] = []
  const missing: StripPart['kind'][] = []
  for (const [kind, quantity] of needed) {
    if (quantity === 0) continue
    const part = stripPart(strip, kind)
    const same = parts.find((row) => row.part === part)
    if (same) same.count += quantity
    else if (part) parts.push({ part, count: quantity, eur: shopPrice(prices, stripPriceKey(part), part.eur) })
    else missing.push(kind)
  }
  return { strip, wholeEur, whole, count, lengths, eur: Math.round(eur * 100) / 100, parts, missing: [...new Set(missing.map((kind) => (kind === 'in' ? kind : 'cap')))] }
}

/** Everything that is paid for it, its corners and caps too. */
export function stripTotalEur(cost: StripCost): number {
  return cost.parts.reduce((sum, row) => sum + row.count * row.eur, cost.eur)
}

/** What is bought for the water strip. */
function stripLines(p: WorktopParams, cost: StripCost): { lines: HardwareItem[]; notes: string[] } {
  const { strip } = cost
  const own = Object.entries(stripLengths(p)) as [StripSide, number][]
  const where = own.map(([side, long]) => `${STRIP_NAMES[side]} ${formatMm(long)} мм`).join(', ')
  const name = `${stripTitle(strip)}, ${stripSize(strip)}`
  const lines: HardwareItem[] = []
  const notes = [`Водобран на плота: ${where}.`, ...stripBumps(p), ...cost.missing.map((kind) => `За този водобран в магазина няма ${STRIP_PART_NAMES[kind][0]}.`)]
  if (cost.whole && cost.count === 0) notes.push('Водобранът излиза от остатъка на другия.')
  else if (cost.whole)
    lines.push(
      pricedLine(
        { id: `water-strip-${strip.code}`, name: `${name} × ${formatMm(strip.long)} мм`, unitPriceEur: cost.wholeEur },
        cost.count,
        `${BALKAN_SOURCE}, код ${strip.code}; за ${cost.lengths.map(formatMm).join(' + ')} мм`,
      ),
    )
  else {
    const mm = own.reduce((sum, [, long]) => sum + long, 0)
    lines.push(pricedLine({ id: `water-strip-${strip.code}-${mm}`, name: `${name} × ${formatMm(mm)} мм`, unitPriceEur: cost.eur }, 1, `${BALKAN_SOURCE}, код ${strip.code}; ${where}`))
  }
  for (const { part, count, eur } of cost.parts)
    lines.push(pricedLine({ id: `water-strip-${part.kind}-${part.code}`, name: `Водобран: ${STRIP_PART_NAMES[part.kind][0]}, ${part.color}`, unitPriceEur: eur }, count, `${BALKAN_SOURCE}, код ${part.code}`))
  return { lines, notes }
}

function generateWorktop(raw: Record<string, unknown>, settings?: unknown, cabinets?: readonly { typeId: string; params: Record<string, unknown> }[]): CabinetGeneratorResult {
  const hardware = (settings as { hardware?: HardwareSettings } | undefined)?.hardware ?? DEFAULT_HARDWARE_SETTINGS
  const time = { ...DEFAULT_ASSEMBLY_TIME_SETTINGS, ...(settings as { assemblyTime?: AssemblyTimeSettings } | undefined)?.assemblyTime }
  const p = parseWorktopParams(raw)
  const cost = worktopCosts(p, hardware, cabinets)
  const lines: HardwareItem[] = []
  const notes: string[] = []
  const add = (id: string, word: 'Кухненски плот' | 'Гръб за кухня', own: { long: number; deep: number; mm: number }, decor: string, of: WorktopCost) => {
    const { stock, whole, count } = of
    const size = (from: typeof own) => `${formatMm(from.long)} × ${formatMm(from.deep)} × ${formatMm(from.mm)}`
    const bought = whole ? stock : own
    const tooDeep = word === 'Кухненски плот' && own.deep > stock.deep
    if (whole && count === 0) {
      notes.push(`${word}: ${size(own)} мм, излиза от остатъка на другия.`)
      return
    }
    const line = pricedLine(
      {
        id: `${id}${whole ? '-whole' : ''}-${bought.long}x${bought.deep}x${bought.mm}${of.priceKey ? `-${of.priceKey}` : ''}`,
        name: `${word} ${size(bought)} мм${decor}`,
        unitPriceEur: whole ? of.wholeEur : of.eur,
      },
      whole ? count : 1,
      whole ? `цял, за ${of.lengths.map(formatMm).join(' + ')} мм${tooDeep ? `; трябва да е дълбок ${formatMm(own.deep)} мм` : ''}` : undefined,
    )
    // No price yet: the lists say so, instead of counting it as free.
    if (!of.from) delete line.unitPriceEur
    lines.push(line)
  }
  // The shop is asked by the decor, so it is in the name.
  const top = worktopByFinishId(p.finishId)
  add('worktop', 'Кухненски плот', { long: p.width, deep: p.depth, mm: p.height }, top ? `, ${worktopBrand(top.kind)} ${decorTitle(top.decor)}, ${WORKTOP_KIND_NAMES[top.kind]}` : '', cost.top)
  if (cost.splash) {
    const panel = p.splashFinishId ? worktopByFinishId(p.splashFinishId) : top
    const { shop } = cost.splash
    const sides = panel && shop && shop.codes.length > 1 ? `${worktopBrand(panel.kind)} ${shop.codes.join(' / ')}, отпред ${decorTitle(panel.decor)}` : panel && `${worktopBrand(panel.kind)} ${decorTitle(panel.decor)}`
    add('splash', 'Гръб за кухня', { long: splashLength(p), deep: p.splashHeight, mm: splashThickness(p) }, sides ? `, ${sides}` : '', cost.splash)
  }
  const strip = stripCost(p, hardware, cabinets)
  if (strip) {
    const bought = stripLines(p, strip)
    lines.push(...bought.lines)
    notes.push(...bought.notes)
  }
  // The client buys the sink and the hob: only fitting them is counted.
  const steps = (['sink', 'hob'] as const).flatMap((kind): AssemblyStep[] => {
    const quantity = p.items.filter((item) => item.kind === kind).length
    const each = kind === 'sink' ? time.installSinkMinutes : time.installHobMinutes
    if (quantity === 0 || !(each > 0)) return []
    return [
      {
        id: `worktop-${kind}`,
        label: kind === 'sink' ? 'Слагане на мивката' : 'Слагане на котлоните',
        minutes: each * quantity,
        quantity,
        unitOne: 'бр.',
        unitMany: 'бр.',
        hint: 'изрязване на плота и слагане на място',
      },
    ]
  })
  const pieces = Object.keys(stripLengths(p)).length
  if (pieces > 0 && time.installStripMinutes > 0) {
    steps.push({ id: 'worktop-strip', label: 'Слагане на водобрана', minutes: time.installStripMinutes * pieces, quantity: pieces, unitOne: 'парче', unitMany: 'парчета', hint: 'рязане, ъгли и тапи' })
  }
  return {
    joinery: KITCHEN_BASE_JOINERY,
    labor: { ...emptyLabor(), assemblyMinutes: steps.reduce((sum, step) => sum + step.minutes, 0), assemblySteps: steps },
    hardware: lines,
    notes: [
      'Плотът се купува готов. Не влиза в разкроя.',
      ...(ownsSplash(p) ? ['Гърбът се купува готов. Не влиза в разкроя.'] : []),
      ...(p.splash && p.splashUp > 0 ? [`Гърбът започва ${formatMm(p.splashUp)} мм над този плот, на нивото на останалите.`] : []),
      ...(p.splash && p.splashBy ? ['Гърбът зад него е част от гърба на съседния плот.'] : []),
      ...notes,
      ...(ownsSplash(p)
        ? p.splashCuts.map((cut) => `Изрез в гърба: ${formatMm(cut.w)} × ${formatMm(cut.h)} мм, на ${formatMm(cut.x)} мм от левия му край и ${formatMm(cut.up)} мм ${p.splashUp > 0 ? 'от долния' : 'над плота'}.`)
        : []),
      ...p.items.map((item) => {
        const size = itemSize(item)
        return `${itemName(item)}: ${formatMm(size.w)} × ${formatMm(size.d)} мм, средата е на ${formatMm(item.at)} мм от левия край. Самата ${item.kind === 'sink' ? 'мивка не е в цената, само слагането' : 'плоча не е в цената, само слагането'}.`
      }),
    ],
    panels: [],
  }
}

export const worktopType: CabinetTypeDefinition = {
  id: WORKTOP_TYPE_ID,
  name: 'Кухненски плот',
  category: 'kitchen-base',
  description: 'Плот върху долните кухненски шкафове. Купува се готов.',
  defaultParams: { ...DEFAULT_WORKTOP_PARAMS },
  generate: generateWorktop,
}
