import { DEFAULT_ASSEMBLY_TIME_SETTINGS, type AssemblyStep, type AssemblyTimeSettings } from '@/lib/assembly-time'
import { KITCHEN_BASE_JOINERY } from './joinery'
import { emptyLabor, type CabinetGeneratorResult, type CabinetTypeDefinition } from './types'

/** A fridge standing on its own in the kitchen. Bought by the client: no boards, only the time to put it in place. */
export const FRIDGE_TYPE_ID = 'fridge'

export function isFridgeType(typeId: string): boolean {
  return typeId === FRIDGE_TYPE_ID
}

export const FRIDGE_WIDTHS_MM = [550, 600, 700, 910] as const
/** This wide it has two doors side by side. */
export const FRIDGE_SIDE_BY_SIDE_MM = 800
export const FRIDGE_LOOKS = { white: 'Бял', steel: 'Инокс', dark: 'Черен' } as const
export type FridgeLook = keyof typeof FRIDGE_LOOKS

export type FridgeParams = { width: number; height: number; depth: number; look: FridgeLook; hinge: 'left' | 'right' }

export const DEFAULT_FRIDGE_PARAMS: FridgeParams = { width: 600, height: 1850, depth: 650, look: 'steel', hinge: 'right' }

export function parseFridgeParams(raw: Record<string, unknown>): FridgeParams {
  const d = DEFAULT_FRIDGE_PARAMS
  const num = (key: 'width' | 'height' | 'depth') => {
    const value = raw[key]
    return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : d[key]
  }
  return {
    width: num('width'),
    height: num('height'),
    depth: num('depth'),
    look: raw.look === 'white' || raw.look === 'dark' ? raw.look : 'steel',
    hinge: raw.hinge === 'left' ? 'left' : 'right',
  }
}

export function fridgeError(raw: Record<string, unknown>): string | null {
  const p = parseFridgeParams(raw)
  if (p.width < 450 || p.width > 1200) return 'Широчината на хладилника трябва да е между 450 и 1200 мм.'
  if (p.height < 800 || p.height > 2200) return 'Височината на хладилника трябва да е между 800 и 2200 мм.'
  if (p.depth < 450 || p.depth > 900) return 'Дълбочината на хладилника трябва да е между 450 и 900 мм.'
  return null
}

function generateFridge(_raw: Record<string, unknown>, settings?: unknown): CabinetGeneratorResult {
  const time = (settings as { assemblyTime?: AssemblyTimeSettings } | undefined)?.assemblyTime ?? DEFAULT_ASSEMBLY_TIME_SETTINGS
  const minutes = time.installFridgeMinutes ?? DEFAULT_ASSEMBLY_TIME_SETTINGS.installFridgeMinutes
  const steps: AssemblyStep[] =
    minutes > 0
      ? [{ id: 'fridge', label: 'Слагане на хладилника на място', minutes, quantity: 1, unitOne: 'хладилник', unitMany: 'хладилника', hint: 'нивелира се и се включва' }]
      : []
  return {
    joinery: KITCHEN_BASE_JOINERY,
    labor: { ...emptyLabor(), assemblyMinutes: minutes, assemblySteps: steps },
    hardware: [],
    notes: ['Хладилникът се купува от клиента и не е в цената. Смята се само слагането.'],
    panels: [],
  }
}

export const fridgeType: CabinetTypeDefinition = {
  id: FRIDGE_TYPE_ID,
  name: 'Хладилник',
  category: 'kitchen-base',
  description: 'Хладилник, който стои сам в редицата. Купува го клиентът.',
  defaultParams: { ...DEFAULT_FRIDGE_PARAMS },
  generate: generateFridge,
}
