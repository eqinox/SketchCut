import { flushCarcassDepth, type KitchenBaseParams, type KitchenWallParams, type NightstandParams } from '@/lib/cabinets'

/** A kitchen cabinet with its sides as deep as they are cut, also when the typed depth is together with the door. */
export function asCutDepth<P extends KitchenBaseParams | KitchenWallParams>(p: P): P {
  return { ...p, depth: flushCarcassDepth(p.depth, p.thickness, p.depthMode), depthMode: 'without-door' }
}

/** A box standing straight on the floor draws no plinth: its height counts as 0. */
export function withoutPlinth(p: NightstandParams): NightstandParams {
  if (!p.noBase) return p
  return { ...p, plinthHeight: p.bottomOver ? 0 : Math.max(0, p.bottomRaise ?? 0) }
}
