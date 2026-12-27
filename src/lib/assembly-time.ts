/**
 * Assembly time calculation settings and functions.
 * All time values are in minutes unless otherwise specified.
 */
import { appendSpokenHours, formatMinutes } from '@/lib/cabinets/estimate'
import { formatMm } from '@/lib/utils'
import {
  BACK_JOINT_NAIL_SECONDS,
  BACK_NAIL_SECONDS,
  BACK_NAIL_SPACING_MM,
  BACK_PIECE_MAX_WIDTH_MM,
  hardboardCutSize,
  planHardboardBack,
} from '@/lib/cabinets/materials'

export interface EdgeBandingTimeSettings {
  /** Time per thin edge for parts up to 50cm long (seconds) */
  thinEdgeUpTo50cm: number
  /** Time per thin edge for parts up to 100cm long (seconds) */
  thinEdgeUpTo100cm: number
  /** Time per thin edge for parts up to 150cm long (seconds) */
  thinEdgeUpTo150cm: number
  /** Additional time per 50cm beyond 150cm (seconds) */
  thinEdgeAdditionalPer50cm: number
}

/** Extra router time on a door when its finished height is over this (mm). */
export const TALL_DOOR_MIN_HEIGHT_MM = 1000
/** Cut size + this = finished door height (2 мм кант горе и долу). */
const DOOR_FINISHED_BANDING_MM = 4

/** Back is „голям“ when height and width both exceed these. */
export const BACK_LARGE_MIN_HEIGHT_MM = 1000
export const BACK_LARGE_MIN_WIDTH_MM = 500

/** Shelf pins take the longer time when cabinet depth is over this (mm). */
export const DEEP_CABINET_MIN_DEPTH_MM = 400
/** @deprecated Use DEEP_CABINET_MIN_DEPTH_MM */
export const SHELF_PIN_DEEP_MIN_DEPTH_MM = DEEP_CABINET_MIN_DEPTH_MM
/** Drawer slides on the sides stay “small” when height is under this, even if deep. */
export const DRAWER_GUIDE_DEEP_MIN_HEIGHT_MM = 700

/** Inclusive upper bound for a small width (mm). */
export const SIZE_WIDTH_SMALL_MAX_MM = 500
/** Inclusive upper bound for a medium width (mm). Wider is large. */
export const SIZE_WIDTH_MEDIUM_MAX_MM = 700
export const SIZE_HEIGHT_SMALL_MAX_MM = 800
export const SIZE_HEIGHT_MEDIUM_MAX_MM = 1600
export const SIZE_DEPTH_SMALL_MAX_MM = 450
export const SIZE_DEPTH_MEDIUM_MAX_MM = 700

/** One large axis or two medium axes. */
export const SIZE_SCORE_MEDIUM_MIN = 2
/** Two large axes, or one large + two medium. */
export const SIZE_SCORE_LARGE_MIN = 4

export type CarcassSizeTier = 'small' | 'medium' | 'large'

export interface CabinetSizeLimits {
  widthSmallMaxMm: number
  widthMediumMaxMm: number
  heightSmallMaxMm: number
  heightMediumMaxMm: number
  depthSmallMaxMm: number
  depthMediumMaxMm: number
  backLargeMinHeightMm: number
  backLargeMinWidthMm: number
}

export const DEFAULT_CABINET_SIZE_LIMITS: CabinetSizeLimits = {
  widthSmallMaxMm: SIZE_WIDTH_SMALL_MAX_MM,
  widthMediumMaxMm: SIZE_WIDTH_MEDIUM_MAX_MM,
  heightSmallMaxMm: SIZE_HEIGHT_SMALL_MAX_MM,
  heightMediumMaxMm: SIZE_HEIGHT_MEDIUM_MAX_MM,
  depthSmallMaxMm: SIZE_DEPTH_SMALL_MAX_MM,
  depthMediumMaxMm: SIZE_DEPTH_MEDIUM_MAX_MM,
  backLargeMinHeightMm: BACK_LARGE_MIN_HEIGHT_MM,
  backLargeMinWidthMm: BACK_LARGE_MIN_WIDTH_MM,
}

export interface CabinetSizeAxes {
  width: CarcassSizeTier
  height: CarcassSizeTier
  depth: CarcassSizeTier
}

export interface ClassifiedCabinetSize {
  tier: CarcassSizeTier
  score: number
  axes: CabinetSizeAxes
}

/** Keep the medium ceiling strictly above the small ceiling. */
export function normalizeAxisLimits(smallMaxMm: number, mediumMaxMm: number): {
  smallMaxMm: number
  mediumMaxMm: number
} {
  const small = Math.max(1, Math.round(smallMaxMm))
  const medium = Math.max(small + 1, Math.round(mediumMaxMm))
  return { smallMaxMm: small, mediumMaxMm: medium }
}

export function axisSizeTier(valueMm: number, smallMaxMm: number, mediumMaxMm: number): CarcassSizeTier {
  const { smallMaxMm: small, mediumMaxMm: medium } = normalizeAxisLimits(
    smallMaxMm > 0 ? smallMaxMm : 1,
    mediumMaxMm > 0 ? mediumMaxMm : 2,
  )
  if (valueMm <= small) return 'small'
  if (valueMm <= medium) return 'medium'
  return 'large'
}

export function sizeTierScore(tier: CarcassSizeTier): number {
  if (tier === 'large') return 2
  if (tier === 'medium') return 1
  return 0
}

export function sizeTierFromScore(score: number): CarcassSizeTier {
  if (score >= SIZE_SCORE_LARGE_MIN) return 'large'
  if (score >= SIZE_SCORE_MEDIUM_MIN) return 'medium'
  return 'small'
}

function resolvedSizeLimits(limits?: CabinetSizeLimits | null): CabinetSizeLimits {
  const d = DEFAULT_CABINET_SIZE_LIMITS
  const width = normalizeAxisLimits(limits?.widthSmallMaxMm ?? d.widthSmallMaxMm, limits?.widthMediumMaxMm ?? d.widthMediumMaxMm)
  const height = normalizeAxisLimits(limits?.heightSmallMaxMm ?? d.heightSmallMaxMm, limits?.heightMediumMaxMm ?? d.heightMediumMaxMm)
  const depth = normalizeAxisLimits(limits?.depthSmallMaxMm ?? d.depthSmallMaxMm, limits?.depthMediumMaxMm ?? d.depthMediumMaxMm)
  return {
    widthSmallMaxMm: width.smallMaxMm,
    widthMediumMaxMm: width.mediumMaxMm,
    heightSmallMaxMm: height.smallMaxMm,
    heightMediumMaxMm: height.mediumMaxMm,
    depthSmallMaxMm: depth.smallMaxMm,
    depthMediumMaxMm: depth.mediumMaxMm,
    backLargeMinHeightMm: limits?.backLargeMinHeightMm ?? d.backLargeMinHeightMm,
    backLargeMinWidthMm: limits?.backLargeMinWidthMm ?? d.backLargeMinWidthMm,
  }
}

export function classifyCabinetSize(
  dims: { width: number; height: number; depth: number },
  limits?: CabinetSizeLimits | null,
): ClassifiedCabinetSize {
  const l = resolvedSizeLimits(limits)
  const axes: CabinetSizeAxes = {
    width: axisSizeTier(dims.width, l.widthSmallMaxMm, l.widthMediumMaxMm),
    height: axisSizeTier(dims.height, l.heightSmallMaxMm, l.heightMediumMaxMm),
    depth: axisSizeTier(dims.depth, l.depthSmallMaxMm, l.depthMediumMaxMm),
  }
  const score = sizeTierScore(axes.width) + sizeTierScore(axes.height) + sizeTierScore(axes.depth)
  return { tier: sizeTierFromScore(score), score, axes }
}

export function carcassSizeTier(
  dims: { width: number; height: number; depth: number },
  limits?: CabinetSizeLimits | null,
): CarcassSizeTier {
  return classifyCabinetSize(dims, limits).tier
}

export function isLargeBack(
  widthMm: number,
  heightMm: number,
  limits?: Pick<CabinetSizeLimits, 'backLargeMinHeightMm' | 'backLargeMinWidthMm'> | null,
): boolean {
  const minHeight = limits?.backLargeMinHeightMm ?? BACK_LARGE_MIN_HEIGHT_MM
  const minWidth = limits?.backLargeMinWidthMm ?? BACK_LARGE_MIN_WIDTH_MM
  return heightMm > minHeight && widthMm > minWidth
}

export function isDeepCabinet(
  depthMm: number,
  settings?: Pick<AssemblyTimeSettings, 'shelfPinDeepMinDepthMm'> | null,
): boolean {
  const min = settings?.shelfPinDeepMinDepthMm ?? DEEP_CABINET_MIN_DEPTH_MM
  return depthMm > min
}

/** Drawer slides on the sides: deep only if over the depth threshold and at least this tall. */
export function isDeepDrawerGuides(
  depthMm: number,
  heightMm: number,
  settings?: Pick<AssemblyTimeSettings, 'shelfPinDeepMinDepthMm' | 'drawerGuideDeepMinHeightMm'> | null,
): boolean {
  const minDepth = settings?.shelfPinDeepMinDepthMm ?? DEEP_CABINET_MIN_DEPTH_MM
  const minHeight = settings?.drawerGuideDeepMinHeightMm ?? DRAWER_GUIDE_DEEP_MIN_HEIGHT_MM
  return depthMm > minDepth && heightMm >= minHeight
}

const AXIS_TIER_FEMININE: Record<CarcassSizeTier, string> = {
  small: 'малка',
  medium: 'средна',
  large: 'голяма',
}

const OVERALL_TIER_BG: Record<CarcassSizeTier, string> = {
  small: 'малък',
  medium: 'среден',
  large: 'голям',
}

export function cabinetSizeAxisDefinitionText(smallMaxMm: number, mediumMaxMm: number): string {
  const { smallMaxMm: small, mediumMaxMm: medium } = normalizeAxisLimits(smallMaxMm, mediumMaxMm)
  return `Малък: до ${small} мм. Среден: ${small + 1}–${medium} мм. Голям: над ${medium} мм.`
}

export function cabinetSizeScoringHelp(): string {
  return (
    `Всяка ос е малка (0 т.), средна (1 т.) или голяма (2 т.). ` +
    `Сбор: 0–1 малък шкаф, ${SIZE_SCORE_MEDIUM_MIN}–${SIZE_SCORE_LARGE_MIN - 1} среден, ${SIZE_SCORE_LARGE_MIN}–6 голям.`
  )
}

export function formatCabinetSizeBreakdown(classified: ClassifiedCabinetSize): string {
  const overall = OVERALL_TIER_BG[classified.tier]
  const w = AXIS_TIER_FEMININE[classified.axes.width]
  const h = AXIS_TIER_FEMININE[classified.axes.height]
  const d = AXIS_TIER_FEMININE[classified.axes.depth]
  return `${overall} · Ш ${w} · В ${h} · Д ${d}`
}

export function cabinetSizeTierLabel(tier: CarcassSizeTier): string {
  if (tier === 'small') return 'Малък'
  if (tier === 'medium') return 'Среден'
  return 'Голям'
}

export function cabinetSizeExplainLines(
  dims: { width: number; height: number; depth: number },
  classified: ClassifiedCabinetSize,
): string[] {
  return [
    `Широчина ${dims.width} мм — ${AXIS_TIER_FEMININE[classified.axes.width]}`,
    `Височина ${dims.height} мм — ${AXIS_TIER_FEMININE[classified.axes.height]}`,
    `Дълбочина ${dims.depth} мм — ${AXIS_TIER_FEMININE[classified.axes.depth]}`,
    `Сбор ${classified.score} т.`,
  ]
}

function pickTier<T>(tier: CarcassSizeTier, small: T, medium: T, large: T): T {
  if (tier === 'large') return large
  if (tier === 'medium') return medium
  return small
}

export interface AssemblyTimeSettings {
  /** Edge banding processing time settings */
  edgeBanding: EdgeBandingTimeSettings
  
  /** Time to install 4 legs on bottom panel (minutes) */
  installLegsMinutes: number
  
  /** Time to assemble top 2 plinths/rails (minutes) — kitchen бленди */
  assembleTopRailsMinutes: number

  /** Installing one hanging fascia on a sink / base cabinet (minutes). */
  installFrontFasciaMinutes: number

  /** Fitting a bottle rack in its cabinet, with its front (minutes). */
  installBottlePulloutMinutes: number

  /** Fixing the front on the door of a built-in dishwasher (minutes). */
  installDishwasherFrontMinutes: number

  /** Standing and fixing one leg under the worktop beside a dishwasher (minutes). */
  installEndLegMinutes: number

  /** Fitting a cooker hood under a wall cabinet, with its pipe (minutes). */
  installHoodMinutes: number

  /** Fitting a built-in oven in its place (minutes). */
  installOvenMinutes: number

  /** Fitting a built-in microwave in its place (minutes). */
  installMicrowaveMinutes: number

  /** Putting a standing fridge in its place (minutes). */
  installFridgeMinutes: number

  /** Fitting a fridge in a cabinet and tying the door to its own (minutes). */
  installFridgeInMinutes: number

  /** Fitting the board between a cabinet and the wall (minutes). */
  installFillerMinutes: number

  /** Fitting a sink in the worktop, with its tap (minutes). */
  installSinkMinutes: number

  /** Fitting a hob in the worktop (minutes). */
  installHobMinutes: number

  /** Fitting one board of the plinth to the legs (minutes). */
  installKickMinutes: number

  /** An LED strip stuck under the back edge of one wall cabinet, with its cable (minutes). */
  installLedMinutes: number

  /** Preparing both sides of a wall cabinet before carcass assembly (minutes). */
  prepareWallSidesMinutes: number

  /** Assembling wall-cabinet sides with the inner top and bottom (minutes). */
  assembleWallCarcassMinutes: number

  /** Deep drawer-slide time applies when cabinet depth is over this (mm). */
  shelfPinDeepMinDepthMm: number

  backSmallMinutes: number
  backLargeMinutes: number
  /** Seconds to drive one nail into the hardboard back. */
  backNailSeconds: number
  /** Seconds per nail where two hardboard pieces meet. */
  backJointNailSeconds: number

  plinthSmallMinutes: number
  plinthMediumMinutes: number
  plinthLargeMinutes: number

  sidesToBottomSmallMinutes: number
  sidesToBottomMediumMinutes: number
  sidesToBottomLargeMinutes: number

  topSmallMinutes: number
  topMediumMinutes: number
  topLargeMinutes: number

  /** Covering top on the sides, plastic corners from inside — 1 min more than inner top. */
  topCornersSmallMinutes: number
  topCornersMediumMinutes: number
  topCornersLargeMinutes: number

  clothesRailConsoleMinutes: number
  clothesRailCutMinutes: number
  clothesRailInstallMinutes: number
  
  /** Time to install guides on the cabinet sides for one drawer (small, including deep-but-short). */
  installDrawerGuidesMinutes: number
  /** Same, when cabinet is both deeper than the depth threshold and at least drawerGuideDeepMinHeightMm tall. */
  installDrawerGuidesDeepMinutes: number
  /** Soft-close slides on the sides, per drawer. */
  installDrawerGuidesSoftMinutes: number
  /** Below this height, drawer slides on the sides stay at the small time even if the cabinet is deep. */
  drawerGuideDeepMinHeightMm: number
  /** Groove on the two taller rails of the first soft-close drawer in the project. */
  softCloseGrooveFirstPairMinutes: number
  /** Groove on each extra pair of taller rails in the same project. */
  softCloseGrooveExtraPairMinutes: number
  
  /** Time to assemble the drawer box itself (minutes) */
  assembleDrawerBoxMinutes: number
  
  /** Time to attach back panel to drawer (minutes) */
  attachDrawerBackMinutes: number
  
  /** Time to attach drawer guides/runners (minutes) */
  attachDrawerRunnersMinutes: number
  
  /** Time to install drawer front - drilling, attaching, adjusting gaps (minutes) */
  installDrawerFrontMinutes: number

  /** Taking 4 edge remnants on a small door or drawer front (minutes). */
  frontEdgeTakeSmallMinutes: number
  /** Taking 4 edge remnants on a door over tallDoorMinHeightMm (minutes). */
  frontEdgeTakeTallMinutes: number
  /** Drill hinges and hang a small door (minutes). */
  installDoorSmallMinutes: number
  /** Drill hinges and hang a door over tallDoorMinHeightMm (minutes). */
  installDoorTallMinutes: number
  /** Extra minutes per door over tallDoorMinHeightMm, for milling the edge banding. */
  tallDoorRouterMinutes: number
  /** Extra router time applies when finished door height is over this (mm). */
  tallDoorMinHeightMm: number

  /** Upper 3 m sliding track, minutes. */
  installUpperTrackMinutes: number
  /** Lower 3 m sliding track, minutes. */
  installLowerTrackMinutes: number
  /** D1L/D2 profiles + soft-close on one sliding door, minutes. */
  installSlidingDoorHardwareMinutes: number

  /** Drawing where one partition stands, on the bottom and the top together — minutes. */
  partitionLineMinutes: number
  /** Putting one partition in: onto the bottom and under the top, screwed through — minutes. */
  partitionInstallMinutes: number
  /** Drawing where one fixed shelf goes, on both sides together — minutes. Assembly is separate. */
  fixedShelfLineMinutes: number
  /** Extra drawing time per interior job (pins, slides, rail) for one partition, small cabinet. */
  partitionDetailMarkSmallMinutes: number
  partitionDetailMarkMediumMinutes: number
  partitionDetailMarkLargeMinutes: number

  widthSmallMaxMm: number
  widthMediumMaxMm: number
  heightSmallMaxMm: number
  heightMediumMaxMm: number
  depthSmallMaxMm: number
  depthMediumMaxMm: number
  /** Back is large when taller than this (mm). */
  backLargeMinHeightMm: number
  /** Back is large when wider than this (mm). */
  backLargeMinWidthMm: number
}

export const DEFAULT_ASSEMBLY_TIME_SETTINGS: AssemblyTimeSettings = {
  edgeBanding: {
    thinEdgeUpTo50cm: 30,
    thinEdgeUpTo100cm: 60,
    thinEdgeUpTo150cm: 90,
    thinEdgeAdditionalPer50cm: 30,
  },
  installLegsMinutes: 6,
  assembleTopRailsMinutes: 10,
  installFrontFasciaMinutes: 6,
  installBottlePulloutMinutes: 40,
  installDishwasherFrontMinutes: 20,
  installEndLegMinutes: 10,
  installHoodMinutes: 60,
  installOvenMinutes: 30,
  installMicrowaveMinutes: 20,
  installFridgeMinutes: 20,
  installFridgeInMinutes: 60,
  installFillerMinutes: 15,
  installSinkMinutes: 30,
  installHobMinutes: 30,
  installKickMinutes: 10,
  installLedMinutes: 15,
  prepareWallSidesMinutes: 6,
  assembleWallCarcassMinutes: 10,
  shelfPinDeepMinDepthMm: SHELF_PIN_DEEP_MIN_DEPTH_MM,
  backSmallMinutes: 6,
  backLargeMinutes: 10,
  backNailSeconds: 10,
  backJointNailSeconds: 15,
  plinthSmallMinutes: 6,
  plinthMediumMinutes: 9,
  plinthLargeMinutes: 11,
  sidesToBottomSmallMinutes: 6,
  sidesToBottomMediumMinutes: 10,
  sidesToBottomLargeMinutes: 14,
  topSmallMinutes: 4,
  topMediumMinutes: 7,
  topLargeMinutes: 9,
  topCornersSmallMinutes: 5,
  topCornersMediumMinutes: 8,
  topCornersLargeMinutes: 10,
  clothesRailConsoleMinutes: 5,
  clothesRailCutMinutes: 10,
  clothesRailInstallMinutes: 2,
  installDrawerGuidesMinutes: 5,
  installDrawerGuidesDeepMinutes: 6,
  installDrawerGuidesSoftMinutes: 6,
  drawerGuideDeepMinHeightMm: DRAWER_GUIDE_DEEP_MIN_HEIGHT_MM,
  softCloseGrooveFirstPairMinutes: 10,
  softCloseGrooveExtraPairMinutes: 1,
  assembleDrawerBoxMinutes: 7,
  attachDrawerBackMinutes: 4,
  attachDrawerRunnersMinutes: 3,
  installDrawerFrontMinutes: 15,
  frontEdgeTakeSmallMinutes: 1,
  frontEdgeTakeTallMinutes: 1.5,
  installDoorSmallMinutes: 6,
  installDoorTallMinutes: 9,
  tallDoorRouterMinutes: 10,
  tallDoorMinHeightMm: TALL_DOOR_MIN_HEIGHT_MM,
  installUpperTrackMinutes: 30,
  installLowerTrackMinutes: 25,
  installSlidingDoorHardwareMinutes: 30,
  partitionLineMinutes: 1,
  partitionInstallMinutes: 8,
  fixedShelfLineMinutes: 1,
  partitionDetailMarkSmallMinutes: 0.5,
  partitionDetailMarkMediumMinutes: 1,
  partitionDetailMarkLargeMinutes: 1.5,
  ...DEFAULT_CABINET_SIZE_LIMITS,
}

const ASSEMBLY_TIME_SETTINGS_KEY = 'sketchcut-assembly-time-settings'

function numPositive(src: Record<string, unknown>, key: string, fallback: number): number {
  const v = src[key]
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : fallback
}

function numMm(src: Record<string, unknown>, key: string, fallback: number): number {
  const v = src[key]
  return typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.round(v) : fallback
}

/**
 * First item at `firstMinutes`, each extra item at `extraMinutes`.
 */
export function firstPlusExtraMinutes(count: number, firstMinutes: number, extraMinutes: number): number {
  if (count <= 0) return 0
  return firstMinutes + extraMinutes * (count - 1)
}

/**
 * Shelf pins, 4 per shelf (2 on each side), done on the bench with both sides at once.
 *
 * - Working out where the pins go: 1 minute per cabinet, skipped when every shelf's pins
 *   sit exactly where they sat on a cabinet before it in the project.
 * - Marking one shelf's 4 pins: the first pin is measured, the other 3 copied. When the same
 *   spot was already marked on an earlier cabinet, 30 seconds less.
 *   The bench is 90 cm deep and 2 m wide: two sides fit on it together unless the cabinet is
 *   deeper than 45 cm and taller than 90 cm. Then one side is marked, lifted off and leaned on
 *   the wall, and the other put on the bench, which takes longer the bigger the side.
 * - Awl and hammer for the 4 dents, drill 4.5 for the 4 holes, then knocking the 4 pins in.
 */
export const SHELF_PIN_CALC_SECONDS = 60
export const SHELF_PIN_DENT_SECONDS = 30
export const SHELF_PIN_DRILL_SECONDS = 25
/** Knocking the 4 pins of one shelf in with the hammer. */
export const SHELF_PIN_KNOCK_SECONDS = 35
/** Marking a repeat spot takes this much less than the first time. */
export const SHELF_PIN_REPEAT_SAVES_SECONDS = 30
/** Two sides fit on the bench together up to this depth (bench 90 cm deep, sides lengthwise)… */
export const BENCH_TWO_SIDES_MAX_DEPTH_MM = 450
/** …or up to this height (sides across the bench). */
export const BENCH_TWO_SIDES_MAX_HEIGHT_MM = 900

/** Two boards of this length and width lie on the bench together (90 cm deep, 2 m long). */
export function benchFitsTwo(lengthMm: number, widthA: number, widthB = widthA): boolean {
  const widths = widthA + widthB
  return widths <= BENCH_TWO_SIDES_MAX_DEPTH_MM * 2 || (lengthMm <= BENCH_TWO_SIDES_MAX_HEIGHT_MM && widths <= 2000)
}

/** Taking one board off the bench, leaning it on the wall and putting the other one on — seconds. */
export function benchSwapSeconds(lengthMm: number): number {
  return lengthMm > 2000 ? 95 : lengthMm > 1500 ? 65 : 35
}

/** Seconds to mark the 4 pins of one shelf: the first time, and when the spot repeats. */
export function shelfPinMarkSeconds(heightMm: number, depthMm: number): { full: number; repeat: number; swap: boolean } {
  const swap = depthMm > BENCH_TWO_SIDES_MAX_DEPTH_MM && heightMm > BENCH_TWO_SIDES_MAX_HEIGHT_MM
  const full = !swap ? 55 : heightMm > 2000 ? 150 : heightMm > 1500 ? 120 : 90
  return { full, repeat: full - SHELF_PIN_REPEAT_SAVES_SECONDS, swap }
}

/** One shelf's row of 4 pins. `key` is the same for pins at exactly the same spot. */
export interface ShelfPinRow {
  key: string
  fullSeconds: number
  repeatSeconds: number
}

/**
 * The working-out and marking steps for a cabinet's shelf pins. `known` holds the spots already
 * marked earlier in the project; `copies` is how many of this cabinet are made (the copies after
 * the first are all repeats). Returns the steps and the spots this cabinet adds.
 */
export function shelfPinMarkingSteps(
  rows: ShelfPinRow[],
  known: ReadonlySet<string> = new Set(),
  copies = 1,
): { steps: AssemblyStep[]; keys: string[] } {
  if (rows.length === 0) return { steps: [], keys: [] }
  const seen = new Set(known)
  let fresh = 0
  let freshSec = 0
  let repeat = 0
  let repeatSec = 0
  for (const row of rows) {
    if (seen.has(row.key)) {
      repeat += 1
      repeatSec += row.repeatSeconds
    } else {
      seen.add(row.key)
      fresh += 1
      freshSec += row.fullSeconds
    }
  }
  const n = Math.max(1, Math.floor(copies))
  for (let i = 1; i < n; i++) {
    for (const row of rows) {
      repeat += 1
      repeatSec += row.repeatSeconds
    }
  }
  const steps: AssemblyStep[] = []
  if (fresh > 0) {
    steps.push({
      id: 'mark-shelf-pins-calc',
      kind: 'mark',
      label: 'Изчисление къде са рафтоносачите',
      minutes: SHELF_PIN_CALC_SECONDS / 60,
      calc: '1 мин на шкаф',
      hint: 'пропуска се, когато рафтоносачите са на същото място като при шкаф преди него',
    })
  }
  const parts: string[] = []
  if (fresh > 0) parts.push(`${shelfQty(fresh)} × ${secText(freshSec / fresh)}`)
  if (repeat > 0) parts.push(`${shelfQty(repeat)} ${repeat === 1 ? 'повтарящ се' : 'повтарящи се'} × ${secText(repeatSec / repeat)}`)
  const total = freshSec + repeatSec
  steps.push({
    id: 'mark-shelf-pins',
    kind: 'mark',
    label: 'Начертаване за рафтоносачи',
    minutes: total / 60,
    quantity: fresh + repeat,
    unitOne: 'рафт',
    unitMany: 'рафта',
    calc: `${parts.join(' + ')} = ${secText(total)}`,
    hint: 'по 4 рафтоносача на рафт · първият се мери, другите 3 се пренасят',
    pinRows: rows,
    pinCopies: n,
  })
  return { steps, keys: [...seen].filter((key) => !known.has(key)) }
}

function shelfQty(n: number): string {
  return `${formatQty(n)} ${n === 1 ? 'рафт' : 'рафта'}`
}

/** Exact to the second: „55 сек“, „1 мин 30 сек“. */
function secText(seconds: number): string {
  const total = Math.round(seconds)
  const m = Math.floor(total / 60)
  const sec = total % 60
  if (m === 0) return `${sec} сек`
  return sec === 0 ? `${m} мин` : `${m} мин ${sec} сек`
}

/** Shelf-pin steps are timed to the second, so they skip the usual 0.1-minute rounding. */
function pushExact(steps: AssemblyStep[], step: AssemblyStep): void {
  if (step.minutes > 0) steps.push(step)
}

/**
 * Drawer slides, marked on the bench. The first time at a spot: the fronts and their 3 mm gaps
 * are measured up the side with the tape and marked (quick, harder, hardest — chosen with the
 * drawers), then a slide is held just above each gap and a round number picked for its line.
 * Every line: a mark at the front, one at the back, the ruler on both, the pencil along it.
 * Where another cabinet in the project already has slides at exactly the same spots, only the
 * lines are drawn. Each slide is then held by 3 screws.
 */
export type DrawerMeasureLevel = 'easy' | 'medium' | 'hard'
/** Measuring and marking one front and its gap, and where its slides come — the first time. */
export const DRAWER_MEASURE_SECONDS: Record<DrawerMeasureLevel, number> = { easy: 45, medium: 105, hard: 240 }
export const DRAWER_MEASURE_LABELS: Record<DrawerMeasureLevel, string> = { easy: 'лесно', medium: 'по-сложно', hard: 'най-сложно' }
export const DRAWER_TRY_SLIDE_SECONDS = 40
/** Marks at the front and the back, the ruler set on them, the pencil along it. */
export const SLIDE_LINE_SECONDS = 40
/** One line drawn across boards lying together takes this much longer than on one board. */
export const LINE_ACROSS_EXTRA_SECONDS = 10
/** The 3 screws of one slide (the first hole, the last, the middle). */
export const SLIDE_SCREWS_SECONDS = 70

export function parseDrawerMeasureLevel(value: unknown): DrawerMeasureLevel {
  return value === 'medium' || value === 'hard' ? value : 'easy'
}

/** One drawer's pair of slides; `key` is the same where the slides sit at exactly the same spots. */
export interface SlideRow {
  key: string
}

export function slideMarkingSteps(
  rows: SlideRow[],
  opts: { level: DrawerMeasureLevel; together: boolean; strokes?: number[] },
  known: ReadonlySet<string> = new Set(),
  copies = 1,
): { steps: AssemblyStep[]; keys: string[] } {
  if (rows.length === 0) return { steps: [], keys: [] }
  const seen = new Set(known)
  let fresh = 0
  for (const row of rows) {
    if (seen.has(row.key)) continue
    seen.add(row.key)
    fresh += 1
  }
  const n = Math.max(1, Math.floor(copies))
  // The lines as drawn on the bench: one across boards lying together takes 10 s more.
  const strokes = opts.strokes && opts.strokes.length > 0 ? opts.strokes : Array.from({ length: rows.length * (opts.together ? 1 : 2) }, () => (opts.together ? 2 : 1))
  const lineSeconds = strokes.reduce((sum, boards) => sum + SLIDE_LINE_SECONDS + (boards > 1 ? LINE_ACROSS_EXTRA_SECONDS : 0), 0) * n
  const lines = strokes.length * n
  const across = strokes.filter((boards) => boards > 1).length * n
  const measure = DRAWER_MEASURE_SECONDS[opts.level]
  const steps: AssemblyStep[] = []
  if (fresh > 0) {
    steps.push({
      id: 'mark-drawer-fronts',
      kind: 'mark',
      label: 'Мерене на челата и фугите и къде идват водачите',
      minutes: (fresh * measure) / 60,
      quantity: fresh,
      unitOne: 'чекмедже',
      unitMany: 'чекмеджета',
      calc: `${formatQty(fresh)} ${fresh === 1 ? 'чекмедже' : 'чекмеджета'} × ${secText(measure)} (${DRAWER_MEASURE_LABELS[opts.level]}) = ${secText(fresh * measure)}`,
      hint: 'само първия път: с ролетката височината на челото и 3 мм фуга, и докъде идва водачът',
    })
    steps.push({
      id: 'mark-drawer-try',
      kind: 'mark',
      label: 'Пробване на водача над фугата',
      minutes: (fresh * DRAWER_TRY_SLIDE_SECONDS) / 60,
      quantity: fresh,
      unitOne: 'чекмедже',
      unitMany: 'чекмеджета',
      calc: `${formatQty(fresh)} × ${secText(DRAWER_TRY_SLIDE_SECONDS)} = ${secText(fresh * DRAWER_TRY_SLIDE_SECONDS)}`,
      hint: 'водачът малко над фугата, мериш докъде идва и избираш кръгло число',
    })
  }
  steps.push({
    id: 'mark-drawer-lines',
    kind: 'mark',
    label: 'Линии за водачите по линеал',
    minutes: lineSeconds / 60,
    quantity: lines,
    unitOne: 'линия',
    unitMany: 'линии',
    calc: [
      across > 0 ? `${formatQty(across)} през 2 плоскости × ${secText(SLIDE_LINE_SECONDS + LINE_ACROSS_EXTRA_SECONDS)}` : '',
      lines - across > 0 ? `${formatQty(lines - across)} на 1 плоскост × ${secText(SLIDE_LINE_SECONDS)}` : '',
    ]
      .filter(Boolean)
      .join(' + ') + ` = ${secText(lineSeconds)}`,
    hint: 'белег отпред, белег отзад, линеалът на двата и молив по него · през плоскостите, които лежат заедно на масата, наведнъж',
    slideRows: rows,
    slideCopies: n,
    slideLevel: opts.level,
    slideTogether: opts.together,
    slideStrokes: opts.strokes,
  })
  return { steps, keys: [...seen].filter((key) => !known.has(key)) }
}

/** Puts new slide marking steps in place of the old ones, where they stood. */
export function replaceSlideMarking(steps: AssemblyStep[], next: AssemblyStep[]): AssemblyStep[] {
  const ids = ['mark-drawer-fronts', 'mark-drawer-try', 'mark-drawer-lines']
  const at = steps.findIndex((step) => ids.includes(step.id))
  if (at < 0) return steps
  const rest = steps.filter((step) => !ids.includes(step.id))
  return [...rest.slice(0, at), ...next.filter((step) => step.minutes > 0), ...rest.slice(at)]
}

/** Puts new working-out and marking steps in place of the old ones, where they stood. */
export function replaceShelfPinMarking(steps: AssemblyStep[], next: AssemblyStep[]): AssemblyStep[] {
  const at = steps.findIndex((step) => step.id === 'mark-shelf-pins-calc' || step.id === 'mark-shelf-pins')
  if (at < 0) return steps
  const rest = steps.filter((step) => step.id !== 'mark-shelf-pins-calc' && step.id !== 'mark-shelf-pins')
  const kept = next.filter((step) => step.minutes > 0)
  return [...rest.slice(0, at), ...kept, ...rest.slice(at)]
}

/** Old inverted pair was small=6 / deep=5; a missing deep field with small=6 is the pre-split default. */
function parseDrawerGuideMinutes(
  src: Record<string, unknown>,
  d: AssemblyTimeSettings,
): Pick<AssemblyTimeSettings, 'installDrawerGuidesMinutes' | 'installDrawerGuidesDeepMinutes'> {
  const hasDeep = typeof src.installDrawerGuidesDeepMinutes === 'number' && Number.isFinite(src.installDrawerGuidesDeepMinutes)
  const small = numPositive(src, 'installDrawerGuidesMinutes', d.installDrawerGuidesMinutes)
  const deep = numPositive(src, 'installDrawerGuidesDeepMinutes', d.installDrawerGuidesDeepMinutes)
  if ((small === 6 && deep === 5) || (!hasDeep && small === 6)) {
    return {
      installDrawerGuidesMinutes: d.installDrawerGuidesMinutes,
      installDrawerGuidesDeepMinutes: d.installDrawerGuidesDeepMinutes,
    }
  }
  return {
    installDrawerGuidesMinutes: small,
    installDrawerGuidesDeepMinutes: deep,
  }
}

function parseAxisLimits(
  src: Record<string, unknown>,
  smallKey: string,
  mediumKey: string,
  fallbackSmall: number,
  fallbackMedium: number,
  previousDefaultSmall: number,
  previousDefaultMedium: number,
) {
  const storedSmall = src[smallKey]
  const storedMedium = src[mediumKey]
  const hasStored =
    typeof storedSmall === 'number' &&
    Number.isFinite(storedSmall) &&
    storedSmall > 0 &&
    typeof storedMedium === 'number' &&
    Number.isFinite(storedMedium) &&
    storedMedium > 0
  if (
    hasStored &&
    Math.round(storedSmall as number) === previousDefaultSmall &&
    Math.round(storedMedium as number) === previousDefaultMedium
  ) {
    return normalizeAxisLimits(fallbackSmall, fallbackMedium)
  }
  return normalizeAxisLimits(
    numMm(src, smallKey, fallbackSmall),
    numMm(src, mediumKey, fallbackMedium),
  )
}

function parseEdgeBandingSettings(raw: unknown): EdgeBandingTimeSettings {
  const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {}
  const d = DEFAULT_ASSEMBLY_TIME_SETTINGS.edgeBanding
  return {
    thinEdgeUpTo50cm: numPositive(src, 'thinEdgeUpTo50cm', d.thinEdgeUpTo50cm),
    thinEdgeUpTo100cm: numPositive(src, 'thinEdgeUpTo100cm', d.thinEdgeUpTo100cm),
    thinEdgeUpTo150cm: numPositive(src, 'thinEdgeUpTo150cm', d.thinEdgeUpTo150cm),
    thinEdgeAdditionalPer50cm: numPositive(src, 'thinEdgeAdditionalPer50cm', d.thinEdgeAdditionalPer50cm),
  }
}

export function parseAssemblyTimeSettings(raw: unknown): AssemblyTimeSettings {
  const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {}
  const d = DEFAULT_ASSEMBLY_TIME_SETTINGS
  const width = parseAxisLimits(src, 'widthSmallMaxMm', 'widthMediumMaxMm', d.widthSmallMaxMm, d.widthMediumMaxMm, 400, 600)
  const height = normalizeAxisLimits(numMm(src, 'heightSmallMaxMm', d.heightSmallMaxMm), numMm(src, 'heightMediumMaxMm', d.heightMediumMaxMm))
  const depth = parseAxisLimits(src, 'depthSmallMaxMm', 'depthMediumMaxMm', d.depthSmallMaxMm, d.depthMediumMaxMm, 350, 500)
  return {
    edgeBanding: parseEdgeBandingSettings(src.edgeBanding),
    installLegsMinutes: numPositive(src, 'installLegsMinutes', d.installLegsMinutes),
    assembleTopRailsMinutes: numPositive(src, 'assembleTopRailsMinutes', d.assembleTopRailsMinutes),
    installFrontFasciaMinutes: numPositive(src, 'installFrontFasciaMinutes', d.installFrontFasciaMinutes),
    installBottlePulloutMinutes: numPositive(src, 'installBottlePulloutMinutes', d.installBottlePulloutMinutes),
    installDishwasherFrontMinutes: numPositive(src, 'installDishwasherFrontMinutes', d.installDishwasherFrontMinutes),
    installEndLegMinutes: numPositive(src, 'installEndLegMinutes', d.installEndLegMinutes),
    installHoodMinutes: numPositive(src, 'installHoodMinutes', d.installHoodMinutes),
    installOvenMinutes: numPositive(src, 'installOvenMinutes', d.installOvenMinutes),
    installMicrowaveMinutes: numPositive(src, 'installMicrowaveMinutes', d.installMicrowaveMinutes),
    installFridgeMinutes: numPositive(src, 'installFridgeMinutes', d.installFridgeMinutes),
    installFridgeInMinutes: numPositive(src, 'installFridgeInMinutes', d.installFridgeInMinutes),
    installFillerMinutes: numPositive(src, 'installFillerMinutes', d.installFillerMinutes),
    installSinkMinutes: numPositive(src, 'installSinkMinutes', d.installSinkMinutes),
    installHobMinutes: numPositive(src, 'installHobMinutes', d.installHobMinutes),
    installKickMinutes: numPositive(src, 'installKickMinutes', d.installKickMinutes),
    installLedMinutes: numPositive(src, 'installLedMinutes', d.installLedMinutes),
    prepareWallSidesMinutes: numPositive(src, 'prepareWallSidesMinutes', d.prepareWallSidesMinutes),
    assembleWallCarcassMinutes: numPositive(src, 'assembleWallCarcassMinutes', d.assembleWallCarcassMinutes),
    shelfPinDeepMinDepthMm: numMm(src, 'shelfPinDeepMinDepthMm', d.shelfPinDeepMinDepthMm),
    backSmallMinutes: numPositive(src, 'backSmallMinutes', d.backSmallMinutes),
    backLargeMinutes: numPositive(src, 'backLargeMinutes', d.backLargeMinutes),
    backNailSeconds: numPositive(src, 'backNailSeconds', d.backNailSeconds),
    backJointNailSeconds: numPositive(src, 'backJointNailSeconds', d.backJointNailSeconds),
    plinthSmallMinutes: numPositive(src, 'plinthSmallMinutes', d.plinthSmallMinutes),
    plinthMediumMinutes: numPositive(src, 'plinthMediumMinutes', d.plinthMediumMinutes),
    plinthLargeMinutes: numPositive(src, 'plinthLargeMinutes', d.plinthLargeMinutes),
    sidesToBottomSmallMinutes: numPositive(src, 'sidesToBottomSmallMinutes', d.sidesToBottomSmallMinutes),
    sidesToBottomMediumMinutes: numPositive(src, 'sidesToBottomMediumMinutes', d.sidesToBottomMediumMinutes),
    sidesToBottomLargeMinutes: numPositive(src, 'sidesToBottomLargeMinutes', d.sidesToBottomLargeMinutes),
    topSmallMinutes: numPositive(src, 'topSmallMinutes', d.topSmallMinutes),
    topMediumMinutes: numPositive(src, 'topMediumMinutes', d.topMediumMinutes),
    topLargeMinutes: numPositive(src, 'topLargeMinutes', d.topLargeMinutes),
    topCornersSmallMinutes: numPositive(src, 'topCornersSmallMinutes', d.topCornersSmallMinutes),
    topCornersMediumMinutes: numPositive(src, 'topCornersMediumMinutes', d.topCornersMediumMinutes),
    topCornersLargeMinutes: numPositive(src, 'topCornersLargeMinutes', d.topCornersLargeMinutes),
    clothesRailConsoleMinutes: numPositive(src, 'clothesRailConsoleMinutes', d.clothesRailConsoleMinutes),
    clothesRailCutMinutes: numPositive(src, 'clothesRailCutMinutes', d.clothesRailCutMinutes),
    clothesRailInstallMinutes: numPositive(src, 'clothesRailInstallMinutes', d.clothesRailInstallMinutes),
    ...parseDrawerGuideMinutes(src, d),
    installDrawerGuidesSoftMinutes: numPositive(src, 'installDrawerGuidesSoftMinutes', d.installDrawerGuidesSoftMinutes),
    drawerGuideDeepMinHeightMm: numMm(src, 'drawerGuideDeepMinHeightMm', d.drawerGuideDeepMinHeightMm),
    softCloseGrooveFirstPairMinutes: numPositive(src, 'softCloseGrooveFirstPairMinutes', d.softCloseGrooveFirstPairMinutes),
    softCloseGrooveExtraPairMinutes: numPositive(src, 'softCloseGrooveExtraPairMinutes', d.softCloseGrooveExtraPairMinutes),
    assembleDrawerBoxMinutes: numPositive(src, 'assembleDrawerBoxMinutes', d.assembleDrawerBoxMinutes),
    attachDrawerBackMinutes: numPositive(src, 'attachDrawerBackMinutes', d.attachDrawerBackMinutes),
    // 4 was the old default; the workshop's time is 3.
    attachDrawerRunnersMinutes: (() => {
      const value = numPositive(src, 'attachDrawerRunnersMinutes', d.attachDrawerRunnersMinutes)
      return value === 4 ? d.attachDrawerRunnersMinutes : value
    })(),
    installDrawerFrontMinutes: numPositive(src, 'installDrawerFrontMinutes', d.installDrawerFrontMinutes),
    frontEdgeTakeSmallMinutes: numPositive(src, 'frontEdgeTakeSmallMinutes', d.frontEdgeTakeSmallMinutes),
    frontEdgeTakeTallMinutes: numPositive(src, 'frontEdgeTakeTallMinutes', d.frontEdgeTakeTallMinutes),
    installDoorSmallMinutes: numPositive(src, 'installDoorSmallMinutes', d.installDoorSmallMinutes),
    installDoorTallMinutes: numPositive(src, 'installDoorTallMinutes', d.installDoorTallMinutes),
    tallDoorRouterMinutes: numPositive(src, 'tallDoorRouterMinutes', d.tallDoorRouterMinutes),
    tallDoorMinHeightMm: numMm(src, 'tallDoorMinHeightMm', d.tallDoorMinHeightMm),
    installUpperTrackMinutes: numPositive(src, 'installUpperTrackMinutes', d.installUpperTrackMinutes),
    installLowerTrackMinutes: numPositive(src, 'installLowerTrackMinutes', d.installLowerTrackMinutes),
    installSlidingDoorHardwareMinutes: numPositive(
      src,
      'installSlidingDoorHardwareMinutes',
      d.installSlidingDoorHardwareMinutes,
    ),
    partitionLineMinutes: numPositive(src, 'partitionLineMinutes', d.partitionLineMinutes),
    partitionInstallMinutes: numPositive(src, 'partitionInstallMinutes', d.partitionInstallMinutes),
    fixedShelfLineMinutes: numPositive(src, 'fixedShelfLineMinutes', d.fixedShelfLineMinutes),
    partitionDetailMarkSmallMinutes: numPositive(
      src,
      'partitionDetailMarkSmallMinutes',
      d.partitionDetailMarkSmallMinutes,
    ),
    partitionDetailMarkMediumMinutes: numPositive(
      src,
      'partitionDetailMarkMediumMinutes',
      d.partitionDetailMarkMediumMinutes,
    ),
    partitionDetailMarkLargeMinutes: numPositive(
      src,
      'partitionDetailMarkLargeMinutes',
      d.partitionDetailMarkLargeMinutes,
    ),
    widthSmallMaxMm: width.smallMaxMm,
    widthMediumMaxMm: width.mediumMaxMm,
    heightSmallMaxMm: height.smallMaxMm,
    heightMediumMaxMm: height.mediumMaxMm,
    depthSmallMaxMm: depth.smallMaxMm,
    depthMediumMaxMm: depth.mediumMaxMm,
    backLargeMinHeightMm: numMm(src, 'backLargeMinHeightMm', d.backLargeMinHeightMm),
    backLargeMinWidthMm: numMm(src, 'backLargeMinWidthMm', d.backLargeMinWidthMm),
  }
}

export function loadAssemblyTimeSettings(): AssemblyTimeSettings {
  try {
    const stored = localStorage.getItem(ASSEMBLY_TIME_SETTINGS_KEY)
    if (stored) return parseAssemblyTimeSettings(JSON.parse(stored))
  } catch (e) {
    console.error('Failed to load assembly time settings:', e)
  }
  return parseAssemblyTimeSettings(null)
}

export function saveAssemblyTimeSettings(settings: AssemblyTimeSettings): void {
  try {
    localStorage.setItem(ASSEMBLY_TIME_SETTINGS_KEY, JSON.stringify(settings))
  } catch (e) {
    console.error('Failed to save assembly time settings:', e)
  }
}

export function resetAssemblyTimeSettings(): AssemblyTimeSettings {
  const defaults = parseAssemblyTimeSettings(null)
  saveAssemblyTimeSettings(defaults)
  return defaults
}

/**
 * Calculate edge banding processing time for a single edge (in minutes).
 * This includes chiseling and sanding after edge banding is applied.
 * 
 * @param lengthMm Edge length in millimeters
 * @param settings Edge banding time settings
 * @returns Time in minutes
 */
export function calculateEdgeBandingTimePerEdge(
  lengthMm: number,
  settings: EdgeBandingTimeSettings,
): number {
  const lengthCm = lengthMm / 10
  
  let timeSeconds: number
  
  if (lengthCm <= 50) {
    timeSeconds = settings.thinEdgeUpTo50cm
  } else if (lengthCm <= 100) {
    timeSeconds = settings.thinEdgeUpTo100cm
  } else if (lengthCm <= 150) {
    timeSeconds = settings.thinEdgeUpTo150cm
  } else {
    // For every 50cm beyond 150cm, add additional time
    const additionalSegments = Math.ceil((lengthCm - 150) / 50)
    timeSeconds = settings.thinEdgeUpTo150cm + (additionalSegments * settings.thinEdgeAdditionalPer50cm)
  }
  
  // Convert seconds to minutes
  return timeSeconds / 60
}

/**
 * Calculate total edge banding processing time for a panel (in minutes).
 * 
 * @param widthMm Panel width in mm
 * @param heightMm Panel height in mm
 * @param edges Which edges need to be banded (top, bottom, left, right)
 * @param quantity Number of identical panels
 * @param settings Edge banding time settings
 * @returns Total time in minutes
 */
export function calculatePanelEdgeBandingTime(
  widthMm: number,
  heightMm: number,
  edges: { top?: boolean; bottom?: boolean; left?: boolean; right?: boolean },
  quantity: number,
  settings: EdgeBandingTimeSettings,
): number {
  let timePerPanel = 0
  
  if (edges.top) {
    timePerPanel += calculateEdgeBandingTimePerEdge(widthMm, settings)
  }
  if (edges.bottom) {
    timePerPanel += calculateEdgeBandingTimePerEdge(widthMm, settings)
  }
  if (edges.left) {
    timePerPanel += calculateEdgeBandingTimePerEdge(heightMm, settings)
  }
  if (edges.right) {
    timePerPanel += calculateEdgeBandingTimePerEdge(heightMm, settings)
  }
  
  return timePerPanel * quantity
}

export interface AssemblyStep {
  id: string
  label: string
  minutes: number
  /** Drawing/marking vs putting the piece together. Default assemble. */
  kind?: 'mark' | 'assemble'
  hint?: string
  quantity?: number
  /** Singular unit name, e.g. чифт. */
  unitOne?: string
  /** Plural unit name, e.g. чифта. */
  unitMany?: string
  /** If set, shown instead of quantity × (minutes / quantity). */
  calc?: string
  /** Recalculate from total quantity when merging cabinets (project-wide first + extra). */
  projectFirstExtra?: { firstMinutes: number; extraMinutes: number }
  /** Shelf-pin marking: each shelf's spot, so repeats across the project are priced lower. */
  pinRows?: ShelfPinRow[]
  /** How many of this cabinet are made, for `pinRows`. */
  pinCopies?: number
  /** Drawer slide marking: each drawer's spot, so repeats across the project are priced lower. */
  slideRows?: SlideRow[]
  slideCopies?: number
  slideLevel?: DrawerMeasureLevel
  slideTogether?: boolean
  slideStrokes?: number[]
}

export function assemblyMinutesFromSteps(steps: AssemblyStep[]): number {
  return Math.round(steps.reduce((sum, step) => sum + step.minutes, 0) * 10) / 10
}

/** Rebuild minutes/calc for a project-scoped first+extra step at a new quantity. */
export function rescaleProjectScopedStep(step: AssemblyStep, quantity: number): AssemblyStep {
  const pe = step.projectFirstExtra
  if (!pe) return step
  const n = Math.max(0, quantity)
  const extraN = Math.max(0, n - 1)
  const minutes = firstPlusExtraMinutes(n, pe.firstMinutes, pe.extraMinutes)
  const calc =
    extraN > 0
      ? `1 × ${minText(pe.firstMinutes)} + ${extraN} × ${minText(pe.extraMinutes)} = ${minText(minutes)}`
      : n > 0
        ? `1 ${step.unitOne ?? 'чифт'} × ${minText(pe.firstMinutes)} = ${minText(minutes)}`
        : minText(0)
  return {
    ...step,
    quantity: n,
    minutes: Math.round(minutes * 10) / 10,
    calc,
  }
}

function formatQty(n: number): string {
  const rounded = Math.round(n * 10) / 10
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1).replace('.', ',')
}

function minText(minutes: number): string {
  const rounded = Math.round(minutes * 10) / 10
  const totalSec = Math.round(rounded * 60)
  const m = Math.floor(totalSec / 60)
  const sec = totalSec % 60
  const text = sec === 0 ? `${formatQty(m)} мин` : m === 0 ? `${sec} сек` : `${m} мин ${sec} сек`
  return appendSpokenHours(text, rounded)
}

function partitionPagesPhrase(n: number): string {
  return n === 1 ? '1 разделителна страница' : `${formatQty(n)} разделителни страници`
}

function markTopCaption(input: {
  hasTop: boolean
  hasTopRails: boolean
  hasFrontFascia?: boolean
  isWallCabinet?: boolean
}): string {
  if (input.hasTop || input.isWallCabinet) return 'плота'
  if (input.hasTopRails) return 'блендите горе'
  if (input.hasFrontFascia) return 'блендата'
  return 'горната плоскост'
}

function qtyPhrase(n: number, one?: string, many?: string): string {
  const q = formatQty(n)
  if (!one && !many) return q
  return `${q} ${n === 1 ? one ?? many : many ?? one}`
}

/**
 * How the step minutes are obtained, e.g. "7 рафта × 3 мин = 21 мин".
 */
export function describeAssemblyCalc(step: AssemblyStep): string {
  if (step.calc) {
    return step.hint ? `${step.hint} · ${step.calc}` : step.calc
  }
  const qty = step.quantity
  if (qty != null && qty > 0) {
    const per = step.minutes / qty
    const mul = `${qtyPhrase(qty, step.unitOne, step.unitMany)} × ${minText(per)} = ${minText(step.minutes)}`
    return step.hint ? `${step.hint} · ${mul}` : mul
  }
  if (step.hint) return `${step.hint} → ${minText(step.minutes)}`
  return minText(step.minutes)
}

export interface AssemblyPanelInput {
  /** Movable shelves: where each shelf sits in the cabinet, one entry per shelf. */
  pinRows?: string[]
  role: string
  name: string
  width: number
  height: number
  quantity: number
  edges: { top?: boolean; bottom?: boolean; left?: boolean; right?: boolean }
  excludeFromCutting?: boolean
  highlightColor?: string
}

function pushStep(steps: AssemblyStep[], step: AssemblyStep): void {
  if (!(step.minutes > 0)) return
  steps.push({ ...step, minutes: Math.round(step.minutes * 10) / 10 })
}

export type OverlayFrontLeafCounts = {
  tallDoors: number
  smallDoors: number
  drawerFronts: number
}

function isCombinedFirstCutName(name: string): boolean {
  return name.includes('комбинирано')
}

function finishedFrontHeightMm(cutHeightMm: number): number {
  return cutHeightMm + DOOR_FINISHED_BANDING_MM
}

/** Installed door leaves and drawer fronts. Skip combined first-cut boards. */
export function overlayFrontLeafCounts(
  panels: AssemblyPanelInput[],
  minFinishedHeightMm: number,
): OverlayFrontLeafCounts {
  const min = minFinishedHeightMm > 0 ? minFinishedHeightMm : TALL_DOOR_MIN_HEIGHT_MM
  const counts: OverlayFrontLeafCounts = { tallDoors: 0, smallDoors: 0, drawerFronts: 0 }
  for (const p of panels) {
    if (isCombinedFirstCutName(p.name)) continue
    const qty = Math.max(0, p.quantity)
    if (p.role === 'door') {
      const finishedH = p.highlightColor === 'order' ? p.height : finishedFrontHeightMm(p.height)
      if (finishedH > min) counts.tallDoors += qty
      else counts.smallDoors += qty
    } else if (p.role === 'drawer-front') {
      counts.drawerFronts += qty
    }
  }
  return counts
}

/** Finished door height (cut + banding). Skip combined first-cut boards. */
export function tallDoorLeafCount(
  panels: AssemblyPanelInput[],
  minFinishedHeightMm: number,
): number {
  return overlayFrontLeafCounts(panels, minFinishedHeightMm).tallDoors
}

/**
 * Build the assembly time list from the workshop settings.
 * Add new operations here when new assembly steps are defined.
 */
export function collectCabinetAssembly(input: {
  settings: AssemblyTimeSettings
  panels: AssemblyPanelInput[]
  width: number
  height: number
  depth: number
  hasLegs: boolean
  hasTopRails: boolean
  /** How many front+back rail pairs (1 per column). */
  topRailPairCount?: number
  /** One hanging fascia per bay (sink cabinet), instead of a top or rail pair. */
  hasFrontFascia?: boolean
  frontFasciaCount?: number
  hasTop: boolean
  /** What the top board is called in the steps, when it is not a worktop-style плот. */
  topName?: string
  /** Covering top on the sides, held with plastic corners from inside. */
  topWithCorners?: boolean
  /** Wall cabinet: sides cover inner top and bottom — own prepare + carcass times. */
  isWallCabinet?: boolean
  plinthCount: number
  hasBack: boolean
  /** Drive nails through the hardboard. Adds time on top of placing the back. */
  nailBack?: boolean
  /** Full-height divider centers from the outer left, for joints and nail lines. */
  backDividerCentersMm?: number[]
  backPartialLengthsMm?: number[]
  backShelfLengthsMm?: number[]
  /** Plinth height left uncovered by the back. */
  backPlinthMm?: number
  shelfCount: number
  doorCount: number
  /** The door is the front of a bottle rack: no hinges, the rack's own time instead. */
  bottlePullout?: boolean
  /** The place of a dishwasher: no carcass, only its front (when built in) and the legs beside it. */
  dishwasher?: { front: boolean; legs: number }
  /** A wall cabinet with a cooker hood under it. */
  hood?: boolean
  /** An LED strip under it. */
  led?: boolean
  drawerCount: number
  hasClothesRail: boolean
  clothesRailCount?: number
  clothesRailLengthMm?: number
  fixedShelfCount?: number
  /** The bottom sits between the sides, so its place is drawn on them. */
  bottomBetweenSides?: boolean
  /** How hard it is to measure where the drawer fronts come (chosen with the drawers). */
  drawerMeasureLevel?: DrawerMeasureLevel
  /** The slide lines on the bench: for each, how many boards it crosses at once. */
  slideStrokes?: number[]
  partitionCount?: number
  /** Soft-close slides: 6 min per drawer on the sides, plus a project-wide groove on the taller rails. */
  softCloseDrawers?: boolean
  /** Bought doors and drawer fronts: skip remnants and router; keep hinge hang and fitting the front. */
  externalDoors?: boolean
  /** Sliding wardrobe: tracks + per-door D1L/D2 and soft-close. */
  slidingDoorCount?: number
  /** Edge banding already finished — skip knocking/sanding after glue. */
  skipEdgeFinishing?: boolean
}): { steps: AssemblyStep[]; minutes: number } {
  const s = input.settings
  const steps: AssemblyStep[] = []
  const classified = classifyCabinetSize(
    { width: input.width, height: input.height, depth: input.depth },
    s,
  )
  const tier = classified.tier
  const size = formatCabinetSizeBreakdown(classified)
  const partitions = Math.max(0, input.partitionCount ?? 0)
  const fixedN = Math.max(0, input.fixedShelfCount ?? 0)
  const railN = input.clothesRailCount ?? (input.hasClothesRail ? 1 : 0)
  const markPerFace = s.partitionLineMinutes ?? DEFAULT_ASSEMBLY_TIME_SETTINGS.partitionLineMinutes
  const fixedMarkPer = s.fixedShelfLineMinutes ?? DEFAULT_ASSEMBLY_TIME_SETTINGS.fixedShelfLineMinutes
  const detailMarkPer = pickTier(
    tier,
    s.partitionDetailMarkSmallMinutes ?? DEFAULT_ASSEMBLY_TIME_SETTINGS.partitionDetailMarkSmallMinutes,
    s.partitionDetailMarkMediumMinutes ?? DEFAULT_ASSEMBLY_TIME_SETTINGS.partitionDetailMarkMediumMinutes,
    s.partitionDetailMarkLargeMinutes ?? DEFAULT_ASSEMBLY_TIME_SETTINGS.partitionDetailMarkLargeMinutes,
  )
  const sizeWord = OVERALL_TIER_BG[tier]
  const topCaption = markTopCaption(input)

  // One line per partition or fixed shelf: drawn on both boards at once when they lie on the
  // bench together; otherwise once on each, with the swap in between.
  if (partitions > 0 && markPerFace > 0) {
    const pages = partitionPagesPhrase(partitions)
    // The top (or the rails, a fascia) is drawn together with the bottom when both fit on the bench.
    const otherDepth = input.hasTop || input.isWallCabinet ? input.depth : 100
    const together = benchFitsTwo(input.width, input.depth, otherDepth)
    if (together) {
      const minutes = (markPerFace + LINE_ACROSS_EXTRA_SECONDS / 60) * partitions
      pushExact(steps, {
        id: 'mark-partition-bottom',
        kind: 'mark',
        label:
          partitions === 1
            ? `Начертаване на разделителна страница на дъното и ${topCaption}`
            : `Начертаване на разделителни страници на дъното и ${topCaption}`,
        minutes,
        quantity: partitions,
        unitOne: 'страница',
        unitMany: 'страници',
        calc: `${pages} × (${secText(markPerFace * 60)} + ${secText(LINE_ACROSS_EXTRA_SECONDS)} през двете) = ${secText(minutes * 60)}`,
        hint: `дъното и ${topCaption} лежат заедно на масата · линиите минават от край до край през двете`,
      })
    } else {
      const minutes = markPerFace * partitions
      const faceCalc = `${pages} × ${minText(markPerFace)} = ${minText(minutes)}`
      pushExact(steps, {
        id: 'mark-partition-bottom',
        kind: 'mark',
        label: partitions === 1 ? 'Начертаване на разделителна страница на дъното' : 'Начертаване на разделителни страници на дъното',
        minutes,
        quantity: partitions,
        unitOne: 'страница',
        unitMany: 'страници',
        calc: faceCalc,
        hint: 'дъното и плотът не се събират заедно на масата',
      })
      const swap = benchSwapSeconds(input.width)
      pushExact(steps, {
        id: 'mark-partition-top-swap',
        kind: 'mark',
        label: `Смяна на дъното с ${topCaption} на масата`,
        minutes: swap / 60,
        calc: secText(swap),
        hint: `махаш дъното, облягаш го на стената и слагаш ${topCaption} · ${formatQty(input.width / 10)} см дълго`,
      })
      pushExact(steps, {
        id: 'mark-partition-top',
        kind: 'mark',
        label:
          partitions === 1
            ? `Начертаване на разделителна страница на ${topCaption}`
            : `Начертаване на разделителни страници на ${topCaption}`,
        minutes,
        quantity: partitions,
        unitOne: 'страница',
        unitMany: 'страници',
        calc: faceCalc,
        hint: 'още 1 мин на страница, защото се чертае отделно',
      })
    }
  }

  // The bottom (when it sits between the sides) and each fixed shelf: two pencil lines on both
  // sides, 1 min each when the two sides lie on the bench together. Otherwise each side is drawn
  // on its own (twice the time), with one swap of the sides at the wall for the whole cabinet.
  const sidesTogether = benchFitsTwo(input.height, input.depth)
  const sideHint = sidesTogether
    ? 'двете страници лежат заедно на масата · линиите минават през двете'
    : 'двете страници не се събират на масата: всяка се чертае отделно'
  let sidesDrawn = false
  /** One line across both sides lying together: 10 s more than on one side. */
  const acrossExtra = LINE_ACROSS_EXTRA_SECONDS / 60
  if (input.bottomBetweenSides && fixedMarkPer > 0) {
    const minutes = sidesTogether ? fixedMarkPer + acrossExtra : fixedMarkPer * 2
    sidesDrawn = true
    pushExact(steps, {
      id: 'mark-bottom',
      kind: 'mark',
      label: 'Начертаване на дъното на страниците',
      minutes,
      calc: sidesTogether
        ? `2 линии през двете страници наведнъж: ${secText(fixedMarkPer * 60)} + ${secText(LINE_ACROSS_EXTRA_SECONDS)} = ${secText(minutes * 60)}`
        : `2 страници × ${secText(fixedMarkPer * 60)} = ${secText(minutes * 60)}`,
      hint: `дъното стои между страниците: две линии, на дебелината му · ${sideHint}`,
    })
  }
  if (fixedN > 0 && fixedMarkPer > 0) {
    const shelves = fixedN === 1 ? '1 фиксиран рафт' : `${formatQty(fixedN)} фиксирани рафта`
    const per = sidesTogether ? fixedMarkPer + acrossExtra : fixedMarkPer * 2
    const minutes = per * fixedN
    sidesDrawn = true
    pushExact(steps, {
      id: 'mark-fixed-shelf',
      kind: 'mark',
      label: fixedN === 1 ? 'Начертаване на фиксиран рафт' : 'Начертаване на фиксирани рафтове',
      minutes,
      quantity: fixedN,
      unitOne: 'рафт',
      unitMany: 'рафта',
      calc: sidesTogether
        ? `${shelves} × (${secText(fixedMarkPer * 60)} + ${secText(LINE_ACROSS_EXTRA_SECONDS)} през двете) = ${secText(minutes * 60)}`
        : `${shelves} × 2 страници × ${secText(fixedMarkPer * 60)} = ${secText(minutes * 60)}`,
      hint: `две линии на рафт, на дебелината му · ${sideHint}`,
    })
  }
  if (input.drawerCount > 0) {
    // Each drawer's slides: the cabinet's size, the fronts of its own stack and its place in it.
    // Two stacks alike (one each side of a divider) have their slides at the same heights, so
    // the second is measured once with the first: only its lines are drawn.
    const stacks = new Map<string, number[]>()
    for (const panel of input.panels.filter((item) => item.role === 'drawer-front')) {
      const zone = /\(([^)]*)\)/.exec(panel.name)?.[1] ?? ''
      const list = stacks.get(zone) ?? []
      for (let i = 0; i < Math.max(0, panel.quantity); i++) list.push(Math.round(panel.height))
      stacks.set(zone, list)
    }
    const rows: SlideRow[] = []
    for (const heights of stacks.values()) {
      heights.forEach((_, i) => rows.push({ key: `slide|${input.height}|${input.depth}|${heights.join(',')}|${i}` }))
    }
    while (rows.length < input.drawerCount) rows.push({ key: `slide|${input.height}|${input.depth}|drawer-${rows.length}` })
    rows.length = Math.min(rows.length, input.drawerCount)
    const level = input.drawerMeasureLevel ?? 'easy'
    for (const step of slideMarkingSteps(rows, { level, together: sidesTogether, strokes: input.slideStrokes }).steps) pushExact(steps, step)
    sidesDrawn = true
  }
  if (sidesDrawn && !sidesTogether) {
    const swap = benchSwapSeconds(input.height)
    pushExact(steps, {
      id: 'mark-sides-swap',
      kind: 'mark',
      label: 'Смяна на страницата на масата',
      minutes: swap / 60,
      calc: secText(swap),
      hint: `веднъж на шкаф: махаш едната страница, облягаш я на стената и слагаш другата · ${formatQty(input.height / 10)} см висока`,
    })
  }

  if (partitions > 0 && detailMarkPer > 0) {
    const extra = detailMarkPer * partitions
    const extraCalc = `${partitionPagesPhrase(partitions)} × ${minText(detailMarkPer)} (${sizeWord} шкаф) = ${minText(extra)}`
    const extraHint = `${size} · по ${minText(detailMarkPer)} на разделителна страница, защото разделителите усложняват чертежа`
    if (railN > 0) {
      pushStep(steps, {
        id: 'mark-clothes-rail',
        kind: 'mark',
        label: 'Начертаване за лост за дрехи',
        minutes: extra,
        quantity: partitions,
        unitOne: 'страница',
        unitMany: 'страници',
        calc: extraCalc,
        hint: extraHint,
      })
    }
  }

  if (input.hasLegs) {
    pushStep(steps, {
      id: 'legs',
      label: 'Слагане на 4 крачета на дъното',
      minutes: s.installLegsMinutes,
      hint: '4 крачета на дъното',
    })
  }

  if (input.plinthCount > 0) {
    const per = pickTier(tier, s.plinthSmallMinutes, s.plinthMediumMinutes, s.plinthLargeMinutes)
    const n = input.plinthCount
    pushStep(steps, {
      id: 'plinth',
      label: n === 1 ? 'Слагане на цокъл към дъното' : 'Слагане на цокли към дъното',
      minutes: per * n,
      quantity: n,
      unitOne: 'цокъл',
      unitMany: 'цокъла',
      hint: size,
    })
  }

  if (input.isWallCabinet) {
    pushStep(steps, {
      id: 'prepare-wall-sides',
      label: 'Приготвяне на страниците за сглобяване',
      minutes: s.prepareWallSidesMinutes ?? DEFAULT_ASSEMBLY_TIME_SETTINGS.prepareWallSidesMinutes,
      hint: 'горен шкаф — двете страници',
    })
    pushStep(steps, {
      id: 'wall-carcass',
      label: 'Сглобяване на страниците с плота и дъното',
      minutes: s.assembleWallCarcassMinutes ?? DEFAULT_ASSEMBLY_TIME_SETTINGS.assembleWallCarcassMinutes,
      hint: 'горен шкаф — плотът и дъното между страниците',
    })
  } else if (!input.dishwasher) {
    pushStep(steps, {
      id: 'sides-bottom',
      label: 'Сглобяване на страниците към дъното',
      minutes: pickTier(
        tier,
        s.sidesToBottomSmallMinutes,
        s.sidesToBottomMediumMinutes,
        s.sidesToBottomLargeMinutes,
      ),
      hint: size,
    })
  }

  if (input.hasTopRails) {
    const pairs = Math.max(1, input.topRailPairCount ?? 1)
    pushStep(steps, {
      id: 'top-rails',
      label: pairs === 1 ? 'Сглобяване на 2 бленди горе' : `Сглобяване на бленди горе (${pairs} колони)`,
      minutes: s.assembleTopRailsMinutes * pairs,
      quantity: pairs * 2,
      unitOne: 'бленда',
      unitMany: 'бленди',
      hint: pairs === 1 ? 'предна и задна бленда между страниците' : 'предна и задна бленда във всяка колона',
    })
  }

  if (input.hasFrontFascia) {
    const n = Math.max(1, input.frontFasciaCount ?? 1)
    pushStep(steps, {
      id: 'front-fascia',
      label: n === 1 ? 'Сглобяване на бленда надолу' : `Сглобяване на бленди надолу (${n} колони)`,
      minutes: (s.installFrontFasciaMinutes ?? DEFAULT_ASSEMBLY_TIME_SETTINGS.installFrontFasciaMinutes) * n,
      quantity: n,
      unitOne: 'бленда',
      unitMany: 'бленди',
      hint: 'бленда за мивка, 3 мм навътре от предния край',
    })
  }

  if (input.hasTop && !input.isWallCabinet) {
    const corners = Boolean(input.topWithCorners)
    pushStep(steps, {
      id: corners ? 'top-corners' : 'top',
      label: corners ? 'Слагане на плот с ъгълчета' : `Слагане на ${input.topName ?? 'плот'}`,
      minutes: pickTier(
        tier,
        corners
          ? (s.topCornersSmallMinutes ?? DEFAULT_ASSEMBLY_TIME_SETTINGS.topCornersSmallMinutes)
          : s.topSmallMinutes,
        corners
          ? (s.topCornersMediumMinutes ?? DEFAULT_ASSEMBLY_TIME_SETTINGS.topCornersMediumMinutes)
          : s.topMediumMinutes,
        corners
          ? (s.topCornersLargeMinutes ?? DEFAULT_ASSEMBLY_TIME_SETTINGS.topCornersLargeMinutes)
          : s.topLargeMinutes,
      ),
      hint: corners ? `${size} · ъгълчета отвътре` : size,
    })
  }

  if (!input.skipEdgeFinishing) {
    for (const panel of input.panels) {
      if (panel.excludeFromCutting) continue
      const minutes = calculatePanelEdgeBandingTime(
        panel.width,
        panel.height,
        panel.edges,
        panel.quantity,
        s.edgeBanding,
      )
      pushStep(steps, {
        id: `edge:${panel.role}:${panel.name}`,
        label: `Обработка на кант — ${panel.name}`,
        minutes,
        quantity: panel.quantity,
        unitOne: 'бр.',
        unitMany: 'бр.',
        hint: 'изчукване и шлайфане след лепене според дължината на страната',
      })
    }
  }

  if (input.shelfCount > 0) {
    const n = input.shelfCount
    const { full, repeat, swap } = shelfPinMarkSeconds(input.height, input.depth)
    // Each shelf's spot: the cabinet's height and depth plus where in it the shelf sits.
    const spots = input.panels.flatMap((panel) => panel.pinRows ?? [])
    const rows: ShelfPinRow[] = Array.from({ length: n }, (_, i) => ({
      key: `${input.height}|${input.depth}|${spots[i] ?? `shelf-${i}`}`,
      fullSeconds: full,
      repeatSeconds: repeat,
    }))
    for (const step of shelfPinMarkingSteps(rows).steps) pushExact(steps, step)
    const where = swap
      ? `по една страница на масата (над ${BENCH_TWO_SIDES_MAX_DEPTH_MM / 10} см дълбок и над ${BENCH_TWO_SIDES_MAX_HEIGHT_MM / 10} см висок)`
      : 'двете страници заедно на масата'
    pushExact(steps, {
      id: 'shelf-pins-dent',
      label: 'Рафтоносачи: център с шило и чук',
      minutes: (SHELF_PIN_DENT_SECONDS * n) / 60,
      quantity: n,
      unitOne: 'рафт',
      unitMany: 'рафта',
      calc: `${shelfQty(n)} × ${secText(SHELF_PIN_DENT_SECONDS)} = ${secText(SHELF_PIN_DENT_SECONDS * n)}`,
      hint: `4 рафтоносача на рафт · ${where}`,
    })
    pushExact(steps, {
      id: 'shelf-pins-drill',
      label: 'Рафтоносачи: пробиване с бургия 4,5',
      minutes: (SHELF_PIN_DRILL_SECONDS * n) / 60,
      quantity: n,
      unitOne: 'рафт',
      unitMany: 'рафта',
      calc: `${shelfQty(n)} × ${secText(SHELF_PIN_DRILL_SECONDS)} = ${secText(SHELF_PIN_DRILL_SECONDS * n)}`,
      hint: '4 дупки на рафт',
    })
    pushExact(steps, {
      id: 'shelf-pins',
      label: 'Набиване на рафтоносачите с чук',
      minutes: (SHELF_PIN_KNOCK_SECONDS * n) / 60,
      quantity: n,
      unitOne: 'рафт',
      unitMany: 'рафта',
      calc: `${shelfQty(n)} × ${secText(SHELF_PIN_KNOCK_SECONDS)} = ${secText(SHELF_PIN_KNOCK_SECONDS * n)}`,
      hint: '4 рафтоносача на рафт',
    })
  }

  if ((input.fixedShelfCount ?? 0) > 0) {
    const n = input.fixedShelfCount ?? 0
    const per = pickTier(tier, s.topSmallMinutes, s.topMediumMinutes, s.topLargeMinutes)
    pushStep(steps, {
      id: 'fixed-shelf',
      label: n === 1 ? 'Сглобяване на фиксиран рафт към страниците' : 'Сглобяване на фиксирани рафтове към страниците',
      minutes: per * n,
      quantity: n,
      unitOne: 'рафт',
      unitMany: 'рафта',
      hint: 'винтове 5×60 през страниците',
    })
  }

  if ((input.partitionCount ?? 0) > 0) {
    const n = input.partitionCount ?? 0
    const per = s.partitionInstallMinutes ?? DEFAULT_ASSEMBLY_TIME_SETTINGS.partitionInstallMinutes
    pushStep(steps, {
      id: 'partition',
      label: n === 1 ? 'Сглобяване на разделителна страница' : 'Сглобяване на разделителни страници',
      minutes: per * n,
      quantity: n,
      unitOne: 'страница',
      unitMany: 'страници',
      hint: 'сяда на дъното и под плота, винтове 5×60',
    })
  }

  if (input.hasBack) {
    const large = isLargeBack(input.width, input.height, s)
    const minutes = large ? s.backLargeMinutes : s.backSmallMinutes
    pushStep(steps, {
      id: 'back',
      label: 'Слагане на гръб',
      minutes,
      hint: large
        ? `голям · над ${s.backLargeMinHeightMm ?? BACK_LARGE_MIN_HEIGHT_MM} мм висок и над ${s.backLargeMinWidthMm ?? BACK_LARGE_MIN_WIDTH_MM} мм широк`
        : 'малък шкаф',
    })
    if (input.nailBack) {
      const cut = hardboardCutSize(input.width, input.height, input.backPlinthMm ?? 0)
      const nailSeconds = s.backNailSeconds ?? BACK_NAIL_SECONDS
      const jointSeconds = s.backJointNailSeconds ?? BACK_JOINT_NAIL_SECONDS
      const plan = planHardboardBack({
        width: cut.width,
        height: cut.height,
        dividerCentersMm: input.backDividerCentersMm,
        partialLengthsMm: input.backPartialLengthsMm,
        shelfLengthsMm: input.backShelfLengthsMm,
        nailSeconds,
        jointNailSeconds: jointSeconds,
      })
      const pieceNote =
        plan.pieces.length > 1
          ? `${plan.pieces.length} фазера: ${plan.pieces.map((piece) => `${formatMm(piece.width)} мм`).join(', ')}`
          : '1 фазер'
      const straightPart = `${plan.straightNails} × ${nailSeconds} сек`
      const jointPart = plan.jointNails > 0 ? ` + ${plan.jointNails} × ${jointSeconds} сек` : ''
      pushStep(steps, {
        id: 'back-nails',
        label: 'Коване на гърба с пирони',
        minutes: plan.minutes,
        quantity: plan.straightNails + plan.jointNails,
        unitOne: 'пирон',
        unitMany: 'пирона',
        hint: `${pieceNote} · през ${BACK_NAIL_SPACING_MM / 10} см · над ${BACK_PIECE_MAX_WIDTH_MM} мм се дели на разделителната страница`,
        calc: `${straightPart}${jointPart} = ${minText(plan.minutes)}`,
      })
    }
  }

  if (railN > 0) {
    const len = Math.max(0, Math.round(input.clothesRailLengthMm ?? 0))
    pushStep(steps, {
      id: 'clothes-rail-console',
      label: 'Слагане на конзоли за лост',
      minutes: s.clothesRailConsoleMinutes * railN,
      quantity: railN,
      unitOne: 'лост',
      unitMany: 'лоста',
      hint: 'една двойка конзоли на лост',
    })
    pushStep(steps, {
      id: 'clothes-rail-cut',
      label: 'Срязване на лоста за дрехи',
      minutes: s.clothesRailCutMinutes * railN,
      quantity: railN,
      unitOne: 'лост',
      unitMany: 'лоста',
      hint: len > 0 ? `лост ${len} мм` : 'срязване на лоста',
    })
    pushStep(steps, {
      id: 'clothes-rail-install',
      label: 'Слагане на лоста при сглобяване',
      minutes: s.clothesRailInstallMinutes * railN,
      quantity: railN,
      unitOne: 'лост',
      unitMany: 'лоста',
      hint: 'лостът се слага в конзолите',
    })
  }

  if (input.drawerCount > 0) {
    const n = input.drawerCount
    const soft = !!input.softCloseDrawers
    const slides = n * 2
    pushExact(steps, {
      id: 'drawer-guides-sides',
      label: 'Водачите на страниците: по 3 винта',
      minutes: (slides * SLIDE_SCREWS_SECONDS) / 60,
      quantity: slides,
      unitOne: 'водач',
      unitMany: 'водача',
      calc: `${formatQty(slides)} водача × ${secText(SLIDE_SCREWS_SECONDS)} = ${secText(slides * SLIDE_SCREWS_SECONDS)}`,
      hint: `${soft ? 'водачи с плавно прибиране' : 'ролкови водачи'} · винт в първата дупка, в последната и в средата`,
    })
    if (soft) {
      const first = s.softCloseGrooveFirstPairMinutes ?? DEFAULT_ASSEMBLY_TIME_SETTINGS.softCloseGrooveFirstPairMinutes
      const extra = s.softCloseGrooveExtraPairMinutes ?? DEFAULT_ASSEMBLY_TIME_SETTINGS.softCloseGrooveExtraPairMinutes
      pushStep(
        steps,
        rescaleProjectScopedStep(
          {
            id: 'soft-close-groove',
            label: 'Канал на високите царги за плавно прибиране',
            minutes: 0,
            quantity: n,
            unitOne: 'чифт',
            unitMany: 'чифта',
            hint: 'за целия проект · канал на по-високата царга, така работят водачите с плавно прибиране',
            projectFirstExtra: { firstMinutes: first, extraMinutes: extra },
          },
          n,
        ),
      )
    }
    pushStep(steps, {
      id: 'drawer-box',
      label: 'Сглобяване на кутията на чекмеджето',
      minutes: s.assembleDrawerBoxMinutes * n,
      quantity: n,
      unitOne: 'чекмедже',
      unitMany: 'чекмеджета',
    })
    pushStep(steps, {
      id: 'drawer-back',
      label: 'Фазерът на чекмеджето с такер',
      minutes: s.attachDrawerBackMinutes * n,
      quantity: n,
      unitOne: 'чекмедже',
      unitMany: 'чекмеджета',
    })
    pushStep(steps, {
      id: 'drawer-runners',
      label: 'Слагане на водачите върху чекмеджето',
      minutes: s.attachDrawerRunnersMinutes * n,
      quantity: n,
      unitOne: 'чекмедже',
      unitMany: 'чекмеджета',
    })
    pushStep(steps, {
      id: 'drawer-front',
      label: 'Слагане на чело и регулация',
      minutes: s.installDrawerFrontMinutes * n,
      quantity: n,
      unitOne: 'чекмедже',
      unitMany: 'чекмеджета',
      hint: 'пробиване, слагане на челото и регулация на фугите',
    })
  }

  const threshold = s.tallDoorMinHeightMm ?? TALL_DOOR_MIN_HEIGHT_MM
  const leaves = overlayFrontLeafCounts(input.panels, threshold)
  if (input.doorCount > 0 && leaves.tallDoors + leaves.smallDoors === 0) {
    leaves.smallDoors = input.doorCount
  }
  if (input.drawerCount > 0 && leaves.drawerFronts === 0) {
    leaves.drawerFronts = input.drawerCount
  }
  const boughtDoors = input.externalDoors === true
  const smallDoorEdgeN = boughtDoors ? 0 : leaves.smallDoors
  const drawerEdgeN = boughtDoors ? 0 : leaves.drawerFronts
  const smallEdgePer =
    s.frontEdgeTakeSmallMinutes ?? DEFAULT_ASSEMBLY_TIME_SETTINGS.frontEdgeTakeSmallMinutes
  const tallEdgePer =
    s.frontEdgeTakeTallMinutes ?? DEFAULT_ASSEMBLY_TIME_SETTINGS.frontEdgeTakeTallMinutes
  const smallHangPer =
    s.installDoorSmallMinutes ?? DEFAULT_ASSEMBLY_TIME_SETTINGS.installDoorSmallMinutes
  const tallHangPer =
    s.installDoorTallMinutes ?? DEFAULT_ASSEMBLY_TIME_SETTINGS.installDoorTallMinutes
  const routerPer = s.tallDoorRouterMinutes ?? DEFAULT_ASSEMBLY_TIME_SETTINGS.tallDoorRouterMinutes

  if (smallDoorEdgeN > 0 && smallEdgePer > 0) {
    pushStep(steps, {
      id: 'front-edge-take-small',
      label: 'Взимане на 4 ръбчета — малка врата',
      minutes: smallEdgePer * smallDoorEdgeN,
      quantity: smallDoorEdgeN,
      unitOne: 'врата',
      unitMany: 'врати',
      hint: `малка врата · до ${threshold} мм`,
    })
  }
  if (drawerEdgeN > 0 && smallEdgePer > 0) {
    pushStep(steps, {
      id: 'front-edge-take-drawer',
      label: 'Взимане на 4 ръбчета — чело',
      minutes: smallEdgePer * drawerEdgeN,
      quantity: drawerEdgeN,
      unitOne: 'чело',
      unitMany: 'чела',
      hint: `чело на чекмедже · до ${threshold} мм`,
    })
  }
  if (!boughtDoors && leaves.tallDoors > 0 && tallEdgePer > 0) {
    pushStep(steps, {
      id: 'front-edge-take-tall',
      label: 'Взимане на 4 ръбчета — висока врата',
      minutes: tallEdgePer * leaves.tallDoors,
      quantity: leaves.tallDoors,
      unitOne: 'врата',
      unitMany: 'врати',
      hint: `готова врата над ${threshold} мм`,
    })
  }
  if (input.dishwasher?.front) {
    pushStep(steps, {
      id: 'dishwasher-front',
      label: 'Слагане на челото на миялната',
      minutes: s.installDishwasherFrontMinutes ?? DEFAULT_ASSEMBLY_TIME_SETTINGS.installDishwasherFrontMinutes,
      quantity: 1,
      unitOne: 'чело',
      unitMany: 'чела',
      hint: 'хваща се на вратата на машината, с регулацията',
    })
  }
  if (input.dishwasher && input.dishwasher.legs > 0) {
    const n = input.dishwasher.legs
    pushStep(steps, {
      id: 'end-leg',
      label: n === 1 ? 'Слагане на крак до миялната' : 'Слагане на крака до миялната',
      minutes: (s.installEndLegMinutes ?? DEFAULT_ASSEMBLY_TIME_SETTINGS.installEndLegMinutes) * n,
      quantity: n,
      unitOne: 'крак',
      unitMany: 'крака',
      hint: 'изправя се под края на плота и се хваща за него',
    })
  }
  if (input.hood) {
    pushStep(steps, {
      id: 'hood',
      label: 'Слагане на абсорбатора',
      minutes: s.installHoodMinutes ?? DEFAULT_ASSEMBLY_TIME_SETTINGS.installHoodMinutes,
      quantity: 1,
      unitOne: 'абсорбатор',
      unitMany: 'абсорбатора',
      hint: 'хваща се под шкафа, с тръбата',
    })
  }
  if (input.led) {
    pushStep(steps, {
      id: 'led',
      label: 'Лед осветление под шкафа',
      minutes: s.installLedMinutes ?? DEFAULT_ASSEMBLY_TIME_SETTINGS.installLedMinutes,
      quantity: 1,
      unitOne: 'лента',
      unitMany: 'ленти',
      hint: 'лайсната, лентата в нея и капачката, с кабела',
    })
  }
  if (input.bottlePullout) {
    pushStep(steps, {
      id: 'bottle-pullout',
      label: 'Слагане на механизма за бутилки',
      minutes: s.installBottlePulloutMinutes ?? DEFAULT_ASSEMBLY_TIME_SETTINGS.installBottlePulloutMinutes,
      quantity: 1,
      unitOne: 'механизъм',
      unitMany: 'механизма',
      hint: 'с челото и регулацията',
    })
  }
  const hung = !input.bottlePullout && !input.dishwasher
  if (hung && leaves.smallDoors > 0 && smallHangPer > 0) {
    pushStep(steps, {
      id: 'door-hinge-small',
      label: 'Пробиване на панти и слагане — малка врата',
      minutes: smallHangPer * leaves.smallDoors,
      quantity: leaves.smallDoors,
      unitOne: 'врата',
      unitMany: 'врати',
      hint: `готова врата до ${threshold} мм`,
    })
  }
  if (hung && leaves.tallDoors > 0 && tallHangPer > 0) {
    pushStep(steps, {
      id: 'door-hinge-tall',
      label: 'Пробиване на панти и слагане — висока врата',
      minutes: tallHangPer * leaves.tallDoors,
      quantity: leaves.tallDoors,
      unitOne: 'врата',
      unitMany: 'врати',
      hint: `готова врата над ${threshold} мм`,
    })
  }
  if (!boughtDoors && leaves.tallDoors > 0 && routerPer > 0) {
    pushStep(steps, {
      id: 'tall-door-router',
      label: 'Оправяне на кант с фреза — висока врата',
      minutes: routerPer * leaves.tallDoors,
      quantity: leaves.tallDoors,
      unitOne: 'врата',
      unitMany: 'врати',
      hint: `готова врата над ${threshold} мм`,
    })
  }

  const slidingN = Math.max(0, input.slidingDoorCount ?? 0)
  if (slidingN > 0) {
    const upperMin = s.installUpperTrackMinutes ?? DEFAULT_ASSEMBLY_TIME_SETTINGS.installUpperTrackMinutes
    const lowerMin = s.installLowerTrackMinutes ?? DEFAULT_ASSEMBLY_TIME_SETTINGS.installLowerTrackMinutes
    const doorHwMin =
      s.installSlidingDoorHardwareMinutes ?? DEFAULT_ASSEMBLY_TIME_SETTINGS.installSlidingDoorHardwareMinutes
    pushStep(steps, {
      id: 'sliding-upper-track',
      label: 'Слагане на горна релса',
      minutes: upperMin,
      quantity: 1,
      unitOne: 'релса',
      unitMany: 'релси',
      hint: '3 м прът, отрязан по широчината',
    })
    pushStep(steps, {
      id: 'sliding-lower-track',
      label: 'Слагане на долна релса',
      minutes: lowerMin,
      quantity: 1,
      unitOne: 'релса',
      unitMany: 'релси',
      hint: '3 м прът, 20 мм навътре от канта на дъното',
    })
    pushStep(steps, {
      id: 'sliding-door-hardware',
      label: 'Кант дръжки и плавно прибиране',
      minutes: doorHwMin * slidingN,
      quantity: slidingN,
      unitOne: 'врата',
      unitMany: 'врати',
      hint: 'D1L/D2 профили + механизъм MVP-005 и плавно прибиране',
    })
  }

  const minutes = assemblyMinutesFromSteps(steps)
  return { steps, minutes }
}

/**
 * Calculate total drawer assembly time (in minutes).
 * This includes:
 * - Assembling the drawer box
 * - Attaching the back panel
 * - Installing runners/guides
 * - Installing and adjusting the front
 * 
 * @param drawerCount Number of drawers
 * @param settings Assembly time settings
 * @returns Total time in minutes
 */
export function calculateDrawerAssemblyTime(
  drawerCount: number,
  settings: AssemblyTimeSettings,
): number {
  if (drawerCount === 0) return 0
  
  const timePerDrawer =
    settings.assembleDrawerBoxMinutes +
    settings.attachDrawerBackMinutes +
    settings.attachDrawerRunnersMinutes +
    settings.installDrawerFrontMinutes +
    (settings.frontEdgeTakeSmallMinutes ?? DEFAULT_ASSEMBLY_TIME_SETTINGS.frontEdgeTakeSmallMinutes)
  
  return timePerDrawer * drawerCount
}

/**
 * Format time in minutes to a human-readable string.
 */
export function formatAssemblyTime(minutes: number): string {
  return formatMinutes(minutes)
}
