import type { RoomPlanProps } from '@/components/room-plan/props'
import { DEFAULT_WORKTOP_PARAMS, isWorktopType } from '@/lib/cabinets/worktop'
import { hoodDepthOf, leadingHood } from '@/lib/hood-seat'
import { roomLed } from '@/lib/room-led'
import { kitchenSizes } from '@/lib/settings'
import type { StandingCabinet } from '@/lib/worktops'

/** The heights and depths the kitchen in this room goes by. */
export function kitchenMeasures({ room, pricing }: RoomPlanProps, standing: StandingCabinet[]) {
  const kitchen = kitchenSizes(pricing.hardware)
  // The wall cabinets hang over the base ones, the worktop and the splashback; the tall ones end level with them.
  const worktopHeight = standing.find((row) => isWorktopType(row.typeId))?.h ?? DEFAULT_WORKTOP_PARAMS.height
  const wallLift = kitchen.kitchenBaseHeightMm + worktopHeight + kitchen.kitchenSplashMm
  const wallTop = Math.min(room.height, Math.max(1750, wallLift + kitchen.kitchenWallHeightMm))
  const roomHood = leadingHood(standing)
  return { kitchen, wallLift, wallTop, roomHood, roomHoodDepth: roomHood && hoodDepthOf(roomHood.params), light: roomLed(standing) }
}
export type KitchenMeasures = ReturnType<typeof kitchenMeasures>
