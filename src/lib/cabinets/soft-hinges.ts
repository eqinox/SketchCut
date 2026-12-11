import { createContext } from 'react'

/** Whether this cabinet's doors hang on soft-closing hinges, for how they shut in 3D. */
export const SoftHingesContext = createContext(true)

/** A cabinet's own kind of hinge, else the workshop's setting. */
export function softHinges(params: Record<string, unknown>, useNormalHinge: boolean): boolean {
  if (params.hingeKind === 'soft') return true
  if (params.hingeKind === 'normal') return false
  return !useNormalHinge
}
