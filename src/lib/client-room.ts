import { isCombinationType } from '@/lib/cabinets/compose'
import type { PullSku } from '@/lib/cabinets/pulls'
import { swapColor } from '@/lib/project-colors'
import type { CabinetInstance } from '@/types'

/** What the client tried in the shared room: colour groups swapped and one handle for all. */
export type ClientChoices = {
  /** Colour the project had → colour the client picked. */
  colors: Record<string, string>
  /** One handle on every door and drawer; null keeps the handles of the project. */
  handle: PullSku | null
}

export const NO_CHOICES: ClientChoices = { colors: {}, handle: null }

function withHandle(params: Record<string, unknown>, sku: PullSku): Record<string, unknown> {
  const next: Record<string, unknown> = { ...params }
  delete next.handleOverrides
  next.includeHandles = sku !== 'none'
  next.handleSku = sku === 'none' ? 'normal' : sku
  return next
}

/**
 * The project's cabinets with the client's choices on them. Every colour group is swapped from
 * the project's own colour, so two groups never run into each other: group 1 made the colour of
 * group 2 stays its own group.
 */
export function applyClientChoices(cabinets: CabinetInstance[], choices: ClientChoices): CabinetInstance[] {
  const swaps = Object.entries(choices.colors).filter(([from, to]) => from !== to)
  return cabinets.map((cabinet) => {
    if (isCombinationType(cabinet.typeId)) return cabinet
    let params = cabinet.params
    // First every changed colour to a mark of its own, then each mark to the new colour.
    swaps.forEach(([from], index) => {
      params = swapColor(params, from, `__client_${index}`) ?? params
    })
    swaps.forEach(([, to], index) => {
      params = swapColor(params, `__client_${index}`, to) ?? params
    })
    if (choices.handle) params = withHandle(params, choices.handle)
    return params === cabinet.params ? cabinet : { ...cabinet, params }
  })
}
