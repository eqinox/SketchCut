import data from '@/data/balkanyug-kicks.json'
import { formatMm } from '../utils'
import { balkanFinish, balkanUrl, balkanThumbOf } from './balkanyug'

/** One height of a plinth: its own code and price. */
export type KickSize = { high: number; code: string; eur: number }

/** A ready plinth from Balkan Yug. `made`: aluminium all through, plastic with aluminium over it, or plastic. */
export type ShopKick = {
  id: string
  name: string
  color: string
  made: 'al' | 'cover' | 'pvc'
  /** One is sold this long. */
  long: number
  img: string
  page: string
  sizes: KickSize[]
  /** The shop no longer has it: it stays only where it is already chosen. */
  gone?: boolean
}

/** What goes with a plinth: a 90° corner, one that bends, an end cap, a joiner. */
export type KickPart = KickSize & { kind: 'corner' | 'bend' | 'cap' | 'join'; solid: boolean; color: string; name: string; page: string; gone?: boolean }

export const SHOP_KICKS = data.kicks as ShopKick[]
const PARTS = data.parts as KickPart[]

export const KICKS_SOURCE_URL: string = data.sourceUrl

/** Front to back, the same for all of them. */
export const KICK_THICK_MM = 13

/** Until another one is picked: the one of aluminium. */
export const DEFAULT_KICK_ID = '289-Мат'

export const KICK_MADE: { made: ShopKick['made']; label: string }[] = [
  { made: 'al', label: 'Алуминиеви' },
  { made: 'cover', label: 'ПВЦ с алуминиево покритие' },
  { made: 'pvc', label: 'ПВЦ' },
]

export function shopKick(id: string): ShopKick {
  return SHOP_KICKS.find((kick) => kick.id === id) ?? SHOP_KICKS.find((kick) => kick.id === DEFAULT_KICK_ID) ?? SHOP_KICKS[0]!
}

/** „Ал. цокъл гладък, Мат“: the colour is not in every name. */
export function kickTitle(kick: ShopKick): string {
  return kick.name.toLowerCase().includes(kick.color.toLowerCase()) ? kick.name : `${kick.name}, ${kick.color}`
}

export const kickThumb = (kick: ShopKick) => balkanThumbOf(kick.img)
export const kickUrl = (kick: ShopKick) => balkanUrl(kick)

/** The height for these legs: the same, or the next higher one, which is cut down. The highest when none is high enough. */
export function sizeFor<T extends KickSize>(sizes: T[], high: number): T | undefined {
  const byHeight = [...sizes].sort((a, b) => a.high - b.high)
  return byHeight.find((size) => size.high >= high - 1) ?? byHeight.at(-1)
}

/** The corner, cap or joiner of a plinth in its colour. Undefined: the shop has none. */
export function kickPart(kick: ShopKick, kind: KickPart['kind'], high: number): KickPart | undefined {
  // What goes with „Мат“ is called „Алуминий“.
  const color = kick.made === 'al' && kick.color === 'Мат' ? 'Алуминий' : kick.color
  const mine = PARTS.filter((part) => part.kind === kind && part.solid === (kick.made === 'al') && part.color === color && part.high >= high)
  return sizeFor(mine.filter((part) => !part.gone), high) ?? sizeFor(mine, high)
}

/** How it looks in the 3D. */
export function kickPaint(kick: ShopKick): { color: string; metal: boolean } {
  return { color: balkanFinish(kick.color).color, metal: kick.made !== 'pvc' }
}

export const kickSizes = (kick: ShopKick) => kick.sizes.map((size) => formatMm(size.high)).join(' / ')
