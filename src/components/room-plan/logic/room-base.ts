import type { KitchenMeasures } from '@/components/room-plan/logic/kitchen-measures'
import type { RoomPieces } from '@/components/room-plan/logic/use-room-pieces'
import type { StudioState } from '@/components/room-plan/logic/use-studio-state'
import type { RoomPlanProps } from '@/components/room-plan/props'

/** What every group of actions starts from: the project, what is picked and open, where the cabinets stand. */
export type RoomBase = RoomPlanProps & StudioState & RoomPieces & KitchenMeasures
