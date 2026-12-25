import { DEFAULT_ASSEMBLY_TIME_SETTINGS, assemblyMinutesFromSteps, type AssemblyStep, type AssemblyTimeSettings } from '@/lib/assembly-time'
import { appliancePlace, type AppliancePlace } from './resize'
import type { CabinetGeneratorResult } from './types'

/**
 * Appliances standing in the open places of a cabinet. The client buys them, so they are never in the
 * price: only the time to fit them is. `params.appliances` says which one is in which compartment.
 */
export type ApplianceKind = 'oven' | 'microwave' | 'fridge'

export const APPLIANCES: Record<
  ApplianceKind,
  { name: string; w: number; h: number; d: number; fit: string; hint: string; minutes: 'installOvenMinutes' | 'installMicrowaveMinutes' | 'installFridgeInMinutes' }
> = {
  // `w`, `h`, `d`: the least clear place each one is made for.
  oven: { name: 'Фурна', w: 560, h: 585, d: 540, fit: 'Слагане на фурната', hint: 'влиза в мястото си, хваща се за страниците и се включва', minutes: 'installOvenMinutes' },
  microwave: { name: 'Микровълнова', w: 560, h: 360, d: 300, fit: 'Слагане на микровълновата', hint: 'влиза в мястото си, хваща се за страниците и се включва', minutes: 'installMicrowaveMinutes' },
  fridge: { name: 'Хладилник', w: 555, h: 1220, d: 540, fit: 'Вграждане на хладилника', hint: 'влиза в шкафа, закрепва се и вратата на шкафа се връзва с неговата', minutes: 'installFridgeInMinutes' },
}
export const APPLIANCE_KINDS = Object.keys(APPLIANCES) as ApplianceKind[]

export function parseAppliances(raw: unknown): Record<string, ApplianceKind> {
  if (!raw || typeof raw !== 'object') return {}
  return Object.fromEntries(Object.entries(raw).filter((row): row is [string, ApplianceKind] => APPLIANCE_KINDS.includes(row[1] as ApplianceKind)))
}

/** An oven and a microwave are seen and used from outside; a built-in fridge is behind a door. */
export function applianceFits(kind: ApplianceKind, place: AppliancePlace): boolean {
  const need = APPLIANCES[kind]
  return !place.taken && (kind === 'fridge' || place.open) && place.w >= need.w && place.h >= need.h && place.d >= need.d
}

/** The compartments an appliance could stand in, and what stands there now. */
export function appliancePlaces(typeId: string, params: Record<string, unknown>) {
  const chosen = parseAppliances(params.appliances)
  return appliancePlace(typeId, params).map((place) => {
    const kinds = APPLIANCE_KINDS.filter((kind) => applianceFits(kind, place))
    const wanted = chosen[place.id]
    return { ...place, kinds, wanted, kind: wanted && kinds.includes(wanted) ? wanted : undefined }
  })
}

export function withAppliance(raw: unknown, zoneId: string, kind: ApplianceKind | null): Record<string, ApplianceKind> {
  const next = parseAppliances(raw)
  if (kind) next[zoneId] = kind
  else delete next[zoneId]
  return next
}

/** Adds the time to fit the cabinet's appliances, and the note that they are not in the price. */
export function applyAppliances(result: CabinetGeneratorResult, typeId: string, params: Record<string, unknown>, settings?: unknown): CabinetGeneratorResult {
  if (Object.keys(parseAppliances(params.appliances)).length === 0) return result
  const kinds = appliancePlaces(typeId, params).flatMap((place) => (place.kind ? [place.kind] : []))
  if (kinds.length === 0) return result
  const time = (settings as { assemblyTime?: AssemblyTimeSettings } | undefined)?.assemblyTime ?? DEFAULT_ASSEMBLY_TIME_SETTINGS
  const steps: AssemblyStep[] = [...(result.labor.assemblySteps ?? [])]
  for (const kind of APPLIANCE_KINDS) {
    const count = kinds.filter((item) => item === kind).length
    if (count === 0) continue
    const about = APPLIANCES[kind]
    const minutes = (time[about.minutes] ?? DEFAULT_ASSEMBLY_TIME_SETTINGS[about.minutes]) * count
    if (minutes > 0) steps.push({ id: `appliance-${kind}`, label: about.fit, minutes, quantity: count, unitOne: 'уред', unitMany: 'уреда', hint: about.hint })
  }
  return {
    ...result,
    notes: [...result.notes, `${kinds.map((kind) => APPLIANCES[kind].name).join(', ')}: ${kinds.length === 1 ? 'уредът се купува' : 'уредите се купуват'} от клиента и не ${kinds.length === 1 ? 'е' : 'са'} в цената. Смята се само слагането.`],
    labor: { ...result.labor, assemblySteps: steps, assemblyMinutes: assemblyMinutesFromSteps(steps) },
  }
}
