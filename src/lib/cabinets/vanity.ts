import {
  collectCabinetAssembly,
  DEFAULT_ASSEMBLY_TIME_SETTINGS,
  type AssemblyStep,
  type AssemblyTimeSettings,
} from '@/lib/assembly-time'
import { confirmatCount, fastenerLine, KITCHEN_BASE_SCREWS_RAILS, SCREW_5X60 } from './hardware'
import { BACK_EDGE_GAP_MM, DEFAULT_HARDBOARD_THICKNESS, hardboardCutSize } from './materials'
import { DEFAULT_HARDWARE_SETTINGS } from '@/lib/settings'
import {
  DEFAULT_NIGHTSTAND_PARAMS,
  generatePlinthCabinet,
  measureNightstand,
  parseNightstandParams,
  type NightstandParams,
} from './nightstand'
import type { RuleBlock } from './rule-text'
import { edges, type CabinetGeneratorResult, type CabinetTypeDefinition, type GeneratedPanel } from './types'
import { formatMm } from '../utils'
import type { InteriorLayout, PartitionSpec, RailedBox } from './zones'

export const VANITY_TYPE_ID = 'vanity'

/** Where the sitting opening is. `none` is a wide nightstand. */
export type VanityKnee = 'none' | 'middle' | 'left' | 'right'
/** One half is a single panel to the floor, without a pedestal. */
export type VanityLegSide = 'none' | 'left' | 'right'

/** Rear fascia in the knee opening, instead of a hardboard back. Usually 250–300 mm. */
export const VANITY_BACK_RAIL_MM = 280
/** Putting in the rear fascia across the knee opening. */
export const VANITY_KNEE_FASCIA_MINUTES = 15

import { VANITY_MIRROR_BOARD_MM, vanityMirrorArea } from './mirror'
export { VANITY_MIRROR_BOARD_MM, vanityMirrorArea }

/**
 * A new vanity mirror: 120 mm above the top, so things on it do not touch the glass and a light
 * behind shows below it too; 60 mm under the board's edge and 80 mm in from each side.
 */
export const VANITY_MIRROR_GAPS = { left: 80, right: 80, top: 60, bottom: 120 } as const

/** Clear width of a pedestal, so a drawer can still be made. */
export const VANITY_MIN_PEDESTAL_MM = 200
/** Clear sitting opening. */
export const VANITY_MIN_KNEE_MM = 280

export interface VanityParams extends NightstandParams {
  knee: VanityKnee
  /** Asked clear width of the opening. The built width is clamped to what fits. */
  kneeWidth: number
  /** When set, that half is one panel (a leg), not a pedestal. */
  legSide: VanityLegSide
  /** Height of the rear fascia across the knee opening. */
  backRailHeight: number
}

export const DEFAULT_VANITY_PARAMS: VanityParams = {
  ...DEFAULT_NIGHTSTAND_PARAMS,
  width: 1300,
  height: 750,
  depth: 450,
  hasBack: true,
  // The hardboard of each pedestal is nailed on.
  nailBack: true,
  knee: 'middle',
  kneeWidth: 500,
  legSide: 'none',
  backRailHeight: VANITY_BACK_RAIL_MM,
}

export function parseVanityKnee(value: unknown): VanityKnee {
  return value === 'none' || value === 'left' || value === 'right' || value === 'middle' ? value : 'middle'
}

export function parseVanityParams(raw: Record<string, unknown>): VanityParams {
  const base = parseNightstandParams(raw)
  const knee = parseVanityKnee(raw.knee)
  const asked = raw.kneeWidth
  const kneeWidth =
    typeof asked === 'number' && Number.isFinite(asked) && asked > 0
      ? asked
      : DEFAULT_VANITY_PARAMS.kneeWidth
  const rail = raw.backRailHeight
  const backRailHeight =
    typeof rail === 'number' && Number.isFinite(rail) && rail >= 40 && rail <= 600
      ? rail
      : DEFAULT_VANITY_PARAMS.backRailHeight
  const legSide: VanityLegSide = raw.legSide === 'left' || raw.legSide === 'right' ? raw.legSide : 'none'
  return {
    ...base,
    knee,
    kneeWidth,
    legSide: knee === 'none' ? 'none' : legSide,
    backRailHeight,
    useLegs: knee === 'none' ? base.useLegs : false,
  }
}

export interface VanityPedestal {
  /** Outer-left x of the bottom and the plinth. */
  x: number
  /** Clear width between the side and the divider. */
  w: number
  name: string
}

export interface VanityOpening {
  knee: number
  /** Inner-left coordinates of the clear opening. */
  x0: number
  x1: number
  dividers: PartitionSpec[]
  pedestals: VanityPedestal[]
  error: string | null
}

function dividerSpec(offsetMm: number): PartitionSpec {
  return {
    from: 'left',
    fromFace: 'right',
    toFace: 'left',
    offsetMm,
    fromPartition: null,
  }
}

/**
 * Knee geometry. `null` when there is no opening.
 * Bottoms and plinths exist only on the pedestals. Dividers reach the floor.
 */
export function vanityOpening(
  p: Pick<VanityParams, 'width' | 'thickness' | 'knee' | 'kneeWidth'> & { legSide?: VanityLegSide },
): VanityOpening | null {
  if (p.knee === 'none') return null
  const leg = p.legSide ?? 'none'
  const kneeMode: VanityKnee = leg === 'left' ? 'left' : leg === 'right' ? 'right' : p.knee
  const T = p.thickness
  const innerW = p.width - 2 * T
  const dividerCount = kneeMode === 'middle' ? 2 : 1
  const pedestalCount = kneeMode === 'middle' ? 2 : 1
  const maxKnee = innerW - dividerCount * T - pedestalCount * VANITY_MIN_PEDESTAL_MM
  if (!(maxKnee >= VANITY_MIN_KNEE_MM)) {
    return {
      knee: 0,
      x0: 0,
      x1: 0,
      dividers: [],
      pedestals: [],
      error: 'Ширината не стига за отвор за краката и шкафче отстрани.',
    }
  }
  const knee = Math.round(Math.min(Math.max(p.kneeWidth, VANITY_MIN_KNEE_MM), maxKnee))
  if (kneeMode === 'left') {
    const pedW = innerW - knee - T
    return {
      knee,
      x0: 0,
      x1: knee,
      dividers: [dividerSpec(knee)],
      pedestals: [{ x: T + knee + T, w: pedW, name: 'дясно шкафче' }],
      error: null,
    }
  }
  if (kneeMode === 'right') {
    const pedW = innerW - knee - T
    return {
      knee,
      x0: pedW + T,
      x1: innerW,
      dividers: [dividerSpec(pedW)],
      pedestals: [{ x: T, w: pedW, name: 'ляво шкафче' }],
      error: null,
    }
  }
  const rest = innerW - knee - 2 * T
  const leftW = Math.floor(rest / 2)
  const rightW = rest - leftW
  return {
    knee,
    x0: leftW + T,
    x1: leftW + T + knee,
    dividers: [dividerSpec(leftW), dividerSpec(leftW + T + knee)],
    pedestals: [
      { x: T, w: leftW, name: 'ляво шкафче' },
      { x: T + leftW + T + knee + T, w: rightW, name: 'дясно шкафче' },
    ],
    error: null,
  }
}

/** With a cupboard on both sides each has its own two rails under the top, and its openings end there. */
export function vanityRailedBoxes(p: Parameters<typeof vanityOpening>[0]): RailedBox[] {
  const opening = vanityOpening(p)
  if (!opening || opening.error || opening.pedestals.length !== 2) return []
  const T = p.thickness
  return opening.pedestals.map((pedestal) => ({ x0: pedestal.x - T, x1: pedestal.x - T + pedestal.w, h: T }))
}

/** A compartment whose middle sits in the knee opening. Drawers there hang from the top. */
export function zoneInVanityKnee(
  zone: { x0: number; x1: number },
  opening: { x0: number; x1: number; error?: string | null } | null | undefined,
): boolean {
  if (!opening || opening.error) return false
  const mid = (zone.x0 + zone.x1) / 2
  return mid >= opening.x0 - 0.5 && mid <= opening.x1 + 0.5
}

/** Knee pages replace other full-height pages. A page inside one side is kept. */
export function mergeKneePartitions(
  existing: PartitionSpec[] | undefined,
  dividers: PartitionSpec[],
): PartitionSpec[] {
  const kept = (existing ?? []).filter(
    (spec) =>
      spec.stopsAtShelf != null ||
      spec.startsAtShelf != null ||
      (spec.splitsPath != null && spec.splitsPath !== ''),
  )
  return [...dividers, ...kept]
}

function groupedPanels(
  spans: { w: number; name: string; key?: string }[],
  make: (width: number, quantity: number, names: string) => GeneratedPanel,
): GeneratedPanel[] {
  const groups = new Map<number, { quantity: number; names: string[]; keys: string[] }>()
  for (const span of spans) {
    const row = groups.get(span.w) ?? { quantity: 0, names: [], keys: [] }
    row.quantity += 1
    if (!row.names.includes(span.name)) row.names.push(span.name)
    if (span.key) row.keys.push(span.key)
    groups.set(span.w, row)
  }
  return [...groups.entries()].map(([width, row]) => {
    const panel = make(width, row.quantity, row.names.join(' и '))
    return row.keys.length > 0 ? { ...panel, pieceKeys: row.keys } : panel
  })
}

export function vanityKneeError(p: VanityParams, layout: InteriorLayout): string | null {
  const opening = vanityOpening(p)
  if (!opening) return null
  if (opening.error) return opening.error
  if (p.doorSpan !== 'zones' && p.doorCount > 0) {
    return 'Врата на целия шкаф покрива отвора за краката. Сложи я на шкафчето или в отвора.'
  }
  void layout
  return null
}

/** Hardboard only behind a pedestal. The knee opening has the fascia instead. */
export function vanityBackSpans(
  p: Pick<VanityParams, 'width' | 'thickness'>,
  opening: VanityOpening,
): { x: number; w: number }[] {
  // Nailed over the box's own two sides, 1 mm in from their edges: the size it is cut to.
  const over = p.thickness - BACK_EDGE_GAP_MM
  return opening.pedestals.map((pedestal) => ({ x: pedestal.x - over, w: pedestal.w + 2 * over }))
}

function kneeWhere(knee: VanityKnee): string {
  if (knee === 'left') return 'отляво'
  if (knee === 'right') return 'отдясно'
  return 'по средата'
}

export function generateVanity(raw: Record<string, unknown>, settings?: unknown): CabinetGeneratorResult {
  const parsed = parseVanityParams(raw)
  const opening = vanityOpening(parsed)
  if (!opening) {
    return generatePlinthCabinet(raw, settings, { topInner: false, label: 'Тоалетка' })
  }
  if (opening.error) {
    const built = generatePlinthCabinet({ ...raw, useLegs: false }, settings, {
      topInner: false,
      label: 'Тоалетка',
    })
    return { ...built, notes: [opening.error, ...built.notes] }
  }
  const partitions = mergeKneePartitions(parsed.partitions, opening.dividers)
  // A pedestal on both sides: each is its own box (bottom, plinths, two sides, two rails on top),
  // put together on its own; the top goes over both at the end.
  const benchBoxes = vanityRailedBoxes(parsed)
  const boxes = benchBoxes.length > 0
  const built = generatePlinthCabinet(
    { ...parsed, useLegs: false, partitions, knee: parsed.knee, kneeWidth: opening.knee } as Record<string, unknown>,
    settings,
    {
      topInner: false,
      label: 'Тоалетка',
      ...(boxes ? { benchBoxes } : {}),
    },
  )
  const measured = measureNightstand({ ...parsed, useLegs: false }, false)
  const oldBottom = built.panels.find((panel) => panel.role === 'bottom')
  const oldPlinth = built.panels.find((panel) => panel.role === 'plinth')
  const bottoms = groupedPanels(
    opening.pedestals.map((pedestal) => ({
      w: pedestal.w,
      name: pedestal.name,
      key: `bottom-${Math.round(pedestal.x)}`,
    })),
    (width, quantity, names) => ({
    role: 'bottom',
    name: 'Дъно',
    width,
    height: measured.bottomD,
    quantity,
    canRotate: false,
    edges: oldBottom?.edges ?? edges({ top: true }, 'mm05'),
    note: `Кант 0.5 мм: предна. Влиза между страницата и разделителя (${formatMm(width)} мм). ${names}.`,
  }))
  const plinths = groupedPanels(
    opening.pedestals.flatMap((pedestal) =>
      Array.from({ length: parsed.plinthCount }, () => ({
        w: pedestal.w,
        name: pedestal.name,
        key: `plinth-${Math.round(pedestal.x)}`,
      })),
    ),
    (width, quantity, names) => ({
    role: 'plinth',
    name: 'Цокъл',
    width,
    height: parsed.plinthHeight,
    quantity,
    canRotate: false,
    edges: oldPlinth?.edges ?? edges({ bottom: true }, 'mm05'),
    note: `Кант 0.5 мм: само долната дълга страна. ${formatMm(width)} мм, само под ${names}.`,
  }))
  const railH = Math.min(parsed.backRailHeight, Math.max(40, measured.innerH - 40))
  const fasciaScrews = confirmatCount(railH) * 2
  const hardwareSettings =
    (settings as { hardware?: { screw5x60_500PackEur?: number } } | undefined)?.hardware ??
    DEFAULT_HARDWARE_SETTINGS
  // 1 mm in from every edge of its box, as on every other cabinet.
  const backHeight = hardboardCutSize(parsed.width, parsed.height, parsed.plinthHeight).height - 2 * BACK_EDGE_GAP_MM
  const backs = parsed.hasBack
    ? groupedPanels(
        opening.pedestals.map((pedestal) => ({ w: pedestal.w + 2 * (parsed.thickness - BACK_EDGE_GAP_MM), name: pedestal.name })),
        (width, quantity, names) => ({
          role: 'back' as const,
          name: 'Фазер',
          width,
          height: backHeight,
          quantity,
          canRotate: true,
          edges: edges({}),
          material: 'hardboard' as const,
          note: `Фазер ${DEFAULT_HARDBOARD_THICKNESS} мм. Без кант. Само зад ${names}. Отворът е с бленда, без фазер.`,
        }),
      )
    : []
  const fascia: GeneratedPanel = {
    role: 'rail',
    name: 'Бленда',
    width: opening.knee,
    height: railH,
    quantity: 1,
    canRotate: false,
    edges: edges({ bottom: true }, 'mm05'),
    note: `Кант 0.5 мм: долна. Отзад на отвора, от лявата част до дясната, ${formatMm(opening.knee)} × ${formatMm(railH)} мм. Вместо гръб.`,
    pieceKeys: ['fascia-knee'],
  }
  const boxRails = boxes
    ? groupedPanels(
        opening.pedestals.flatMap((pedestal) => [
          { w: pedestal.w, name: pedestal.name, key: `rail-front-${Math.round(pedestal.x)}` },
          { w: pedestal.w, name: pedestal.name, key: `rail-back-${Math.round(pedestal.x)}` },
        ]),
        (width, quantity, names) => ({
          role: 'rail' as const,
          name: 'Бленда горе',
          width,
          height: parsed.railWidth,
          quantity,
          canRotate: false,
          edges: edges({ top: true }, 'mm05'),
          note: `Кант 0.5 мм: едната дълга страна. Предна и задна бленда горе между страниците на шкафчето, ${formatMm(width)} мм. Плотът ляга върху тях. ${names}.`,
        }),
      )
    : []
  const mirrorScrews = confirmatCount(parsed.width)
  const mirrorH = VANITY_MIRROR_BOARD_MM + railH
  const mirror: GeneratedPanel = {
    role: 'rail',
    name: 'Плоскост за огледало',
    width: parsed.width,
    height: mirrorH,
    quantity: 1,
    canRotate: false,
    edges: edges({ top: true, left: true, right: true }, 'mm05'),
    note: `Кант 0.5 мм: горна и двете страни. Отдолу без кант. Зад тоалетката, от долния край на блендата нагоре, ${formatMm(parsed.width)} × ${formatMm(mirrorH)} мм. Огледалото се хваща на нея и не се реже от плочата.`,
    pieceKeys: ['mirror-board'],
  }
  const panels = built.panels
    .filter((panel) => panel.role !== 'back')
    .flatMap((panel) => {
      if (panel.role === 'bottom') return bottoms
      if (panel.role === 'plinth') return plinths
      return [panel]
    })
    .concat(boxRails, backs, fascia, mirror)
    .flatMap((panel) => {
      if (panel.name !== 'Разделителна страница') return [panel]
      if (!panel.note?.includes('Сяда на дъното като вътрешна страница')) return [panel]
      // The pages beside the opening for the legs come first in the list; the others divide a cupboard.
      const beside = Array.from({ length: opening.dividers.length }, (_, i) => `divider-${i}`)
      const keys = panel.pieceKeys ?? []
      const toFloor = keys.filter((key) => beside.includes(key))
      const inside = keys.filter((key) => !beside.includes(key))
      return [
        {
          ...panel,
          height: measured.sideH,
          quantity: toFloor.length,
          pieceKeys: toFloor,
          edges: edges({ left: true, bottom: true }, 'mm05'),
          note: boxes
            ? 'Кант 0.5 мм: предна и долна. Вътрешната страница на шкафчето, стига до пода. Дъното и блендите горе влизат между нея и крайната страница.'
            : 'Кант 0.5 мм: предна и долна. Стига до пода. Дъното на шкафчето влиза в нея.',
        },
        ...(inside.length > 0
          ? [{ ...panel, height: panel.height - (boxes ? benchBoxes[0]!.h : 0), quantity: inside.length, pieceKeys: inside, note: `${panel.note}${boxes ? ' Горе стига до блендите.' : ''}` }]
          : []),
      ]
    })
  const bottomScrews = opening.pedestals.length * 2 * confirmatCount(measured.bottomD)
  let plinthScrews = 0
  for (const pedestal of opening.pedestals) {
    plinthScrews += confirmatCount(pedestal.w) * parsed.plinthCount
  }
  const hardware = built.hardware.map((item) => {
    if (item.note?.startsWith('Дъно')) return { ...item, quantity: bottomScrews }
    if (item.note?.startsWith('Цокъл')) {
      return { ...item, quantity: plinthScrews, note: 'Цокъл — винтове през дъното на шкафчето' }
    }
    return item
  })
  hardware.push(
    fastenerLine(
      { ...SCREW_5X60, packPriceEur: hardwareSettings.screw5x60_500PackEur ?? SCREW_5X60.packPriceEur },
      fasciaScrews,
      'Бленда — винтове в двата края',
    ),
    fastenerLine(
      { ...SCREW_5X60, packPriceEur: hardwareSettings.screw5x60_500PackEur ?? SCREW_5X60.packPriceEur },
      mirrorScrews,
      'Плоскост за огледалото — винтове в задния кант на плота',
    ),
  )
  if (boxes) {
    // The knee dividers are the boxes' inner sides: held by the bottom's screws, not as dividers.
    // Their share of the divider screws goes; any other dividers keep theirs.
    const dividerPanels = built.panels
      .filter((panel) => panel.name === 'Разделителна страница')
      .reduce((sum, panel) => sum + panel.quantity, 0)
    const dividerAt = hardware.findIndex((item) => item.note?.startsWith('Разделителна страница'))
    if (dividerAt >= 0 && dividerPanels > 0) {
      const item = hardware[dividerAt]
      const left = Math.round((item.quantity * Math.max(0, dividerPanels - opening.dividers.length)) / dividerPanels)
      if (left > 0) hardware[dividerAt] = { ...item, quantity: left }
      else hardware.splice(dividerAt, 1)
    }
    hardware.push(
      fastenerLine(
        { ...SCREW_5X60, packPriceEur: hardwareSettings.screw5x60_500PackEur ?? SCREW_5X60.packPriceEur },
        KITCHEN_BASE_SCREWS_RAILS * opening.pedestals.length,
        'Бленди горе на шкафчетата — винтове през страниците',
      ),
    )
  }
  const kept = built.notes.filter((note) => {
    if (/сяда на дъното|сядат на дъното/.test(note)) return false
    if (/външни на дъното/.test(note)) return false
    if (/^Цокъл с канта/.test(note)) return false
    if (/^Дъното е на/.test(note)) return false
    if (/цокъл/.test(note) && /навътре/.test(note)) return false
    if (/^Сглобяване:/.test(note)) return false
    if (/Плотът се хваща отвътре с/.test(note)) return false
    if (note.startsWith('Фазер')) return false
    return true
  })
  const pedText = opening.pedestals.map((pedestal) => `${pedestal.name} ${formatMm(pedestal.w)} мм`).join(', ')
  const brackets = 4 + 2 * opening.dividers.length
  const notes = [
    kept[0] ?? `Тоалетка ${parsed.width} × ${parsed.height} × ${parsed.depth} мм.`,
    `Отвор за краката ${formatMm(opening.knee)} мм ${kneeWhere(parsed.legSide === 'left' ? 'left' : parsed.legSide === 'right' ? 'right' : parsed.knee)}. ${pedText}. Под отвора няма дъно и няма цокъл.`,
    parsed.legSide === 'left'
      ? 'Лявата половина е една плоскост — крак до пода, без дъно, без цокъл и без гръб.'
      : parsed.legSide === 'right'
        ? 'Дясната половина е една плоскост — крак до пода, без дъно, без цокъл и без гръб.'
        : 'Двете половини са шкафчета с дъно, цокъл и фазер.',
    `Отзад на отвора има бленда ${formatMm(opening.knee)} × ${formatMm(railH)} мм, от лявата част до дясната. Там няма фазер.`,
    `Разделителите са ${formatMm(measured.sideH)} мм и стигат до пода. Дъното на шкафчето влиза между страницата и разделителя.`,
    'Плотът минава над целия отвор. Чекмедже в отвора почва отгоре, 3 мм под плота, и празното остава отдолу.',
    `Зад тоалетката има плоскост ${formatMm(parsed.width)} × ${formatMm(mirrorH)} мм. Почва от долния край на блендата и се качва ${formatMm(VANITY_MIRROR_BOARD_MM)} мм над нея. Огледалото се хваща на нея и не се реже от плочата. Хваща се с ${mirrorScrews} винта 5×60 в задния кант на плота.`,
    boxes
      ? `Сглобяване: всяко шкафче е отделна кутия — цоклите към дъното, дъното между двете му страници, две бленди горе (предна и задна). После блендата отзад на отвора и плотът върху двете шкафчета, с ${brackets} ъгълчета.`
      : `Сглобяване: цокъл към дъното на всяко шкафче, после дъното между страницата и разделителя. Плотът се хваща с ${brackets} ъгълчета.`,
    ...kept.slice(1),
  ]
  const before = built.labor.assemblySteps ?? []
  let steps = before.map((step) => {
    if (step.id !== 'plinth' || opening.pedestals.length <= 1) return step
    const was = step.quantity ?? 1
    const quantity = was * opening.pedestals.length
    return {
      ...step,
      quantity,
      minutes: (step.minutes / was) * quantity,
      label: 'Слагане на цокли към дъната на шкафчетата',
    }
  })
  if (boxes) {
    const assemblyTime =
      (settings as { assemblyTime?: AssemblyTimeSettings } | undefined)?.assemblyTime ?? DEFAULT_ASSEMBLY_TIME_SETTINGS
    steps = vanityBoxSteps(steps, opening, parsed, measured.sideH, assemblyTime)
  }
  steps = [
    ...steps,
    { id: 'knee-fascia', label: 'Бленда отзад на отвора', minutes: VANITY_KNEE_FASCIA_MINUTES, hint: 'между двете части отзад, винтове 5×60 през страниците' },
    { id: 'mirror-board', label: 'Плоскост за огледалото', minutes: 15 },
  ]
  const total = (list: AssemblyStep[]) => list.reduce((sum, step) => sum + step.minutes, 0)
  return {
    ...built,
    panels,
    hardware,
    notes,
    labor: {
      ...built.labor,
      assemblyMinutes: Math.round(((built.labor.assemblyMinutes ?? 0) + total(steps) - total(before)) * 100) / 100,
      assemblySteps: steps,
    },
  }
}

/** `step` with `count` of its `of` units left (by its per-unit time); null when none are left. */
function fewer(step: AssemblyStep, count: number, of: number): AssemblyStep | null {
  if (count <= 0 || of <= 0) return null
  if (count >= of) return step
  const ratio = count / of
  return {
    ...step,
    minutes: Math.round(step.minutes * ratio * 10000) / 10000,
    ...(step.quantity != null ? { quantity: Math.round(step.quantity * ratio * 1000) / 1000 } : {}),
  }
}

/**
 * The two pedestals as separate boxes: each is put together like a nightstand of its own size —
 * the bottom drawn on its two sides, the sides to the bottom, two rails on top. The knee dividers
 * are those boxes' inner sides, so they are not marked on a bottom or a top and not fitted as
 * dividers; the outer sides are no longer drawn as one pair.
 */
function vanityBoxSteps(
  steps: AssemblyStep[],
  opening: VanityOpening,
  p: VanityParams,
  sideH: number,
  settings: AssemblyTimeSettings,
): AssemblyStep[] {
  const T = p.thickness
  const perBox = opening.pedestals.map(
    (pedestal) =>
      collectCabinetAssembly({
        settings,
        panels: [],
        width: pedestal.w + 2 * T,
        height: sideH,
        depth: p.depth,
        hasLegs: false,
        hasTopRails: true,
        topRailPairCount: 1,
        hasTop: false,
        plinthCount: p.plinthCount,
        hasBack: false,
        shelfCount: 0,
        doorCount: 0,
        drawerCount: 0,
        hasClothesRail: false,
        bottomBetweenSides: true,
        skipEdgeFinishing: true,
      }).steps.concat(
        // Each box has its own hardboard, as tall as the vanity, nailed on its own.
        p.hasBack
          ? collectCabinetAssembly({
              settings,
              panels: [],
              width: pedestal.w + 2 * T,
              height: p.height,
              depth: p.depth,
              hasLegs: false,
              hasTopRails: false,
              hasTop: false,
              plinthCount: 0,
              hasBack: true,
              nailBack: p.nailBack === true,
              backPlinthMm: p.plinthHeight,
              shelfCount: 0,
              doorCount: 0,
              drawerCount: 0,
              hasClothesRail: false,
              skipEdgeFinishing: true,
            }).steps.filter((step) => step.id === 'back' || step.id === 'back-nails')
          : [],
      ),
  )
  const boxCount = opening.pedestals.length
  const merged = (id: string, label: string, unitOne: string, unitMany: string, per: number): AssemblyStep | null => {
    const found = perBox.flatMap((list) => list.filter((step) => step.id === id))
    if (found.length === 0) return null
    const minutes = found.reduce((sum, step) => sum + step.minutes, 0)
    const first = found[0]
    return {
      ...first,
      label,
      minutes,
      quantity: per > 0 ? found.length * per : found.reduce((sum, step) => sum + (step.quantity ?? 1), 0),
      unitOne,
      unitMany,
      calc: found.length > 1 ? `${boxCount} шкафчета × ${first.calc ?? `${Math.round(first.minutes * 100) / 100} мин`}` : first.calc,
    }
  }
  const kneeDividers = opening.dividers.length
  const partitionsBefore = steps.find((step) => step.id === 'partition')?.quantity ?? 0
  const partitionsLeft = Math.max(0, partitionsBefore - kneeDividers)
  const boxSteps = () =>
    [
      merged(
        'plinth',
        p.plinthCount === 1 ? 'Слагане на цокъл към дъното на всяко шкафче' : 'Слагане на цокли към дъното на всяко шкафче',
        'цокъл',
        'цокъла',
        p.plinthCount,
      ),
      merged('mark-bottom', 'Начертаване на дъното на страниците на шкафчетата', 'шкафче', 'шкафчета', 1),
      merged('mark-sides-swap', 'Смяна на страницата на масата (всяко шкафче)', 'шкафче', 'шкафчета', 1),
      merged('sides-bottom', 'Сглобяване на страниците към дъното на шкафчетата', 'шкафче', 'шкафчета', 1),
      merged('top-rails', 'Сглобяване на 2 бленди горе на всяко шкафче', 'бленда', 'бленди', 2),
    ].filter((step): step is AssemblyStep => step != null)
  const out: AssemblyStep[] = []
  let placed = false
  for (const step of steps) {
    if (step.id === 'mark-bottom' || step.id === 'mark-sides-swap' || step.id === 'plinth') continue
    if (step.id === 'back' || step.id === 'back-nails') {
      if (step.id === 'back') {
        out.push(
          ...[
            merged('back', 'Слагане на гърба на всяко шкафче', 'шкафче', 'шкафчета', 1),
            merged('back-nails', 'Коване на гърба на всяко шкафче с такер', 'телче', 'телчета', 0),
          ].filter((item): item is AssemblyStep => item != null),
        )
      }
      continue
    }
    if (step.id === 'sides-bottom') {
      out.push(...boxSteps())
      placed = true
      continue
    }
    if (step.id === 'partition' || step.id === 'mark-partition-bottom' || step.id === 'mark-partition-top') {
      const kept = fewer(step, partitionsLeft, partitionsBefore)
      if (kept) out.push(kept)
      continue
    }
    if (step.id === 'mark-partition-top-swap') {
      if (partitionsLeft > 0) out.push(step)
      continue
    }
    out.push(step)
  }
  if (!placed) out.push(...boxSteps())
  return out
}

export function vanityRuleBlock(): RuleBlock {
  const sample = DEFAULT_VANITY_PARAMS
  const opening = vanityOpening(sample)
  const pedText = opening?.pedestals.map((pedestal) => formatMm(pedestal.w)).join(' и ') ?? ''
  return {
    title: 'Тоалетка',
    lines: [
      `По подразбиране ${sample.width} × ${sample.height} × ${sample.depth} мм. Плотът е външен и ляга върху страниците.`,
      `Отвор за краката ${formatMm(opening?.knee ?? sample.kneeWidth)} мм по средата. Шкафчетата са ${pedText} мм.`,
      'Под отвора няма дъно и цокъл. Отзад там има бленда, висока около 250–300 мм, широка колкото отвора. Фазер имат само шкафчетата.',
      'Лявата или дясната половина може да е една плоскост-крак, без дъно, цокъл и гръб.',
      'Чекмедже в отвора почва отгоре, под плота. Празното остава отдолу.',
      `Зад тоалетката има плоскост за огледалото, широка колкото нея. Почва от долния край на блендата и се качва ${formatMm(VANITY_MIRROR_BOARD_MM)} мм над нея. Огледалото се хваща на нея и не се реже от плочата.`,
    ],
  }
}

export const vanityType: CabinetTypeDefinition = {
  id: VANITY_TYPE_ID,
  name: 'Тоалетка',
  category: 'other',
  description:
    'Седяща маса с отвор за краката. Шкафчетата са с дъно, цокъл и фазер, отзад на отвора има бленда. Зад тоалетката има плоскост за огледалото. Чекмедже може и в отвора. Едната половина може да е само крак. Самото огледало не влиза в разкроя.',
  defaultParams: { ...DEFAULT_VANITY_PARAMS },
  generate: generateVanity,
}
