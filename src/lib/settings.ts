import { parseBoardFinishes, type BoardFinish } from './board-finishes'
import { withShopBoards } from './kronospan-color'
import {
  DEFAULT_SLIDING_CAP_SKUS,
  DEFAULT_SLIDING_HANDLE_SKUS,
  DEFAULT_SLIDING_LINKS,
  DEFAULT_SLIDING_LOWER_TRACK_EUR,
  DEFAULT_SLIDING_MVP005_KIT_EUR,
  DEFAULT_SLIDING_SOFT_CLOSE_EUR,
  DEFAULT_SLIDING_UPPER_TRACK_EUR,
  parseSlidingLinks,
  parseSlidingSkuList,
  parseSlidingTrackPrices,
  type SlidingHardwareLinks,
  type SlidingProfileSku,
  type SlidingTrackColor,
} from './sliding-hardware'

export type SlideKind = 'roller' | 'soft-full' | 'soft-partial'

export type PriceByLength = Record<string, number>

export type { SlidingHardwareLinks, SlidingProfileSku, SlidingTrackColor }
export type { BoardFinish }

export interface HardwareSettings {
  hingeSoftCloseEur: number
  /** Kitchen worktop, per metre of length. 0: not set yet. */
  worktopEurPerM: number
  /** Kitchen splashback, per metre of length. 0: not set yet. */
  splashEurPerM: number
  /** The price of a worktop is for whole ones, as they are bought. Off: only for the part that is used. */
  billWholeWorktops: boolean
  /** The same for the splashback. */
  billWholeSplashes: boolean
  /** His own price for a whole one, in place of the shop's. By the shop's number, or by the decor's id. */
  worktopPricesEur: PriceByLength
  /** The plinth is paid by whole ones, as it is sold. Off: only for the part that is used. */
  billWholeKicks: boolean
  /**
   * Only in a client's link: what the shops asked when it was sent, by `balkan-` and the code or `gstroy-` and the id.
   * The prices in the app change every week, the client's price must not.
   */
  shopPricesEur: PriceByLength
  /** The kitchen's base cabinets from the ready ones: from the floor to their top, with the legs, without the worktop. */
  kitchenBaseHeightMm: number
  /** Their sides, without the door. */
  kitchenBaseDepthMm: number
  /** The clear height between the worktop and the wall cabinets. */
  kitchenSplashMm: number
  /** The kitchen's wall cabinets from the ready ones. */
  kitchenWallHeightMm: number
  kitchenWallDepthMm: number
  hingeNormalEur: number
  useNormalHinge: boolean
  /** The days of the week the workshop works on the order, Monday 0 … Sunday 6. For the offer's lead time. */
  workDays: number[]

  /** Small screws (4×16, 4×20, 3.5×16, 3.5×20), EUR per 1000. */
  smallScrew1000PackEur: number

  screw5x60_500PackEur: number
  shelfPinEur: number
  /** Ordinary cabinet handle, EUR each. */
  handleNormalEur: number
  /** Tara bow pull, EUR each. Both sizes share this price. */
  handleTaraEur: number
  /** @deprecated Whole-bar D1L SKUs in slidingHandleSkus. Kept for old records. */
  slidingHandleEurPerM: number
  /** @deprecated Whole-bar D2 SKUs in slidingCapSkus. Kept for old records. */
  slidingCapEurPerM: number
  /** Upper 3 m track, EUR per bar, by color. */
  slidingUpperTrackEur: Record<SlidingTrackColor, number>
  /** Lower 3 m track, EUR per bar, by color. */
  slidingLowerTrackEur: Record<SlidingTrackColor, number>
  /** MVP-005 roller kit (2 upper + 2 lower) for one sliding door. */
  slidingMvp005KitEur: number
  /** Soft-close damper for MVP-005, EUR each. */
  slidingSoftCloseEur: number
  /** D1L handle profiles — charge the whole bar. */
  slidingHandleSkus: SlidingProfileSku[]
  /** D2 cap profiles for 18 mm — charge the whole bar. */
  slidingCapSkus: SlidingProfileSku[]
  slidingLinks: SlidingHardwareLinks
  /** Clothes hanging rail, EUR per metre. */
  clothesRailEurPerM: number
  /** Bought slat base for a bed, EUR each. A 200×160 cm frame is 120. */
  bedSlatFrameEur: number
  /** 3 mm mirror glass, EUR per square metre. */
  mirrorEurPerM2: number
  /** Polished mirror edge, EUR per metre of the perimeter. */
  mirrorEdgeEurPerM: number
  /** One bottle of silicone per fitted mirror. */
  mirrorSiliconeEur: number
  /** LED strip behind a lit mirror, EUR per metre. */
  ledStripEurPerM: number
  /** Aluminium channel with its cover for the LED strip under wall cabinets, EUR per metre. 0: not set yet. */
  ledProfileEurPerM: number
  /** Water strip on the worktop along the wall, EUR per metre. 0: not set yet. */
  waterStripEurPerM: number
  /** Power supply for the LED strip, EUR each. */
  ledDriverEur: number
  /** Switch for the mirror light, EUR each. */
  ledSwitchEur: number
  /** Mattress lift mechanism for a bed, EUR each. */
  bedLiftMechanismEur: number
  /** Pull-out bottle rack for a 160 mm kitchen cabinet, EUR each. 0: not set yet. */
  bottlePulloutEur: number

  edgeMm2Eur: number
  edgeMm05Eur: number

  /**
   * When true, board cost is whole bought sheets (3.5 used → 4 × sheet price).
   * When false, only the consumed area fraction is billed.
   */
  billWholeSheets: boolean

  /** Chipboard (ПДЧ) price per sheet, EUR. Used when a cabinet has no decor of its own. */
  chipboardPriceEur: number

  /** Named decors. Each one is its own sheet and its own price. */
  boardFinishes: BoardFinish[]

  /** Hardboard (фазер) price per sheet, EUR. */
  hardboardPriceEur: number

  /**
   * When true, hardboard cost is whole bought sheets (3.5 used → 4 × sheet price).
   * When false, only the consumed area fraction is billed.
   */
  billWholeHardboardSheets: boolean

  /** Drop cutting and machine-edging labor; assembly stays. */
  skipCuttingEdgingLabor: boolean

  /**
   * Drop chipboard, hardboard and edge-banding cost, plus cutting/edging labor.
   * Assembly and fittings stay.
   */
  skipBoardAndEdgeCost: boolean

  /**
   * Overlay doors and drawer fronts are bought ready-made: gaps only, not nested,
   * no cut/edge labor, no remnant/router work. Hinge hang and fitting the front stay.
   * Per-cabinet `externalDoors` still applies when this is off.
   */
  externalDoors: boolean

  /** Unit prices by runner length in mm, e.g. { "500": 1.82 }. */
  slideRollerEur: PriceByLength
  slideSoftFullEur: PriceByLength
  slideSoftPartialEur: PriceByLength
}

export const DEFAULT_SLIDE_ROLLER_EUR: PriceByLength = {
  '250': 1.07,
  '300': 1.23,
  '350': 1.41,
  '400': 1.53,
  '450': 1.69,
  '500': 1.82,
  '550': 1.97,
  '600': 2.15,
}

export const DEFAULT_SLIDE_SOFT_FULL_EUR: PriceByLength = {
  '300': 15.6,
  '350': 15.6,
  '400': 16.16,
  '450': 16.57,
  '500': 16.97,
  '550': 18.05,
}

export const DEFAULT_SLIDE_SOFT_PARTIAL_EUR: PriceByLength = {
  '300': 10.96,
  '350': 10.96,
  '400': 11.23,
  '450': 11.53,
  '500': 11.71,
  '550': 12.58,
}

export const DEFAULT_HARDWARE_SETTINGS: HardwareSettings = {
  hingeSoftCloseEur: 0.7,
  worktopEurPerM: 0,
  splashEurPerM: 0,
  billWholeWorktops: true,
  billWholeSplashes: true,
  worktopPricesEur: {},
  billWholeKicks: true,
  shopPricesEur: {},
  kitchenBaseHeightMm: 820,
  kitchenBaseDepthMm: 560,
  kitchenSplashMm: 600,
  kitchenWallHeightMm: 900,
  kitchenWallDepthMm: 330,
  hingeNormalEur: 0.2,
  useNormalHinge: false,
  // Saturdays and Sundays: the work is done at weekends.
  workDays: [5, 6],
  smallScrew1000PackEur: 5,
  screw5x60_500PackEur: 13,
  shelfPinEur: 0.05,
  handleNormalEur: 1,
  handleTaraEur: 4.5,
  slidingHandleEurPerM: 0,
  slidingCapEurPerM: 0,
  slidingUpperTrackEur: { ...DEFAULT_SLIDING_UPPER_TRACK_EUR },
  slidingLowerTrackEur: { ...DEFAULT_SLIDING_LOWER_TRACK_EUR },
  slidingMvp005KitEur: DEFAULT_SLIDING_MVP005_KIT_EUR,
  slidingSoftCloseEur: DEFAULT_SLIDING_SOFT_CLOSE_EUR,
  slidingHandleSkus: DEFAULT_SLIDING_HANDLE_SKUS.map((sku) => ({ ...sku })),
  slidingCapSkus: DEFAULT_SLIDING_CAP_SKUS.map((sku) => ({ ...sku })),
  slidingLinks: { ...DEFAULT_SLIDING_LINKS },
  clothesRailEurPerM: 1,
  bedSlatFrameEur: 120,
  mirrorEurPerM2: 38.4,
  mirrorEdgeEurPerM: 1.79,
  mirrorSiliconeEur: 5,
  ledStripEurPerM: 6,
  ledProfileEurPerM: 0,
  waterStripEurPerM: 0,
  ledDriverEur: 12,
  ledSwitchEur: 8,
  bedLiftMechanismEur: 25,
  bottlePulloutEur: 0,
  edgeMm2Eur: 0.7,
  edgeMm05Eur: 0.35,
  billWholeSheets: true,
  chipboardPriceEur: 86,
  boardFinishes: [],
  hardboardPriceEur: 20,
  billWholeHardboardSheets: true,
  skipCuttingEdgingLabor: false,
  skipBoardAndEdgeCost: false,
  externalDoors: false,
  slideRollerEur: { ...DEFAULT_SLIDE_ROLLER_EUR },
  slideSoftFullEur: { ...DEFAULT_SLIDE_SOFT_FULL_EUR },
  slideSoftPartialEur: { ...DEFAULT_SLIDE_SOFT_PARTIAL_EUR },
}

const SETTINGS_KEY = 'sketchcut-hardware-settings'

function num(src: Record<string, unknown>, key: string, fallback: number): number {
  const v = src[key]
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : fallback
}

function flag(src: Record<string, unknown>, key: string, fallback: boolean): boolean {
  return typeof src[key] === 'boolean' ? (src[key] as boolean) : fallback
}

/** Cutting + machine edging minutes are omitted from the bill. */
export function omitsCuttingEdgingLabor(s: HardwareSettings): boolean {
  return s.skipCuttingEdgingLabor || s.skipBoardAndEdgeCost
}

function mergePriceMap(defaults: PriceByLength, raw: unknown): PriceByLength {
  const out: PriceByLength = { ...defaults }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof value === 'number' && Number.isFinite(value) && value >= 0) out[key] = value
  }
  return out
}

/** A saved price that is one of the old built-in ones gives way to the current one. */
function newerPrice(saved: number, old: number[], current: number): number {
  return old.includes(saved) ? current : saved
}

/** Work days as saved; any day out of 0–6 is dropped, and none at all keeps the usual ones. */
function parseWorkDays(raw: unknown, fallback: number[]): number[] {
  if (!Array.isArray(raw)) return [...fallback]
  const days = [...new Set(raw.filter((day): day is number => Number.isInteger(day) && day >= 0 && day <= 6))].sort()
  return days.length > 0 ? days : [...fallback]
}

export type WorktopBilling = Pick<HardwareSettings, 'billWholeWorktops' | 'billWholeSplashes' | 'billWholeKicks' | 'worktopPricesEur'>

/** A shop's price: today's, or in a client's link the one from the day it was sent. */
export function shopPrice<T extends number | null>(settings: Partial<Pick<HardwareSettings, 'shopPricesEur'>>, key: string, now: T): number | T {
  return settings.shopPricesEur?.[key] ?? now
}

export type KitchenSizes = Pick<HardwareSettings, 'kitchenBaseHeightMm' | 'kitchenBaseDepthMm' | 'kitchenSplashMm' | 'kitchenWallHeightMm' | 'kitchenWallDepthMm'>

const KITCHEN_LIMITS: Record<keyof KitchenSizes, [least: number, most: number]> = {
  kitchenBaseHeightMm: [500, 1200],
  kitchenBaseDepthMm: [300, 800],
  kitchenSplashMm: [300, 1000],
  kitchenWallHeightMm: [300, 1500],
  kitchenWallDepthMm: [200, 600],
}

export function clampKitchenSize(key: keyof KitchenSizes, mm: number): number {
  const [least, most] = KITCHEN_LIMITS[key]
  return Math.max(least, Math.min(most, Math.round(mm)))
}

export function kitchenSizes(settings: KitchenSizes): KitchenSizes {
  const { kitchenBaseHeightMm, kitchenBaseDepthMm, kitchenSplashMm, kitchenWallHeightMm, kitchenWallDepthMm } = settings
  return { kitchenBaseHeightMm, kitchenBaseDepthMm, kitchenSplashMm, kitchenWallHeightMm, kitchenWallDepthMm }
}

/** Normalize stored/DB JSON into a full settings object. */
export function parseHardwareSettings(raw: unknown): HardwareSettings {
  const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {}
  const d = DEFAULT_HARDWARE_SETTINGS
  const smallScrewFallback = num(
    src,
    'screw4x16_1000PackEur',
    num(src, 'hingeScrew1000PackEur', d.smallScrew1000PackEur),
  )
  return {
    hingeSoftCloseEur: num(src, 'hingeSoftCloseEur', d.hingeSoftCloseEur),
    worktopEurPerM: Math.max(0, num(src, 'worktopEurPerM', d.worktopEurPerM)),
    splashEurPerM: Math.max(0, num(src, 'splashEurPerM', d.splashEurPerM)),
    billWholeWorktops: flag(src, 'billWholeWorktops', d.billWholeWorktops),
    billWholeSplashes: flag(src, 'billWholeSplashes', d.billWholeSplashes),
    worktopPricesEur: mergePriceMap(d.worktopPricesEur, src.worktopPricesEur),
    billWholeKicks: flag(src, 'billWholeKicks', d.billWholeKicks),
    shopPricesEur: mergePriceMap(d.shopPricesEur, src.shopPricesEur),
    kitchenBaseHeightMm: clampKitchenSize('kitchenBaseHeightMm', num(src, 'kitchenBaseHeightMm', d.kitchenBaseHeightMm)),
    kitchenBaseDepthMm: clampKitchenSize('kitchenBaseDepthMm', num(src, 'kitchenBaseDepthMm', d.kitchenBaseDepthMm)),
    kitchenSplashMm: clampKitchenSize('kitchenSplashMm', num(src, 'kitchenSplashMm', d.kitchenSplashMm)),
    kitchenWallHeightMm: clampKitchenSize('kitchenWallHeightMm', num(src, 'kitchenWallHeightMm', d.kitchenWallHeightMm)),
    kitchenWallDepthMm: clampKitchenSize('kitchenWallDepthMm', num(src, 'kitchenWallDepthMm', d.kitchenWallDepthMm)),
    hingeNormalEur: num(src, 'hingeNormalEur', d.hingeNormalEur),
    useNormalHinge: flag(src, 'useNormalHinge', d.useNormalHinge),
    workDays: parseWorkDays(src.workDays, d.workDays),
    smallScrew1000PackEur: num(src, 'smallScrew1000PackEur', smallScrewFallback),
    screw5x60_500PackEur: num(src, 'screw5x60_500PackEur', d.screw5x60_500PackEur),
    shelfPinEur: num(src, 'shelfPinEur', d.shelfPinEur),
    handleNormalEur: num(src, 'handleNormalEur', d.handleNormalEur),
    handleTaraEur: num(src, 'handleTaraEur', d.handleTaraEur),
    slidingHandleEurPerM: num(src, 'slidingHandleEurPerM', d.slidingHandleEurPerM),
    slidingCapEurPerM: num(src, 'slidingCapEurPerM', d.slidingCapEurPerM),
    slidingUpperTrackEur: parseSlidingTrackPrices(src.slidingUpperTrackEur, d.slidingUpperTrackEur),
    slidingLowerTrackEur: parseSlidingTrackPrices(src.slidingLowerTrackEur, d.slidingLowerTrackEur),
    slidingMvp005KitEur: num(src, 'slidingMvp005KitEur', d.slidingMvp005KitEur),
    slidingSoftCloseEur: num(src, 'slidingSoftCloseEur', d.slidingSoftCloseEur),
    slidingHandleSkus: parseSlidingSkuList(src.slidingHandleSkus, d.slidingHandleSkus),
    slidingCapSkus: parseSlidingSkuList(src.slidingCapSkus, d.slidingCapSkus),
    slidingLinks: parseSlidingLinks(src.slidingLinks),
    clothesRailEurPerM: num(src, 'clothesRailEurPerM', d.clothesRailEurPerM),
    // 112.4 was the old price that came with the program. It went up to 120, so the old one is replaced.
    bedSlatFrameEur: newerPrice(num(src, 'bedSlatFrameEur', d.bedSlatFrameEur), [0, 112.4], d.bedSlatFrameEur),
    mirrorEurPerM2: num(src, 'mirrorEurPerM2', d.mirrorEurPerM2),
    mirrorEdgeEurPerM: num(src, 'mirrorEdgeEurPerM', d.mirrorEdgeEurPerM),
    mirrorSiliconeEur: num(src, 'mirrorSiliconeEur', d.mirrorSiliconeEur),
    ledStripEurPerM: num(src, 'ledStripEurPerM', d.ledStripEurPerM),
    ledProfileEurPerM: Math.max(0, num(src, 'ledProfileEurPerM', d.ledProfileEurPerM)),
    waterStripEurPerM: Math.max(0, num(src, 'waterStripEurPerM', d.waterStripEurPerM)),
    ledDriverEur: num(src, 'ledDriverEur', d.ledDriverEur),
    ledSwitchEur: num(src, 'ledSwitchEur', d.ledSwitchEur),
    // 0 meant the price was never set. The mechanism with dampers costs 25 €.
    bedLiftMechanismEur: newerPrice(num(src, 'bedLiftMechanismEur', d.bedLiftMechanismEur), [0], d.bedLiftMechanismEur),
    bottlePulloutEur: Math.max(0, num(src, 'bottlePulloutEur', d.bottlePulloutEur)),
    edgeMm2Eur: num(src, 'edgeMm2Eur', d.edgeMm2Eur),
    edgeMm05Eur: num(src, 'edgeMm05Eur', d.edgeMm05Eur),
    billWholeSheets: flag(src, 'billWholeSheets', d.billWholeSheets),
    chipboardPriceEur: num(src, 'chipboardPriceEur', d.chipboardPriceEur),
    boardFinishes: parseBoardFinishes(src.boardFinishes),
    hardboardPriceEur: num(src, 'hardboardPriceEur', d.hardboardPriceEur),
    billWholeHardboardSheets: flag(src, 'billWholeHardboardSheets', d.billWholeHardboardSheets),
    skipCuttingEdgingLabor: flag(src, 'skipCuttingEdgingLabor', d.skipCuttingEdgingLabor),
    skipBoardAndEdgeCost: flag(src, 'skipBoardAndEdgeCost', d.skipBoardAndEdgeCost),
    externalDoors: flag(src, 'externalDoors', d.externalDoors),
    slideRollerEur: mergePriceMap(d.slideRollerEur, src.slideRollerEur),
    slideSoftFullEur: mergePriceMap(d.slideSoftFullEur, src.slideSoftFullEur),
    slideSoftPartialEur: mergePriceMap(d.slideSoftPartialEur, src.slideSoftPartialEur),
  }
}

/** The workshop's own settings follow the shops. Not for a client's link: its prices are from the day it was sent. */
export function withTodaysPrices(settings: HardwareSettings): HardwareSettings {
  return { ...settings, boardFinishes: withShopBoards(settings.boardFinishes) }
}

export function loadSettings(): HardwareSettings {
  try {
    const stored = localStorage.getItem(SETTINGS_KEY)
    if (stored) return withTodaysPrices(parseHardwareSettings(JSON.parse(stored)))
  } catch (e) {
    console.error('Failed to load settings:', e)
  }
  return parseHardwareSettings(null)
}

export function saveSettings(settings: HardwareSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings))
  } catch (e) {
    console.error('Failed to save settings:', e)
  }
}

export function resetSettings(): HardwareSettings {
  const defaults = parseHardwareSettings(null)
  saveSettings(defaults)
  return defaults
}
