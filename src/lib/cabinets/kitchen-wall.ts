import { parsePartColors, DEFAULT_PART_COLORS } from './colors'
import {
  confirmatCount,
  fastenerLine,
  isSoftCloseSlide,
  SCREW_5X60,
  pricedLine,
} from './hardware'
import { KITCHEN_WALL_JOINERY, measureCarcass } from './joinery'
import { MIRROR_HALO_LABEL, type MirrorHalo } from './mirror'
import { appendHardboard, appendZonedInterior, parseInteriorFittings, shelfFrontInsetMm, shelfPanelDepth } from './fronts'
import {
  DEFAULT_PANEL_THICKNESS,
  flushCarcassDepth,
  emptyLabor,
  edges,
  panelHoleFits,
  panelHoleNote,
  type CabinetGeneratorResult,
  type CabinetTypeDefinition,
  type GeneratedPanel,
  type PanelHole,
  KITCHEN_WALL_SHELF_FRONT_INSET,
} from './types'
import type { HardwareSettings } from '@/lib/settings'
import { DEFAULT_HARDWARE_SETTINGS, omitsCuttingEdgingLabor } from '@/lib/settings'
import { formatMm } from '../utils'
import type { RuleBlock } from './rule-text'
import {
  collectCabinetAssembly,
  parseDrawerMeasureLevel,
  type AssemblyTimeSettings,
} from '@/lib/assembly-time'
import { DEFAULT_ASSEMBLY_TIME_SETTINGS } from '@/lib/assembly-time'
import type { CabinetPartColors } from './colors'
import type { InteriorFittings } from './fronts'
import { cutDuctHoles, ductHoles, parseDuct, type Duct } from './duct'
import { layoutInterior, type InteriorLayout } from './zones'

export const KITCHEN_WALL_TYPE_ID = 'kitchen-wall'

export const DEFAULT_HOOD_DIAMETER_MM = 120
export const DEFAULT_HOOD_RECT_W_MM = 496
export const DEFAULT_HOOD_RECT_D_MM = 264
/** How high a usual hood under a cabinet is. Its depth is the cabinet's, with the doors. */
export const DEFAULT_HOOD_HEIGHT_MM = 150

/** 'round': the hood hangs under the cabinet, only its pipe goes in. 'rect': built in, the hood itself goes in. */
export type HoodShape = 'round' | 'rect'

export interface KitchenWallParams extends InteriorFittings {
  width: number
  height: number
  depth: number
  thickness: number
  hasHood: boolean
  hoodShape: HoodShape
  /** Round opening on the bottom, and the duct hole on shelves. */
  hoodDiameter: number
  hoodRectW: number
  hoodRectD: number
  /** How high the hood under the cabinet is. */
  hoodHeight: number
  hoodMotors: 1 | 2
  /** LED strip along the back edge under the bottom: its tone. Null: none. */
  led: MirrorHalo | null
  /** The power supply and the switch are counted here. The cabinets beside it take their light from it. */
  ledPower: boolean
  /** The hood's pipe where it goes through this cabinet, to the hole in the wall. Laid in the room. */
  duct: Duct | null
  colors: CabinetPartColors
}

export const DEFAULT_KITCHEN_WALL_PARAMS: KitchenWallParams = {
  width: 600,
  height: 900,
  depth: 330,
  thickness: DEFAULT_PANEL_THICKNESS,
  hasHood: false,
  hoodShape: 'round',
  hoodDiameter: DEFAULT_HOOD_DIAMETER_MM,
  hoodRectW: DEFAULT_HOOD_RECT_W_MM,
  hoodRectD: DEFAULT_HOOD_RECT_D_MM,
  hoodHeight: DEFAULT_HOOD_HEIGHT_MM,
  hoodMotors: 1,
  led: null,
  ledPower: true,
  duct: null,
  shelfCount: 0,
  movableShelves: [],
  hasBack: true,
  nailBack: false,
  doorCount: 0,
  doorStyle: 'hinged',
  slidingEdges: [],
  slidingDoorCount: 2,
  slidingUpperTrackColor: 'black',
  slidingLowerTrackColor: 'black',
  slidingHandleSkuId: '',
  slidingCapSkuId: '',
  slidingSoftCloseLeft: 1,
  slidingSoftCloseRight: 1,
  drawerFrontHeights: [],
  cutFromOneBoard: false,
  includeHandles: true,
  handleSku: 'normal',
  handleOverrides: {},
  hasClothesRail: false,
  clothesRails: [],
  slideKind: 'roller',
  slideLength: 250,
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

function parseHoodShape(raw: unknown): HoodShape {
  return raw === 'rect' ? 'rect' : 'round'
}

export function parseKitchenWallParams(raw: Record<string, unknown>): KitchenWallParams {
  const d = DEFAULT_KITCHEN_WALL_PARAMS
  const num = (key: keyof KitchenWallParams, fallback: number) => {
    const v = raw[key]
    return typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : fallback
  }
  const depth = num('depth', d.depth)
  return {
    width: num('width', d.width),
    height: num('height', d.height),
    depth,
    thickness: num('thickness', d.thickness),
    hasHood: raw.hasHood === true,
    hoodShape: parseHoodShape(raw.hoodShape),
    hoodDiameter: num('hoodDiameter', d.hoodDiameter),
    hoodRectW: num('hoodRectW', d.hoodRectW),
    hoodRectD: num('hoodRectD', d.hoodRectD),
    hoodHeight: num('hoodHeight', d.hoodHeight),
    hoodMotors: raw.hoodMotors === 2 ? 2 : 1,
    led: raw.led === 'warm' || raw.led === 'neutral' || raw.led === 'cool' ? raw.led : null,
    ledPower: raw.ledPower !== false,
    duct: parseDuct(raw.duct),
    ...parseInteriorFittings(
      { ...raw, shelfFrontInset: raw.shelfFrontInset ?? KITCHEN_WALL_SHELF_FRONT_INSET },
      depth,
    ),
    hasBack: typeof raw.hasBack === 'boolean' ? raw.hasBack : d.hasBack,
    colors: parsePartColors(raw.colors),
  }
}

/** The depth of the sides, however the cabinet's was typed. */
export function wallCarcassDepth(raw: Record<string, unknown>): number {
  const p = parseKitchenWallParams(raw)
  return flushCarcassDepth(p.depth, p.thickness, p.depthMode)
}

/** Where its shelves and uprights are. */
export function wallInterior(p: KitchenWallParams): InteriorLayout {
  return layoutInterior({
    innerH: p.height - 2 * p.thickness,
    innerW: p.width - 2 * p.thickness,
    thickness: p.thickness,
    fixedShelves: p.fixedShelves,
    partitions: p.partitions,
    doorSpan: p.doorSpan,
    doorCount: p.doorCount,
    shelfCount: p.shelfCount,
    movableShelves: p.movableShelves,
    drawerFrontHeights: p.drawerFrontHeights,
    cutFromOneBoard: p.cutFromOneBoard,
    hasClothesRail: p.hasClothesRail,
    clothesRails: p.clothesRails,
    zones: p.zones,
    overlayCovers: { top: true, bottom: true },
  })
}

/** How far the hood comes below the cabinet: nothing for a built-in one. */
export function hoodDrop(typeId: string, raw: Record<string, unknown>): number {
  if (typeId !== KITCHEN_WALL_TYPE_ID) return 0
  const p = parseKitchenWallParams(raw)
  return p.hasHood && p.hoodShape === 'round' ? p.hoodHeight : 0
}

/** How long the LED strip under the cabinet is. A hood under it takes the whole bottom, so there is none. */
export function wallLedLength(p: Pick<KitchenWallParams, 'led' | 'hasHood' | 'hoodShape' | 'width'>): number {
  return p.led && !(p.hasHood && p.hoodShape === 'round') ? p.width : 0
}

/** The usual opening for a built-in hood, smaller when the bottom is. */
export function builtInHoodHole(p: { width: number; depth: number; thickness: number }) {
  return {
    hoodRectW: Math.max(50, Math.min(DEFAULT_HOOD_RECT_W_MM, p.width - p.thickness * 2 - 32)),
    hoodRectD: Math.max(50, Math.min(DEFAULT_HOOD_RECT_D_MM, p.depth - 32)),
  }
}

export function wallBottomHole(p: KitchenWallParams, panelW: number, panelD: number): PanelHole | undefined {
  if (!p.hasHood) return undefined
  const hole: PanelHole =
    p.hoodShape === 'rect'
      ? { kind: 'rect', width: p.hoodRectW, height: p.hoodRectD }
      : { kind: 'round', diameter: p.hoodDiameter }
  return panelHoleFits(panelW, panelD, hole) ? hole : undefined
}

/** Shelves above the hood always get a round duct hole. */
export function wallShelfHole(p: KitchenWallParams, panelW: number, panelD: number): PanelHole | undefined {
  // With a pipe laid to the wall only the shelves on its way are cut.
  if (!p.hasHood || p.duct) return undefined
  const hole: PanelHole = { kind: 'round', diameter: p.hoodDiameter }
  return panelHoleFits(panelW, panelD, hole) ? hole : undefined
}

export function generateKitchenWall(
  raw: Record<string, unknown>,
  settings?: unknown,
): CabinetGeneratorResult {
  const hardwareSettings = (settings as { hardware?: HardwareSettings; assemblyTime?: AssemblyTimeSettings })?.hardware ?? DEFAULT_HARDWARE_SETTINGS
  const assemblyTimeSettings = (settings as { hardware?: HardwareSettings; assemblyTime?: AssemblyTimeSettings })?.assemblyTime ?? DEFAULT_ASSEMBLY_TIME_SETTINGS
  const parsed = parseKitchenWallParams(raw)
  const p = { ...parsed, depth: flushCarcassDepth(parsed.depth, parsed.thickness, parsed.depthMode) }
  const m = measureCarcass(
    { width: p.width, height: p.height, depth: p.depth, thickness: p.thickness },
    KITCHEN_WALL_JOINERY,
  )

  const perEnd = confirmatCount(m.sideD)
  const bottomScrews = perEnd * 2
  const topScrews = perEnd * 2
  const bottomHole = wallBottomHole(p, m.bottomW, m.bottomD)
  const shelfDepth = shelfPanelDepth(m.sideD, p.thickness, shelfFrontInsetMm(p))
  const shelfHole = wallShelfHole(p, m.innerW, shelfDepth)

  const notes: string[] = [
    `Горен шкаф ${p.width} × ${p.height} × ${p.depth} мм, плоскост ${p.thickness} мм. Без крачета — окачва се на стената.`,
    `Страниците са външни: дъното и плотът влизат между тях (${m.bottomW} мм).`,
    'Кант 0.5 мм: страници — горе, долу и отпред; плот, дъно и рафтове — само отпред.',
    `Сглобяване с винтове ${SCREW_5X60.name}: ${bottomScrews} на дъното и ${topScrews} на плота (${perEnd} на страница).`,
  ]

  if (p.hasHood) {
    const motors = p.hoodMotors === 2 ? 'двоен (2 мотора)' : 'единичен (1 мотор)'
    notes.push(
      p.hoodShape === 'rect'
        ? `Абсорбаторът е за вграждане, ${motors}: влиза през изреза в дъното.`
        : `Абсорбаторът е под шкафа, ${motors}, висок ${formatMm(p.hoodHeight)} мм.`,
    )
    if (bottomHole) {
      notes.push(
        p.hoodShape === 'rect'
          ? `Абсорбатор: ${panelHoleNote(bottomHole)}${p.duct ? '' : ` На рафтовете над него — кръгъл отвор Ø${formatMm(p.hoodDiameter)} мм за въздуховода.`}`
          : p.duct
            ? `Абсорбатор: ${panelHoleNote(bottomHole)}`
            : `Абсорбатор: ${panelHoleNote(bottomHole)} Същият кръгъл отвор минава и през рафтовете над него.`,
      )
    } else {
      notes.push(
        'Абсорбаторът е включен, но отворът не събира в дъното — увеличи шкафа или намалели отвора.',
      )
    }
    if (p.shelfCount + (p.fixedShelves?.length ?? 0) > 0 && !shelfHole && !p.duct) {
      notes.push('Отвор Ø' + formatMm(p.hoodDiameter) + ' мм не събира в рафтовете.')
    }
  }

  const hardware = [
    fastenerLine(
      { ...SCREW_5X60, packPriceEur: hardwareSettings.screw5x60_500PackEur },
      bottomScrews,
      `Дъно — винтове през страниците (${perEnd} на страница)`,
    ),
    fastenerLine(
      { ...SCREW_5X60, packPriceEur: hardwareSettings.screw5x60_500PackEur },
      topScrews,
      `Плот — винтове през страниците (${perEnd} на страница)`,
    ),
  ]

  const ledMm = wallLedLength(p)
  if (p.led && ledMm > 0) {
    const metres = Math.ceil(ledMm / 100) / 10
    const length = metres.toFixed(1).replace('.', ',')
    hardware.push(
      pricedLine(
        { id: 'led-strip', name: `LED лента, ${MIRROR_HALO_LABEL[p.led].toLowerCase()} светлина`, unitPriceEur: Math.round(metres * hardwareSettings.ledStripEurPerM * 100) / 100 },
        1,
        `${length} м под дъното × ${hardwareSettings.ledStripEurPerM.toFixed(2).replace('.', ',')} €/м`,
      ),
    )
    const profile = pricedLine(
      { id: 'led-profile', name: 'Лайсна за LED лента с капачка', unitPriceEur: Math.round(metres * hardwareSettings.ledProfileEurPerM * 100) / 100 },
      1,
      hardwareSettings.ledProfileEurPerM > 0
        ? `${length} м под дъното × ${hardwareSettings.ledProfileEurPerM.toFixed(2).replace('.', ',')} €/м`
        : `${length} м под дъното. Още е без цена: слага се в Настройки.`,
    )
    if (!(hardwareSettings.ledProfileEurPerM > 0)) delete profile.unitPriceEur
    hardware.push(profile)
    if (p.ledPower) {
      hardware.push(
        pricedLine({ id: 'led-driver', name: 'Захранване за LED лента', unitPriceEur: hardwareSettings.ledDriverEur }, 1, '1 за всички горни шкафове'),
        pricedLine({ id: 'led-switch', name: 'Ключ за осветлението', unitPriceEur: hardwareSettings.ledSwitchEur }, 1, '1 за всички горни шкафове'),
      )
    }
    notes.push(`Лед осветление: под дъното, в задния му край до стената, се хваща лайсна ${formatMm(ledMm)} мм, в нея се лепи лентата и се затваря с капачката. Свети надолу по гърба и плота.`)
  }

  const panels: GeneratedPanel[] = [
    {
      role: 'side',
      name: 'Страница',
      width: m.sideD,
      height: m.sideH,
      quantity: 2,
      canRotate: false,
      edges: edges({ top: true, bottom: true, left: true }, 'mm05'),
      note: 'Кант 0.5 мм: предна, горна и долна. Страницата захлупва плота и дъното.',
      pieceKeys: ['side-left', 'side-right'],
    },
    {
      role: 'bottom',
      name: 'Дъно',
      width: m.bottomW,
      height: m.bottomD,
      quantity: 1,
      canRotate: false,
      edges: edges({ top: true }, 'mm05'),
      note: bottomHole
        ? `Кант 0.5 мм: предна. Влиза между страниците (${m.bottomW} мм). ${panelHoleNote(bottomHole)}`
        : `Кант 0.5 мм: предна. Влиза между страниците (${m.bottomW} мм).`,
      hole: bottomHole,
      pieceKeys: ['bottom'],
    },
    {
      role: 'top',
      name: 'Плот',
      width: m.railLength,
      height: m.sideD,
      quantity: 1,
      canRotate: false,
      edges: edges({ top: true }, 'mm05'),
      note: `Кант 0.5 мм: предна. Влиза между страниците (${m.railLength} мм). Хваща се с 5×60 през страниците.`,
      pieceKeys: ['top'],
    },
  ]

  const interior = appendZonedInterior(
    {
      fittings: p,
      innerW: m.innerW,
      innerH: m.innerH,
      sideD: m.sideD,
      sideH: m.innerH,
      thickness: p.thickness,
      width: p.width,
      frontHeight: p.height,
      coveringBottom: false,
      innerTop: true,
      overlayCovers: { top: true, bottom: true },
      shelfHole,
    },
    panels,
    hardware,
    notes,
    hardwareSettings,
  )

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
    depth: p.depth,
    hasLegs: false,
    hasTopRails: false,
    hasTop: true,
    isWallCabinet: true,
    hood: p.hasHood,
    led: ledMm > 0,
    plinthCount: 0,
    hasBack: p.hasBack,
    nailBack: p.nailBack === true,
    backDividerCentersMm: interior.backNails.dividerCentersMm,
    backPartialLengthsMm: interior.backNails.partialLengthsMm,
    backShelfLengthsMm: interior.backNails.shelfLengthsMm,
    shelfCount: interior.shelfCount,
    doorCount: interior.doorCount,
    drawerCount: interior.drawerCount,
    drawerMeasureLevel: parseDrawerMeasureLevel(raw.drawerMeasureLevel),
    slideStrokes: interior.slideStrokes,
    hasClothesRail: interior.clothesRailCount > 0,
    clothesRailCount: interior.clothesRailCount,
    clothesRailLengthMm: m.innerW,
    fixedShelfCount: interior.fixedShelfCount,
    bottomBetweenSides: KITCHEN_WALL_JOINERY.bottomSides === 'sides-cover-bottom',
    partitionCount: interior.partitionCount,
    softCloseDrawers: isSoftCloseSlide(p.slideKind),
    externalDoors: p.externalDoors === true || hardwareSettings.externalDoors,
    skipEdgeFinishing: omitsCuttingEdgingLabor(hardwareSettings),
  })

  // The same boards, some of them with a hole: cut only now, so the work is counted as before.
  const holes = p.duct ? ductHoles(p.duct, p, wallInterior(p)) : []
  return {
    joinery: KITCHEN_WALL_JOINERY,
    labor: {
      ...emptyLabor(),
      assemblyMinutes: assembly.minutes,
      assemblySteps: assembly.steps,
    },
    hardware,
    notes: [...notes, ...holes.map((hole) => `${DUCT_PIECE[hole.piece] ?? (hole.piece.startsWith('divider') ? 'Разделителна страница' : 'Рафт')}: ${hole.text}`)],
    panels: p.duct ? cutDuctHoles(panels, holes, p.duct.dia) : panels,
  }
}

const DUCT_PIECE: Record<string, string> = { 'side-left': 'Лява страница', 'side-right': 'Дясна страница', top: 'Плот', back: 'Гръб' }

export function hoodRuleBlock(): RuleBlock {
  return {
    title: 'Абсорбатор',
    lines: [
      `Под шкафа: кръгъл отвор Ø${formatMm(DEFAULT_HOOD_DIAMETER_MM)} мм в средата на дъното за тръбата. За вграждане: изрез ${DEFAULT_HOOD_RECT_W_MM} × ${DEFAULT_HOOD_RECT_D_MM} мм за самия уред.`,
      ` Рафтовете над него имат кръгъл отвор за въздуховода.`,
      'Слагането е 1 час, сменя се в Настройки. Самият абсорбатор се купува отделно и не влиза в цената.',
    ],
  }
}

export const kitchenWallType: CabinetTypeDefinition = {
  id: KITCHEN_WALL_TYPE_ID,
  name: 'Горен кухненски шкаф',
  category: 'kitchen-wall',
  description:
    'Окачен корпус: страниците захлупват плота и дъното. По избор фазер, рафтове, врати и отвор за абсорбатор.',
  defaultParams: { ...DEFAULT_KITCHEN_WALL_PARAMS },
  generate: generateKitchenWall,
}
