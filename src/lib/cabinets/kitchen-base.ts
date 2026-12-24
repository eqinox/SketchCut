import { parsePartColors, DEFAULT_PART_COLORS } from './colors'
import {
  fastenerLine,
  isSoftCloseSlide,
  KITCHEN_BASE_SCREWS_BOTTOM,
  KITCHEN_BASE_SCREWS_RAILS,
  SCREW_5X60,
} from './hardware'
import { KITCHEN_BASE_JOINERY, measureCarcass } from './joinery'
import { appendHardboard, appendHangingFascias, appendZonedInterior, parseInteriorFittings } from './fronts'
import {
  cabinetColumns,
  resolvePartitions,
} from './zones'
import {
  DEFAULT_LEG_HEIGHT,
  DEFAULT_PANEL_THICKNESS,
  DEFAULT_RAIL_WIDTH,
  emptyLabor,
  edges,
  flushCarcassDepth,
  kitchenClearInnerH,
  kitchenTopBetweenSides,
  parseKitchenTopStyle,
  type CabinetGeneratorResult,
  type CabinetTypeDefinition,
  type GeneratedPanel,
  type KitchenBaseParams,
} from './types'
import type { HardwareSettings } from '@/lib/settings'
import { DEFAULT_HARDWARE_SETTINGS, omitsCuttingEdgingLabor } from '@/lib/settings'
import {
  collectCabinetAssembly,
  parseDrawerMeasureLevel,
  type AssemblyTimeSettings,
} from '@/lib/assembly-time'
import { DEFAULT_ASSEMBLY_TIME_SETTINGS } from '@/lib/assembly-time'
import { exactMm, formatMm } from '../utils'
import { KITCHEN_BASE_DOOR_TOP_GAP, kitchenBaseDoorTopGap, kitchenBaseFrontTopExtra } from './materials'

export const KITCHEN_BASE_TYPE_ID = 'kitchen-base'

/** The bottle racks are made for a cabinet this wide. */
export const BOTTLE_CABINET_WIDTH_MM = 160

/** One board between the sides at the top: 3 screws through each side. */
const KITCHEN_BASE_SCREWS_TOP_PANEL = 6

export const DEFAULT_KITCHEN_BASE_PARAMS: KitchenBaseParams = {
  width: 600,
  height: 720,
  depth: 560,
  thickness: DEFAULT_PANEL_THICKNESS,
  legHeight: DEFAULT_LEG_HEIGHT,
  railWidth: DEFAULT_RAIL_WIDTH,
  topStyle: 'rails',
  doorTopGap: KITCHEN_BASE_DOOR_TOP_GAP,
  shelfCount: 0,
  movableShelves: [],
  hasBack: true,
  nailBack: false,
  doorCount: 0,
  drawerFrontHeights: [],
  cutFromOneBoard: false,
  includeHandles: true,
  hasClothesRail: false,
  clothesRails: [],
  slideKind: 'roller',
  slideLength: 500,
  fixedShelves: [],
  partitions: [],
  doorSpan: 'full',
  zones: {},
  externalDoors: false,
  innerDrawerFronts: false,
  innerDoors: false,
  dimFontScale: 1,
  colors: { ...DEFAULT_PART_COLORS },
}

export function parseKitchenBaseParams(raw: Record<string, unknown>): KitchenBaseParams {
  const d = DEFAULT_KITCHEN_BASE_PARAMS
  const num = (key: keyof KitchenBaseParams, fallback: number) => {
    const v = raw[key]
    return typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : fallback
  }
  const leg = num('legHeight', d.legHeight)
  const depth = num('depth', d.depth)
  const fittings = parseInteriorFittings(raw, depth)
  const parsed: KitchenBaseParams = {
    width: num('width', d.width),
    height: num('height', d.height),
    depth,
    thickness: num('thickness', d.thickness),
    legHeight: leg === 150 ? 150 : 100,
    railWidth: num('railWidth', d.railWidth),
    topStyle: parseKitchenTopStyle(raw.topStyle),
    doorTopGap: kitchenBaseDoorTopGap(raw.doorTopGap),
    ...fittings,
    hasBack: typeof raw.hasBack === 'boolean' ? raw.hasBack : false,
    colors: parsePartColors(raw.colors),
  }
  if (raw.bottlePullout !== true) return parsed
  return {
    ...parsed,
    bottlePullout: true,
    width: BOTTLE_CABINET_WIDTH_MM,
    doorCount: 1,
    doorSpan: 'full',
    innerDoors: false,
    drawerFrontHeights: [],
    shelfCount: 0,
    movableShelves: [],
    fixedShelves: [],
    partitions: [],
    zones: {},
    hasClothesRail: false,
    clothesRails: [],
  }
}

export function generateKitchenBase(
  raw: Record<string, unknown>,
  settings?: unknown,
): CabinetGeneratorResult {
  const hardwareSettings = (settings as { hardware?: HardwareSettings; assemblyTime?: AssemblyTimeSettings })?.hardware ?? DEFAULT_HARDWARE_SETTINGS
  const assemblyTimeSettings = (settings as { hardware?: HardwareSettings; assemblyTime?: AssemblyTimeSettings })?.assemblyTime ?? DEFAULT_ASSEMBLY_TIME_SETTINGS
  const p = parseKitchenBaseParams(raw)
  const depth = flushCarcassDepth(p.depth, p.thickness, p.depthMode)
  const m = measureCarcass(
    { width: p.width, height: p.height, depth, thickness: p.thickness },
    KITCHEN_BASE_JOINERY,
  )

  const { partitions } = resolvePartitions(p.partitions ?? [], m.innerW, p.thickness)
  const columns = cabinetColumns(partitions, m.innerW, p.thickness)
  const bayCount = Math.max(1, columns.length)
  const innerH = kitchenClearInnerH(p.height, p.thickness, p.topStyle)
  const railScrews =
    p.topStyle === 'rails'
      ? KITCHEN_BASE_SCREWS_RAILS * bayCount
      : p.topStyle === 'panel'
        ? KITCHEN_BASE_SCREWS_TOP_PANEL * bayCount
        : 0
  const bottomScrews = KITCHEN_BASE_SCREWS_BOTTOM

  const notes: string[] = [
    `Корпус ${p.width} × ${p.height} × ${depth} мм, плоскост ${p.thickness} мм.`,
    `Крачета ${p.legHeight} мм — обща височина от пода ${p.height + p.legHeight} мм.`,
    'Дъното покрива страниците: страниците сядат върху дъното, винтовете се виждат отдолу.',
  ]
  if (p.topStyle === 'rails') {
    notes.push(
      bayCount > 1
        ? `Блендите влизат между страниците във всяка колона — по една отпред и отзад × ${bayCount} части.`
        : 'Блендите влизат между страниците горе — по една отпред и отзад.',
      `Сглобяване с винтове ${SCREW_5X60.name}: ${bottomScrews} на дъното (към външните страници) и ${railScrews} за блендите.`,
    )
  } else if (p.topStyle === 'panel') {
    notes.push(
      bayCount > 1
        ? `Горната плоскост влиза между страниците във всяка колона — ${bayCount} части, по цялата дълбочина.`
        : 'Горната плоскост влиза между страниците, по цялата дълбочина — вместо двете бленди.',
      `Сглобяване с винтове ${SCREW_5X60.name}: ${bottomScrews} на дъното (към външните страници) и ${railScrews} за горната плоскост (${KITCHEN_BASE_SCREWS_TOP_PANEL / 2} от всяка страна).`,
    )
  } else if (p.topStyle === 'none') {
    notes.push(
      'Без плот и без бленди горе — отворен корпус отгоре (плотът/мивката е отделно).',
      `Сглобяване с винтове ${SCREW_5X60.name}: ${bottomScrews} на дъното (към външните страници).`,
    )
  } else {
    notes.push(
      `Сглобяване с винтове ${SCREW_5X60.name}: ${bottomScrews} на дъното (към външните страници).`,
    )
  }

  if (p.topStyle === 'rails' && depth < p.railWidth * 2) {
    notes.push('Внимание: дълбочината е по-малка от двете бленди една до друга.')
  }

  const hardware = [
    { name: `Краче ${p.legHeight} мм`, quantity: 4 },
    fastenerLine(
      { ...SCREW_5X60, packPriceEur: hardwareSettings.screw5x60_500PackEur },
      bottomScrews,
      'Дъно — винтове отдолу',
    ),
    ...(railScrews > 0
      ? [
          fastenerLine(
            { ...SCREW_5X60, packPriceEur: hardwareSettings.screw5x60_500PackEur },
            railScrews,
            p.topStyle === 'panel'
              ? bayCount > 1
                ? `Горна плоскост · ${bayCount} колони`
                : 'Горна плоскост'
              : bayCount > 1
                ? `Бленди горе · ${bayCount} колони`
                : 'Бленди горе',
          ),
        ]
      : []),
  ]
  const panels: GeneratedPanel[] = [
    {
      role: 'bottom' as const,
      name: 'Дъно',
      width: m.bottomW,
      height: m.bottomD,
      quantity: 1,
      canRotate: false,
      edges: edges({ top: true, left: true, right: true }, 'mm05'),
      note: 'Кант 0.5 мм: предна + двете страни. Задната не се кантира.',
      pieceKeys: ['bottom'],
    },
    {
      role: 'side' as const,
      name: 'Страница',
      width: m.sideD,
      height: m.sideH,
      quantity: 2,
      canRotate: false,
      edges: edges({ top: true, left: true }, 'mm05'),
      pieceKeys: ['side-left', 'side-right'],
      note: 'Кант 0.5 мм: предна и горна. Долната сяда в дъното, задната не се вижда.',
    },
  ]

  const railsByWidth = new Map<number, string[]>()
  if (p.topStyle === 'rails') {
    columns.forEach((col, i) => {
      const w = exactMm(col.innerW > 0 ? col.innerW : m.railLength)
      const keys = railsByWidth.get(w) ?? []
      keys.push(`rail-back-${i}`, `rail-front-${i}`)
      railsByWidth.set(w, keys)
    })
    for (const [w, keys] of railsByWidth) {
      panels.push({
        role: 'rail' as const,
        name: bayCount > 1 ? 'Бленда (част)' : 'Бленда',
        width: w,
        height: p.railWidth,
        quantity: keys.length,
        pieceKeys: keys,
        canRotate: false,
        edges: edges({ top: true }, 'mm05'),
        note:
          bayCount > 1
            ? 'Кант 0.5 мм: едната дълга страна. Предна и задна бленда във всяка колона.'
            : 'Кант 0.5 мм: едната дълга страна. Предна и задна бленда са еднакви.',
      })
    }
  } else if (p.topStyle === 'panel') {
    const byWidth = new Map<number, string[]>()
    columns.forEach((col, i) => {
      const w = exactMm(col.innerW > 0 ? col.innerW : m.railLength)
      const keys = byWidth.get(w) ?? []
      keys.push(`top-${i}`)
      byWidth.set(w, keys)
    })
    for (const [w, keys] of byWidth) {
      panels.push({
        role: 'top' as const,
        name: bayCount > 1 ? 'Горна плоскост (част)' : 'Горна плоскост',
        width: w,
        height: m.sideD,
        quantity: keys.length,
        pieceKeys: keys,
        canRotate: false,
        edges: edges({ top: true }, 'mm05'),
        note: 'Влиза между страниците, по цялата им дълбочина. Кант 0.5 мм: предната страна.',
      })
    }
  } else if (p.topStyle === 'fascia') {
    appendHangingFascias(
      {
        columns,
        railWidth: p.railWidth,
        fallbackInnerW: m.railLength,
        hardwareSettings,
      },
      panels,
      hardware,
      notes,
    )
  }

  const topExtra = kitchenBaseFrontTopExtra(p.doorTopGap)
  const interior = appendZonedInterior(
    {
      fittings: parseInteriorFittings(p, depth),
      innerW: m.innerW,
      innerH,
      sideD: m.sideD,
      sideH: m.sideH,
      thickness: p.thickness,
      width: p.width,
      frontHeight: p.height - topExtra,
      frontTopGap: p.doorTopGap,
      bottlePullout: p.bottlePullout,
      coveringBottom: true,
      overlayCovers:
        kitchenTopBetweenSides(p.topStyle) ? { topExtra } : { top: false, bottom: true, topExtra },
    },
    panels,
    hardware,
    notes,
    hardwareSettings,
  )

  if (interior.doorCount > 0 || interior.drawerCount > 0) {
    notes.push(
      `Фуга под плота: ${formatMm(p.doorTopGap ?? KITCHEN_BASE_DOOR_TOP_GAP)} мм от долната страна на плота до горния край на вратата / най-горното чело (размерите на челата и вратите вече са с нея).`,
    )
  }

  if (p.hasBack) {
    appendHardboard(
      { width: p.width, height: p.height, dividerCentersMm: interior.backNails.dividerCentersMm },
      panels,
      notes,
    )
  }

  const assembly = collectCabinetAssembly({
    settings: assemblyTimeSettings,
    panels,
    width: p.width,
    height: p.height,
    depth,
    hasLegs: p.legHeight > 0,
    hasTopRails: p.topStyle === 'rails',
    topRailPairCount: bayCount,
    hasFrontFascia: p.topStyle === 'fascia',
    frontFasciaCount: bayCount,
    hasTop: p.topStyle === 'panel',
    topName: 'горна плоскост между страниците',
    plinthCount: 0,
    hasBack: p.hasBack,
    nailBack: p.nailBack === true,
    backDividerCentersMm: interior.backNails.dividerCentersMm,
    backPartialLengthsMm: interior.backNails.partialLengthsMm,
    backShelfLengthsMm: interior.backNails.shelfLengthsMm,
    shelfCount: interior.shelfCount,
    doorCount: interior.doorCount,
    bottlePullout: p.bottlePullout,
    drawerCount: interior.drawerCount,
    drawerMeasureLevel: parseDrawerMeasureLevel(raw.drawerMeasureLevel),
    slideStrokes: interior.slideStrokes,
    hasClothesRail: interior.clothesRailCount > 0,
    clothesRailCount: interior.clothesRailCount,
    clothesRailLengthMm: p.width - 2 * p.thickness,
    fixedShelfCount: interior.fixedShelfCount,
    partitionCount: interior.partitionCount,
    softCloseDrawers: isSoftCloseSlide(p.slideKind),
    externalDoors: p.externalDoors === true || hardwareSettings.externalDoors,
    skipEdgeFinishing: omitsCuttingEdgingLabor(hardwareSettings),
  })

  return {
    joinery: KITCHEN_BASE_JOINERY,
    labor: {
      ...emptyLabor(),
      assemblyMinutes: assembly.minutes,
      assemblySteps: assembly.steps,
    },
    hardware,
    notes,
    panels,
  }
}

export const kitchenBaseType: CabinetTypeDefinition = {
  id: KITCHEN_BASE_TYPE_ID,
  name: 'Долен кухненски шкаф',
  category: 'kitchen-base',
  description:
    'Корпус на крачета. По избор фазер, врати и чекмеджета. Горе: две бленди, една плоскост между страниците, без плот или бленда надолу (мивка).',
  defaultParams: { ...DEFAULT_KITCHEN_BASE_PARAMS },
  generate: generateKitchenBase,
}
