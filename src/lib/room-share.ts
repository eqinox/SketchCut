import { parseBoardFinishes, type BoardFinish } from '@/lib/board-finishes'
import { isCombinationType, parseCombination } from '@/lib/cabinets/compose'
import { clientTotalEur } from '@/lib/cabinets/estimate'
import { pricesByMetre } from '@/lib/cabinets/strip-stock'
import { loadPublicShare, savePublicShare } from '@/lib/firebase'
import { parseRoomPlan, type RoomPlan } from '@/lib/room'
import { generateId } from '@/lib/utils'
import { parseAssemblyTimeSettings, type AssemblyTimeSettings } from '@/lib/assembly-time'
import { normalizeSheet } from '@/lib/cabinets/materials'
import { parseHardwareSettings, type HardwareSettings } from '@/lib/settings'
import { usedShopPrices } from '@/lib/shop-prices'
import { clientNote, parseShoppingList, type ShoppingList } from '@/lib/shopping-list'
import { parseOffer, type Offer } from '@/lib/offer'
import type { CabinetInstance, Sheet } from '@/types'

export type SharedCabinet = {
  id: string
  typeId: string
  name: string
  params: Record<string, unknown>
  /** How many of this cabinet the order has, for the price. */
  quantity?: number
}

/** What the person who opens the link may see. Chosen when the link is made. */
export type ClientOptions = {
  /** The whole price, and how it changes with the colour and the handles. */
  showPrice: boolean
  /** The price of one board, next to each colour. */
  showBoardPrice: boolean
  /** The shopping list with its prices, as the workshop sees it. */
  showShoppingList?: boolean
  /** An offer: materials, deposit, work, total and lead time. */
  showOffer?: boolean
  /** Each cabinet's price, written over it in the 3D room. */
  showCabinetPrices?: boolean
  /** The final price goes up to a whole 10 €. Missing in older links: they keep the price the client has seen. */
  roundTotal?: boolean
}

export const NO_CLIENT_PRICES: ClientOptions = { showPrice: false, showBoardPrice: false, showShoppingList: false, showOffer: false, showCabinetPrices: false }

/** What the price is worked out from. Sent with the link only when a price is shown. */
export type SharePricing = {
  sheets: Sheet[]
  /** Missing when only the board price is shown. */
  hardware?: HardwareSettings
  assemblyTime?: AssemblyTimeSettings
  dailyRateEur?: number
}

export type RoomShare = {
  /** Who made the link: the client's choice is sent to them. Missing in the preview. */
  ownerId?: string
  /** The link's own id. Missing in the preview. */
  id?: string
  room: RoomPlan
  cabinets: SharedCabinet[]
  finishes: BoardFinish[]
  client: ClientOptions
  pricing?: SharePricing
  /** The shopping list as it was when the link was made, with prices. Only when the client may see it. */
  shopping?: ShoppingList
  /** The offer as it was when the link was made. Only when the client may see it. */
  offer?: Offer
}

/** The workshop's prices, for a link that shows the client a price. */
export type OwnerPricing = {
  sheets: Sheet[]
  hardware: HardwareSettings
  assemblyTime: AssemblyTimeSettings
  dailyRateEur: number
  /** Makes the whole project's shopping list with prices, the same as „Списък за пазаруване“. */
  shoppingList?: () => ShoppingList
  /** Makes the offer for the whole project: total, deposit, work and lead time. */
  offer?: () => Offer | null
}

const SHARE_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const MAX_BYTES = 900_000

export function shareIdFromLocation(): string | null {
  const match = /^#view=([0-9a-f-]{36})$/i.exec(window.location.hash)
  return match && SHARE_ID.test(match[1]) ? match[1] : null
}

const PREVIEW_KEY = 'sketchcut:client-preview'

/** `#preview`: the client view of this browser's own room, before any link is made. */
export function isPreviewLocation(): boolean {
  return window.location.hash === '#preview'
}

/** Keeps the room for the client preview in this browser and gives its address. */
export function savePreview(share: RoomShare): string {
  window.localStorage.setItem(PREVIEW_KEY, JSON.stringify(withoutPhotosIfBig(share)))
  return `${window.location.origin}${window.location.pathname}#preview`
}

export function loadPreview(): RoomShare | null {
  try {
    const raw = window.localStorage.getItem(PREVIEW_KEY)
    return raw ? parseRoomShare(JSON.parse(raw)) : null
  } catch {
    return null
  }
}

function withoutPhotosIfBig(share: RoomShare): RoomShare {
  return encodedBytes(share) > 3_000_000 ? withoutPhotos(share) : share
}

export function shareUrl(id: string): string {
  return `${window.location.origin}${window.location.pathname}#view=${id}`
}

export function buildRoomShare(
  room: RoomPlan,
  cabinets: CabinetInstance[],
  finishes: BoardFinish[],
  client: ClientOptions = NO_CLIENT_PRICES,
  owner?: OwnerPricing | null,
): RoomShare {
  const placed = new Set(room.pieces.map((piece) => piece.cabinetId))
  const needed = new Set<string>()
  for (const cabinet of cabinets) {
    if (!placed.has(cabinet.id)) continue
    needed.add(cabinet.id)
    if (!isCombinationType(cabinet.typeId)) continue
    const group = parseCombination(cabinet.params)
    if (!group) continue
    needed.add(group.hostId)
    for (const member of group.members) needed.add(member.cabinetId)
  }
  const kept = cabinets.filter((cabinet) => needed.has(cabinet.id))
  const finishIds = new Set<string>()
  for (const cabinet of kept) {
    for (const key of ['carcassFinishId', 'frontFinishId', 'backFinishId', 'finishId', 'splashFinishId']) {
      const id = cabinet.params[key]
      if (typeof id === 'string') finishIds.add(id)
    }
    const pieces = cabinet.params.pieceFinishes
    if (pieces && typeof pieces === 'object' && !Array.isArray(pieces)) {
      for (const id of Object.values(pieces as Record<string, unknown>)) {
        if (typeof id === 'string') finishIds.add(id)
      }
    }
  }
  let pricing: SharePricing | undefined
  if (owner && (client.showPrice || client.showBoardPrice || client.showCabinetPrices)) {
    pricing = { sheets: owner.sheets.map((sheet) => ({ ...sheet })) }
    if (client.showPrice || client.showCabinetPrices) {
      pricing.hardware = {
        ...owner.hardware,
        shopPricesEur: usedShopPrices(kept, owner.hardware),
        // Only the colours, not their photos: the link stays small.
        boardFinishes: owner.hardware.boardFinishes.map((finish) => ({
          id: finish.id,
          name: finish.name,
          color: finish.color,
          sheetPriceEur: finish.sheetPriceEur,
        })),
      }
      pricing.assemblyTime = owner.assemblyTime
      pricing.dailyRateEur = owner.dailyRateEur
    }
  }
  return {
    room: parseRoomPlan(room),
    cabinets: kept.map((cabinet) => ({
      id: cabinet.id,
      typeId: cabinet.typeId,
      name: cabinet.name,
      params: {
        ...(JSON.parse(JSON.stringify(cabinet.params)) as Record<string, unknown>),
        // The workshop's kind of hinge goes with the link, so the client sees what the project has.
        ...(owner && cabinet.params.hingeKind === undefined ? { hingeKind: owner.hardware.useNormalHinge ? 'normal' : 'soft' } : {}),
      },
      quantity: Math.max(1, Math.round(cabinet.quantity || 1)),
    })),
    finishes: parseBoardFinishes(finishes.filter((finish) => finishIds.has(finish.id))),
    client: { ...client, roundTotal: true },
    pricing,
    ...(client.showShoppingList && owner?.shoppingList ? { shopping: forClient(owner.shoppingList()) } : {}),
    ...offerFor(client, owner),
  }
}

function offerFor(client: ClientOptions, owner?: OwnerPricing | null): { offer?: Offer } {
  if (!client.showOffer || !owner?.offer) return {}
  const offer = owner.offer()
  return offer ? { offer: { ...offer, totalEur: clientTotalEur(offer.totalEur), shopping: forClient(offer.shopping) } } : {}
}

/** The client's copy of the list: no workshop notes (reserves, sizes, where it goes), only a mirror's edge. */
function forClient(list: ShoppingList): ShoppingList {
  return {
    ...list,
    sections: list.sections.map((section) => ({
      ...section,
      // The client sees the thing, how many and its price; the notes are the workshop's.
      rows: section.rows.map((row) => ({ ...row, note: clientNote(row) })),
    })),
  }
}

function withoutPhotos(share: RoomShare): RoomShare {
  return {
    ...share,
    finishes: share.finishes.map((finish) => ({
      id: finish.id,
      name: finish.name,
      color: finish.color,
      sheetPriceEur: finish.sheetPriceEur,
    })),
  }
}

function encodedBytes(value: unknown): number {
  return new TextEncoder().encode(JSON.stringify(value)).length
}

export async function publishRoomShare(
  ownerId: string,
  share: RoomShare,
  /** The saved project it is made from: the client's choice comes back to it. */
  projectId?: string | null,
): Promise<{ id: string; url: string; droppedPhotos: boolean }> {
  if (share.cabinets.length === 0) throw new Error('Няма мебел за линка.')
  let body = share
  let droppedPhotos = false
  if (encodedBytes(body) > MAX_BYTES) {
    body = withoutPhotos(share)
    droppedPhotos = true
  }
  if (encodedBytes(body) > 1_000_000) {
    throw new Error('Стаята е твърде голяма за един линк.')
  }
  const id = generateId()
  // JSON drops empty (undefined) fields, which the database does not take.
  const plain = JSON.parse(
    JSON.stringify({
      room: body.room,
      cabinets: body.cabinets,
      finishes: body.finishes,
      client: body.client,
      ...(body.pricing ? { pricing: body.pricing } : {}),
      ...(body.shopping ? { shopping: body.shopping } : {}),
      ...(body.offer ? { offer: body.offer } : {}),
    }),
  ) as Record<string, unknown>
  await savePublicShare(ownerId, id, { ownerId, ...plain, ...(projectId ? { projectId } : {}), createdAt: Date.now() })
  return { id, url: shareUrl(id), droppedPhotos }
}

function parseCabinets(raw: unknown): SharedCabinet[] {
  if (!Array.isArray(raw)) return []
  const out: SharedCabinet[] = []
  for (const item of raw.slice(0, 40)) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue
    const row = item as Record<string, unknown>
    if (typeof row.id !== 'string' || typeof row.typeId !== 'string') continue
    if (!row.params || typeof row.params !== 'object' || Array.isArray(row.params)) continue
    out.push({
      id: row.id.slice(0, 80),
      typeId: row.typeId.slice(0, 40),
      name: typeof row.name === 'string' && row.name.trim() ? row.name.trim().slice(0, 80) : 'Шкаф',
      params: row.params as Record<string, unknown>,
      quantity:
        typeof row.quantity === 'number' && Number.isFinite(row.quantity)
          ? Math.max(1, Math.min(999, Math.round(row.quantity)))
          : 1,
    })
  }
  return out
}

function parseClientOptions(raw: unknown): ClientOptions {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { ...NO_CLIENT_PRICES }
  const row = raw as Record<string, unknown>
  return {
    showPrice: row.showPrice === true,
    showBoardPrice: row.showBoardPrice === true,
    showShoppingList: row.showShoppingList === true,
    showOffer: row.showOffer === true,
    showCabinetPrices: row.showCabinetPrices === true,
    roundTotal: row.roundTotal === true,
  }
}

function parsePricing(raw: unknown): SharePricing | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined
  const row = raw as Record<string, unknown>
  const sheets = Array.isArray(row.sheets)
    ? row.sheets.flatMap((item): Sheet[] => {
        if (!item || typeof item !== 'object' || Array.isArray(item)) return []
        const sheet = item as Partial<Sheet>
        if (typeof sheet.width !== 'number' || typeof sheet.height !== 'number') return []
        return [normalizeSheet({ ...(sheet as Sheet), id: typeof sheet.id === 'string' ? sheet.id : generateId() })]
      })
    : []
  const out: SharePricing = { sheets }
  if (row.hardware && typeof row.hardware === 'object') {
    // A link sent before whole worktops were counted keeps the price the client has seen.
    const sent = row.hardware as Record<string, unknown>
    // The water strip went by the metre then.
    const strips = 'billWholeStrips' in sent ? {} : pricesByMetre(typeof sent.waterStripEurPerM === 'number' ? sent.waterStripEurPerM : 0)
    out.hardware = parseHardwareSettings({ billWholeWorktops: false, billWholeSplashes: false, billWholeStrips: false, ...sent, shopPricesEur: { ...strips, ...(sent.shopPricesEur as object | undefined) } })
    // The same for fitting the sink, the hob and the strip: older links did not count it.
    out.assemblyTime = parseAssemblyTimeSettings({ installSinkMinutes: 0, installHobMinutes: 0, installStripMinutes: 0, ...(row.assemblyTime as object | undefined) })
    out.dailyRateEur = typeof row.dailyRateEur === 'number' && Number.isFinite(row.dailyRateEur) ? row.dailyRateEur : 0
  }
  return out
}

export function parseRoomShare(raw: unknown): RoomShare | null {
  if (!raw || typeof raw !== 'object') return null
  const row = raw as Record<string, unknown>
  const cabinets = parseCabinets(row.cabinets)
  if (cabinets.length === 0) return null
  const client = parseClientOptions(row.client)
  return {
    ...(typeof row.ownerId === 'string' && row.ownerId ? { ownerId: row.ownerId } : {}),
    room: parseRoomPlan(row.room),
    cabinets,
    finishes: parseBoardFinishes(row.finishes),
    client,
    pricing: client.showPrice || client.showBoardPrice || client.showCabinetPrices ? parsePricing(row.pricing) : undefined,
    shopping: client.showShoppingList ? parseShoppingList(row.shopping) : undefined,
    offer: client.showOffer ? parseOffer(row.offer) : undefined,
  }
}

export function asCabinetInstances(share: RoomShare): CabinetInstance[] {
  return share.cabinets.map((cabinet) => ({
    id: cabinet.id,
    typeId: cabinet.typeId,
    name: cabinet.name,
    quantity: cabinet.quantity ?? 1,
    params: cabinet.params,
    partIds: [],
  }))
}

export async function fetchRoomShare(id: string): Promise<RoomShare | null> {
  if (!SHARE_ID.test(id)) return null
  const raw = await loadPublicShare(id)
  if (!raw) return null
  const share = parseRoomShare(raw)
  return share ? { ...share, id } : null
}
