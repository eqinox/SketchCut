import { DEFAULT_ASSEMBLY_TIME_SETTINGS, collectCabinetAssembly, type AssemblyTimeSettings } from '@/lib/assembly-time'
import { DEFAULT_HARDWARE_SETTINGS, omitsCuttingEdgingLabor, type HardwareSettings } from '@/lib/settings'
import { formatMm } from '../utils'
import { KITCHEN_BASE_JOINERY } from './joinery'
import { generateKitchenBase } from './kitchen-base'
import { DEFAULT_PANEL_THICKNESS, edges, emptyLabor, type CabinetGeneratorResult, type CabinetTypeDefinition, type GeneratedPanel } from './types'
import { isWorktopType } from './worktop'
import { isFridgeType } from './fridge'
import { isFillerType } from './filler'
import { isKickType } from './kick'

/**
 * The place of a dishwasher in the row of base cabinets. The machine is bought by the client, so
 * there is no carcass: only a front when the machine is built in, and a leg (one standing board
 * under the worktop) on a side where no cabinet stands.
 */
export const DISHWASHER_TYPE_ID = 'dishwasher'

export function isDishwasherType(typeId: string): boolean {
  return typeId === DISHWASHER_TYPE_ID
}

/** Laid and changed only in the room: these have no form and no drawing of their own. */
export function isRoomMadeType(typeId: string): boolean {
  return isWorktopType(typeId) || isDishwasherType(typeId) || isFridgeType(typeId) || isFillerType(typeId) || isKickType(typeId)
}

/** The widths dishwashers are made in. */
export const DISHWASHER_WIDTHS_MM = [600, 450] as const
/** The front starts this high, in line with the doors of the cabinets on 100 mm legs. */
export const DISHWASHER_FRONT_FROM_FLOOR_MM = 100

/** `auto`: on the side where nothing stands beside the machine. */
export type EndLegChoice = 'auto' | 'none' | 'left' | 'right' | 'both'

export type DishwasherParams = {
  /** All of it along the wall: the machine's opening and the legs. */
  width: number
  /** From the floor to the worktop. */
  height: number
  depth: number
  thickness: number
  builtIn: boolean
  leg: EndLegChoice
  /** The legs it has now, seen from the front. */
  legLeft: boolean
  legRight: boolean
}

export const DEFAULT_DISHWASHER_PARAMS: DishwasherParams = {
  width: DISHWASHER_WIDTHS_MM[0],
  height: 820,
  depth: 560,
  thickness: DEFAULT_PANEL_THICKNESS,
  builtIn: false,
  leg: 'auto',
  legLeft: false,
  legRight: false,
}

export function parseEndLeg(raw: unknown): EndLegChoice {
  return raw === 'none' || raw === 'left' || raw === 'right' || raw === 'both' ? raw : 'auto'
}

export function parseDishwasherParams(raw: Record<string, unknown>): DishwasherParams {
  const d = DEFAULT_DISHWASHER_PARAMS
  const num = (key: 'width' | 'height' | 'depth' | 'thickness') => {
    const value = raw[key]
    return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : d[key]
  }
  return {
    width: num('width'),
    height: num('height'),
    depth: num('depth'),
    thickness: num('thickness'),
    builtIn: raw.builtIn === true,
    leg: parseEndLeg(raw.leg),
    legLeft: raw.legLeft === true,
    legRight: raw.legRight === true,
  }
}

/** What the legs take from the whole width. */
export function dishwasherLegsMm(raw: Record<string, unknown>): number {
  const p = parseDishwasherParams(raw)
  return ((p.legLeft ? 1 : 0) + (p.legRight ? 1 : 0)) * p.thickness
}

/** The clear width between the cabinets (or the leg) for the machine. */
export function dishwasherOpening(raw: Record<string, unknown>): number {
  return parseDishwasherParams(raw).width - dishwasherLegsMm(raw)
}

export function dishwasherError(raw: Record<string, unknown>): string | null {
  const p = parseDishwasherParams(raw)
  const opening = dishwasherOpening(raw)
  if (opening < 400 || opening > 1000) return 'Мястото за миялната трябва да е между 400 и 1000 мм.'
  if (p.height < 700 || p.height > 1000) return 'Височината трябва да е между 700 и 1000 мм.'
  if (p.depth < 300 || p.depth > 800) return 'Дълбочината трябва да е между 300 и 800 мм.'
  return null
}

function generateDishwasher(raw: Record<string, unknown>, settings?: unknown): CabinetGeneratorResult {
  const own = settings as { hardware?: HardwareSettings; assemblyTime?: AssemblyTimeSettings } | undefined
  const hw = own?.hardware ?? DEFAULT_HARDWARE_SETTINGS
  const p = parseDishwasherParams(raw)
  const opening = dishwasherOpening(raw)
  const legs = [...(p.legLeft ? ['leg-left'] : []), ...(p.legRight ? ['leg-right'] : [])]
  const notes = [`Място за миялна машина: ${formatMm(opening)} мм. Самата машина не е в цената.`]
  const panels: GeneratedPanel[] = []
  const hardware: CabinetGeneratorResult['hardware'] = []
  if (p.builtIn) {
    // The front is cut like the door of a base cabinet this wide, so it lines up with those beside it.
    const like = generateKitchenBase(
      {
        width: opening,
        height: p.height - DISHWASHER_FRONT_FROM_FLOOR_MM,
        depth: p.depth,
        thickness: p.thickness,
        depthMode: 'without-door',
        doorCount: 1,
        includeHandles: raw.includeHandles,
        handleSku: raw.handleSku,
        handleOverrides: raw.handleOverrides,
      },
      settings,
    )
    for (const door of like.panels.filter((panel) => panel.role === 'door')) {
      panels.push({
        ...door,
        name: door.excludeFromCutting ? 'Поръчай: Чело за миялна' : 'Чело за миялна',
        note: door.excludeFromCutting
          ? 'Хваща се на вратата на машината. Готов размер. Не се реже и не се кантира при нас. Поръчай отделно.'
          : 'Хваща се на вратата на машината. Кант 2 мм от 4 страни. Размерът е за рязане (без канта).',
      })
    }
    hardware.push(...like.hardware.filter((line) => line.id?.startsWith('handle-')))
    notes.push('За вграждане: челото се хваща на вратата на машината. Винтовете и планките идват с нея.')
  }
  if (legs.length > 0) {
    panels.push({
      role: 'side',
      name: 'Крак до миялната',
      width: p.depth,
      height: p.height,
      quantity: legs.length,
      canRotate: false,
      edges: { ...edges({ top: true, left: true, right: true, bottom: true }, 'mm2'), sideThickness: { bottom: 'mm05', right: 'mm05' } },
      note: 'От пода до плота. Кант 2 мм: предна и горна. Кант 0.5 мм: долна и задна.',
      pieceKeys: legs,
    })
  }
  const assembly = collectCabinetAssembly({
    settings: own?.assemblyTime ?? DEFAULT_ASSEMBLY_TIME_SETTINGS,
    panels,
    width: p.width,
    height: p.height,
    depth: p.depth,
    hasLegs: false,
    hasTopRails: false,
    hasTop: false,
    plinthCount: 0,
    hasBack: false,
    shelfCount: 0,
    doorCount: p.builtIn ? 1 : 0,
    drawerCount: 0,
    hasClothesRail: false,
    dishwasher: { front: p.builtIn, legs: legs.length },
    externalDoors: hw.externalDoors,
    skipEdgeFinishing: omitsCuttingEdgingLabor(hw),
  })
  return {
    joinery: KITCHEN_BASE_JOINERY,
    labor: { ...emptyLabor(), assemblyMinutes: assembly.minutes, assemblySteps: assembly.steps },
    hardware,
    notes,
    panels,
  }
}

export const dishwasherType: CabinetTypeDefinition = {
  id: DISHWASHER_TYPE_ID,
  name: 'Миялна машина',
  category: 'kitchen-base',
  description: 'Място за миялна машина между долните шкафове, с крак в празния край.',
  defaultParams: { ...DEFAULT_DISHWASHER_PARAMS },
  generate: generateDishwasher,
}
