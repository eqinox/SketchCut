import type { CabinetInstance } from '@/types'

/**
 * A ready colour variant of the whole project, made for the client: every cabinet's carcass, door,
 * back and single-piece colours and its handles, as they were when the variant was saved. The
 * client switches between them in the shared room; the owner can put one back on the project.
 */
export type ColorVariant = {
  id: string
  name: string
  /** Cabinet id → its colour and handle fields. */
  looks: Record<string, Record<string, unknown>>
}

/** The fields of a cabinet that a variant carries: colours and handles, nothing about sizes. */
export const VARIANT_KEYS = [
  'carcassFinishId',
  'frontFinishId',
  'backFinishId',
  'pieceFinishes',
  'includeHandles',
  'handleSku',
  'handleOverrides',
] as const

const MAX_VARIANTS = 8

function lookOf(params: Record<string, unknown>): Record<string, unknown> {
  const look: Record<string, unknown> = {}
  for (const key of VARIANT_KEYS) {
    if (params[key] !== undefined) look[key] = JSON.parse(JSON.stringify(params[key])) as unknown
  }
  return look
}

/** The project's colours and handles now, as a variant. */
export function captureVariant(cabinets: CabinetInstance[], id: string, name: string): ColorVariant {
  const looks: Record<string, Record<string, unknown>> = {}
  for (const cabinet of cabinets) looks[cabinet.id] = lookOf(cabinet.params)
  return { id, name, looks }
}

/** The cabinets dressed in a variant. A cabinet the variant does not know keeps what it has. */
export function applyVariant(cabinets: CabinetInstance[], variant: ColorVariant): CabinetInstance[] {
  return cabinets.map((cabinet) => {
    const look = variant.looks[cabinet.id]
    if (!look) return cabinet
    const params: Record<string, unknown> = { ...cabinet.params }
    for (const key of VARIANT_KEYS) delete params[key]
    Object.assign(params, look)
    return JSON.stringify(params) === JSON.stringify(cabinet.params) ? cabinet : { ...cabinet, params }
  })
}

/** Whether the project already looks exactly like this variant. */
export function variantMatches(cabinets: CabinetInstance[], variant: ColorVariant): boolean {
  return applyVariant(cabinets, variant).every((cabinet, index) => cabinet === cabinets[index])
}

/** Every board colour a variant uses, for the little swatches next to its name. */
export function variantFinishIds(variant: ColorVariant): string[] {
  const ids = new Set<string>()
  for (const look of Object.values(variant.looks)) {
    for (const key of ['carcassFinishId', 'frontFinishId', 'backFinishId']) {
      const id = look[key]
      if (typeof id === 'string' && id) ids.add(id)
    }
    const pieces = look.pieceFinishes
    if (pieces && typeof pieces === 'object' && !Array.isArray(pieces)) {
      for (const id of Object.values(pieces as Record<string, unknown>)) if (typeof id === 'string' && id) ids.add(id)
    }
  }
  return [...ids]
}

export function parseColorVariants(raw: unknown): ColorVariant[] {
  if (!Array.isArray(raw)) return []
  const out: ColorVariant[] = []
  for (const item of raw.slice(0, MAX_VARIANTS)) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue
    const row = item as Record<string, unknown>
    if (typeof row.id !== 'string' || !row.looks || typeof row.looks !== 'object' || Array.isArray(row.looks)) continue
    const looks: Record<string, Record<string, unknown>> = {}
    for (const [cabinetId, look] of Object.entries(row.looks as Record<string, unknown>)) {
      if (!look || typeof look !== 'object' || Array.isArray(look)) continue
      const kept: Record<string, unknown> = {}
      for (const key of VARIANT_KEYS) {
        const value = (look as Record<string, unknown>)[key]
        if (value !== undefined) kept[key] = value
      }
      looks[cabinetId] = kept
    }
    const name = typeof row.name === 'string' && row.name.trim() ? row.name.trim().slice(0, 60) : `Вариант ${out.length + 1}`
    out.push({ id: row.id.slice(0, 40), name, looks })
  }
  return out
}
