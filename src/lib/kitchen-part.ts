import { KITCHEN_WALL_TYPE_ID } from '@/lib/cabinets/kitchen-wall'
import { isDishwasherType } from '@/lib/cabinets/dishwasher'
import { columnOf } from '@/lib/room-place'

export type KitchenPart = 'upper' | 'lower'

/**
 * Whether a kitchen cabinet is one of the upper or of the lower ones. In a column the lowest cabinet
 * is a lower one and what stands on it (the oven and the microwave) is upper. A column in one piece
 * has its cupboard at the top, over the washing machine: upper.
 */
export function kitchenPartOf(
  cabinet: { id: string; typeId: string },
  standing: readonly { id: string; on?: string; cabinetId: string }[],
): KitchenPart {
  const place = standing.find((row) => row.cabinetId === cabinet.id)
  if (place) {
    const column = columnOf(place.id, standing)
    if (column.length > 1) return column[0]!.id === place.id ? 'lower' : 'upper'
  }
  if (cabinet.typeId === KITCHEN_WALL_TYPE_ID) return 'upper'
  return cabinet.typeId === 'kitchen-base' || isDishwasherType(cabinet.typeId) ? 'lower' : 'upper'
}
