import {
  DEFAULT_NIGHTSTAND_PARAMS,
  generatePlinthCabinet,
  parseNightstandParams,
  type NightstandParams,
} from './nightstand'
import type { CabinetGeneratorResult, CabinetTypeDefinition } from './types'

export const BOX_TYPE_ID = 'box'

export type BoxParams = NightstandParams

/**
 * A plain box: two sides, a bottom and a top between them. Nothing inside, no plinth or legs.
 * Everything else (base, shelves, dividers, doors, drawers, back, rails) is added on top of it.
 * Doors are always hinged: sliding doors belong to the wardrobe.
 */
export const DEFAULT_BOX_PARAMS: BoxParams = {
  ...DEFAULT_NIGHTSTAND_PARAMS,
  width: 600,
  height: 720,
  depth: 560,
  useLegs: false,
  noBase: true,
  topStyle: 'panel',
  doorStyle: 'hinged',
}

function boxRaw(raw: Record<string, unknown>): Record<string, unknown> {
  return { ...DEFAULT_BOX_PARAMS, ...raw, doorStyle: 'hinged' }
}

export function parseBoxParams(raw: Record<string, unknown>): BoxParams {
  return parseNightstandParams(boxRaw(raw))
}

export function generateBox(raw: Record<string, unknown>, settings?: unknown): CabinetGeneratorResult {
  return generatePlinthCabinet(boxRaw(raw), settings, { topInner: true, label: 'Кутия' })
}

export const boxType: CabinetTypeDefinition = {
  id: BOX_TYPE_ID,
  name: 'Кутия',
  category: 'other',
  description:
    'Проста кутия: страници, дъно и плот между тях. Надгражда се: цокъл или крачета, рафтове, разделители, врати, чекмеджета, гръб, лост.',
  defaultParams: { ...DEFAULT_BOX_PARAMS },
  generate: generateBox,
}
