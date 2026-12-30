import data from '@/data/balkanyug-strips.json'
import { formatMm } from '../utils'
import { balkanFinish, balkanThumbOf, balkanUrl } from './balkanyug'

/** Its cross-section: a board, hollow like a quarter of a pipe, straight at 45°, or bent like an S. */
export type StripShape = 'flat' | 'cove' | 'slant' | 's'

/** An inside or outside corner, or an end cap. Some have a left and a right cap of their own. */
export type StripPart = { kind: 'in' | 'out' | 'cap' | 'capLeft' | 'capRight'; color: string; code: string; eur: number; page: string }

/** A ready water strip from Balkan Yug. `made`: aluminium all through, plastic with aluminium over it, or plastic. */
export type ShopStrip = {
  id: string
  name: string
  color: string
  made: 'al' | 'cover' | 'pvc'
  shape: StripShape
  /** From the wall forward, on the worktop. */
  deep: number
  /** Up from the worktop. */
  high: number
  /** One is sold this long. */
  long: number
  code: string
  eur: number
  img: string
  page: string
  parts: StripPart[]
  /** The shop no longer has it: it stays only where it is already chosen. */
  gone?: boolean
}

export const SHOP_STRIPS = data.strips as ShopStrip[]

export const STRIPS_SOURCE_URL: string = data.sourceUrl

/** Until another one is picked: the flat one of aluminium. */
export const DEFAULT_STRIP_ID = '3150-Матхром'

export const STRIP_SHAPES: { shape: StripShape; label: string }[] = [
  { shape: 'flat', label: 'Плоски' },
  { shape: 'cove', label: 'Заоблени' },
  { shape: 'slant', label: 'Прави под 45°' },
  { shape: 's', label: 'S-образни' },
]

export const STRIP_MADE: Record<ShopStrip['made'], string> = { al: 'алуминий', cover: 'ПВЦ с ал. покритие', pvc: 'ПВЦ' }

export function shopStrip(id: string): ShopStrip {
  return SHOP_STRIPS.find((strip) => strip.id === id) ?? SHOP_STRIPS.find((strip) => strip.id === DEFAULT_STRIP_ID) ?? SHOP_STRIPS[0]!
}

export const stripTitle = (strip: ShopStrip) => `${strip.name}, ${strip.color}`
export const stripSize = (strip: ShopStrip) => `${formatMm(strip.deep)} × ${formatMm(strip.high)} мм`
export const stripThumb = (strip: ShopStrip) => balkanThumbOf(strip.img)
export const stripUrl = (strip: ShopStrip) => balkanUrl(strip)

/** By this its price is kept in a client's link. Not by the code: the shop has one code on two different things. */
export const stripPriceKey = (item: { page: string }) => `balkan-${/^\d+/.exec(item.page)?.[0] ?? item.page}`

/** The corner or the cap that goes with it. Undefined: the shop has none. */
export function stripPart(strip: ShopStrip, kind: StripPart['kind']): StripPart | undefined {
  const find = (own: StripPart['kind']) => strip.parts.find((part) => part.kind === own)
  return find(kind) ?? (kind === 'capLeft' || kind === 'capRight' ? find('cap') : undefined)
}

/** How it looks in the 3D: plastic in a metal's colour shines like it. */
export function stripPaint(strip: ShopStrip): { color: string; metal: boolean } {
  const { color, metalness } = balkanFinish(strip.color)
  return { color, metal: strip.made !== 'pvc' ? !/бял/i.test(strip.color) : metalness === 1 }
}

/** Round its cross-section: how far from the wall and how far up from the worktop. */
export function stripProfile({ shape, deep, high }: Pick<ShopStrip, 'shape' | 'deep' | 'high'>): [out: number, up: number][] {
  if (shape === 'flat') return [[0, 0], [deep, 0], [deep, high - 4], [deep - 1.2, high - 1.2], [deep - 4, high], [0, high]]
  if (shape === 'slant') return [[0, 0], [deep, 0], [deep, 1], [1, high], [0, high]]
  if (shape === 's') return ([[0, 0], [1, 0], [0.88, 0.08], [0.64, 0.17], [0.42, 0.8], [0.32, 0.93], [0.12, 1], [0, 1]] as const).map(([out, up]) => [out * deep, up * high])
  const STEPS = 10
  const hollow = Array.from({ length: STEPS + 1 }, (_, i): [number, number] => {
    const angle = (i / STEPS) * (Math.PI / 2)
    return [deep - (deep - 1) * Math.sin(angle), high - (high - 1) * Math.cos(angle)]
  })
  return [[0, 0], [deep, 0], ...hollow, [0, high]]
}

/** For a client's link sent when the strip still went by the metre: the same price as then, its corners and caps free. */
export function pricesByMetre(eurPerM: number): Record<string, number> {
  return Object.fromEntries(
    SHOP_STRIPS.flatMap((strip) => [...strip.parts.map((part) => [stripPriceKey(part), 0] as const), [stripPriceKey(strip), (eurPerM * strip.long) / 1000] as const]),
  )
}
