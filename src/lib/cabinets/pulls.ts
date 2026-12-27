import { createContext } from 'react'
import { balkanPull, BALKAN_SOURCE, type BalkanPull } from './balkanyug'

/**
 * A bow pull, the plain bar, or a handle from Balkan Yug (`by-` and its shop code). `none` leaves
 * the front without a handle.
 */
export type PullSku = 'none' | 'normal' | 'tara-96' | 'tara-160' | `by-${string}`

/** The Balkan Yug handle behind a `by-` choice. */
export function balkanOf(sku: string): BalkanPull | undefined {
  return sku.startsWith('by-') ? balkanPull(sku.slice(3)) : undefined
}

export function isBalkanSku(sku: string): sku is `by-${string}` {
  return /^by-\d{4,8}$/.test(sku)
}

export interface TaraPull {
  sku: 'tara-96' | 'tara-160'
  name: string
  /** Screw centres, mm. */
  c: number
  /** The other drilling this model accepts, mm. */
  c1: number
  /** Overall length, mm. */
  l: number
  /** How far the bow stands off the front, mm. */
  h: number
  /** Grip width, mm. */
  w: number
  /** Pieces in a pack, when the maker states it. */
  pack?: number
  color: string
}

export const TARA_PULLS: readonly TaraPull[] = [
  {
    sku: 'tara-96',
    name: 'Дръжка Тара 96/128',
    c: 96,
    c1: 128,
    l: 158,
    h: 26,
    w: 16,
    pack: 30,
    color: '06/07 — Хром/Инокс',
  },
  {
    sku: 'tara-160',
    name: 'Дръжка Тара 160/192',
    c: 160,
    c1: 192,
    l: 233,
    h: 26,
    w: 18,
    color: '06/07 — Хром/Инокс',
  },
]

export const PULL_CHOICES: readonly { sku: PullSku; name: string }[] = [
  { sku: 'normal', name: 'Обикновена дръжка' },
  { sku: 'tara-96', name: 'Дръжка Тара 96/128' },
  { sku: 'tara-160', name: 'Дръжка Тара 160/192' },
  { sku: 'none', name: 'Без дръжка' },
]

export function taraPull(sku: string): TaraPull | undefined {
  return TARA_PULLS.find((pull) => pull.sku === sku)
}

export function isTaraSku(sku: string): sku is 'tara-96' | 'tara-160' {
  return sku === 'tara-96' || sku === 'tara-160'
}

function knownSku(raw: unknown): raw is PullSku {
  return (
    raw === 'none' ||
    raw === 'tara-96' ||
    raw === 'tara-160' ||
    raw === 'normal' ||
    // A Balkan Yug handle the shop no longer sells stays: its last name and price are kept.
    (typeof raw === 'string' && isBalkanSku(raw))
  )
}

export function parsePullSku(raw: unknown): PullSku {
  return knownSku(raw) ? raw : 'normal'
}

export function parsePullOverrides(raw: unknown): Record<string, PullSku> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  const out: Record<string, PullSku> = {}
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!key) continue
    if (knownSku(value)) out[key] = value
  }
  return out
}

export function pullName(sku: PullSku): string {
  if (sku === 'none') return 'Без дръжка'
  if (sku === 'normal') return 'Обикновена дръжка'
  if (sku.startsWith('by-')) {
    const pull = balkanOf(sku)
    return pull ? `${pull.name}${pull.color && !pull.name.toLowerCase().includes(pull.color.toLowerCase()) ? ` · ${pull.color}` : ''}` : `Дръжка ${BALKAN_SOURCE} ${sku.slice(3)}`
  }
  return taraPull(sku)?.name ?? 'Дръжка Тара'
}

export function pullHardwareId(sku: Exclude<PullSku, 'none'>): string {
  if (sku === 'normal') return 'handle-normal'
  return `handle-${sku}`
}

/** Price of one handle: Balkan Yug's own price, or the workshop's for the others. */
export function pullPriceEur(sku: Exclude<PullSku, 'none'>, settings: { handleNormalEur: number; handleTaraEur: number; shopPricesEur?: Record<string, number> }): number {
  const balkan = balkanOf(sku)
  if (balkan) return settings.shopPricesEur?.[`balkan-${balkan.code}`] ?? balkan.priceEur
  return taraPull(sku) ? settings.handleTaraEur : settings.handleNormalEur
}

/** What the shop list says about a handle: drilling, size, colour, where from. */
export function pullDetail(sku: Exclude<PullSku, 'none'>): string | null {
  const balkan = balkanOf(sku)
  if (balkan) {
    const size = balkan.sizeMm ? (balkan.kind === 'knob' ? `ø ${balkan.sizeMm} мм` : `междуосие ${balkan.sizeMm} мм`) : ''
    return [`${BALKAN_SOURCE}, код ${balkan.code}`, size, balkan.color].filter(Boolean).join(', ')
  }
  const tara = taraPull(sku)
  return tara
    ? `отвор ${tara.c} или ${tara.c1} мм, дължина ${tara.l} мм, височина ${tara.h} мм, широчина ${tara.w} мм, ${tara.color}`
    : null
}

/** Whole length of a handle along the front, mm. */
export function pullLengthMm(sku: PullSku): number {
  if (sku === 'normal') return 128
  const balkan = balkanOf(sku)
  if (balkan) {
    if (balkan.kind === 'knob') return balkan.sizeMm ?? 30
    // A handle stands out past its holes; a profile is about as long as its holes are apart.
    const holes = balkan.sizeMm ?? 128
    return balkan.kind === 'profile' || balkan.kind === 'recessed' ? holes + 8 : holes + 26
  }
  return taraPull(sku)?.l ?? 158
}

/** Where the handle stands on a kitchen door, at the edge the hand reaches for. */
export type PullPlace = 'side-upright' | 'side-flat' | 'center-flat'

/** The place, and which edge of the door it is at: the top of base doors, the bottom of wall doors. */
export interface DoorPullPlace {
  place: PullPlace
  edge: 'top' | 'bottom'
}

export function pullPlaceChoices(typeId: string): { place: PullPlace; name: string }[] {
  const edge = pullEdge(typeId) === 'top' ? 'Горе' : 'Долу'
  return [
    { place: 'side-upright', name: `${edge} отстрани, вертикално` },
    { place: 'side-flat', name: `${edge} отстрани, хоризонтално` },
    { place: 'center-flat', name: `${edge} по средата, хоризонтално` },
  ]
}

export function parsePullPlace(raw: unknown): PullPlace | undefined {
  return raw === 'side-upright' || raw === 'side-flat' || raw === 'center-flat' ? raw : undefined
}

/** A kitchen column's box has its doors high up, so they are held at the bottom like a wall cabinet's. */
function pullEdge(typeId: string): 'top' | 'bottom' {
  return typeId === 'kitchen-wall' || typeId === 'box' ? 'bottom' : 'top'
}

/** Kitchen cabinets always have a place; any other keeps its handle halfway up unless it says otherwise. */
export function doorPullPlace(typeId: string, params: Record<string, unknown>): DoorPullPlace | undefined {
  // It opens downward, so it is held in the middle.
  if (typeId === 'dishwasher') return { place: 'center-flat', edge: 'top' }
  const kitchen = typeId === 'kitchen-base' || typeId === 'kitchen-wall'
  if (!kitchen && typeId !== 'box') return undefined
  const place = parsePullPlace(params.pullPlace) ?? (kitchen ? 'side-upright' : undefined)
  return place && { place, edge: pullEdge(typeId) }
}

/** Which pull a front wears. Missing context keeps the ordinary handle. */
export interface PullChoice {
  /** Where it stands on a hinged door. Missing: halfway up. */
  place?: DoorPullPlace
  skuFor(key: string): PullSku
  choose?: (key: string, sku: PullSku) => void
}

export const PullChoiceContext = createContext<PullChoice | null>(null)

export function pullChoiceFrom(
  params: Record<string, unknown>,
  choose?: (key: string, sku: PullSku) => void,
  typeId?: string,
): PullChoice {
  const overrides = parsePullOverrides(params.handleOverrides)
  const fallback: PullSku = params.includeHandles === false ? 'none' : parsePullSku(params.handleSku)
  return {
    place: typeId ? doorPullPlace(typeId, params) : undefined,
    skuFor(key) {
      return overrides[key] ?? fallback
    },
    choose,
  }
}
