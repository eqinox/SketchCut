/**
 * „Стая“: the plan, the 3D and the full-screen design view. What is where, in `room-plan/`:
 *
 * - `props.ts`: what the project gives the room, and what the room tells it back.
 * - `logic/use-room-plan.ts`: puts everything together. A section takes `plan` and picks its own from it.
 *   - `use-studio-state.ts` what is picked and open, `use-room-pieces.ts` where the cabinets stand,
 *     `kitchen-measures.ts` the heights the kitchen goes by.
 *   - `use-followers.ts`: worktops, plinths, boards to the wall, hood, pipe and light go with the cabinets.
 *   - `move-actions.ts`, `resize-actions.ts`, `add-piece.ts`, `use-ready-strip.ts`, `removal.ts`: a cabinet moved, resized,
 *     put in and taken out.
 *   - `worktop-actions.ts`, `hood-actions.ts`, `kitchen-colors.ts`, `opening-actions.ts`: the parts of the kitchen and the walls.
 *   - `use-plan-pointer.ts` the finger on the plan, `use-studio-keys.ts` the keyboard.
 *   - `plan-geometry.ts`, `pieces.ts`, `surfaces.ts`: sums without a screen.
 * - `parts/`: small pieces of the screen used in more than one place.
 * - `sections/`: the screen itself. `StudioScreen.tsx` is the full-screen design view, `RoomScreen.tsx` the room in the project,
 *   `PieceSettings.tsx` the settings of what is picked.
 */
import { useRoomPlan } from '@/components/room-plan/logic/use-room-plan'
import type { RoomPlanProps } from '@/components/room-plan/props'
import { RoomScreen } from '@/components/room-plan/sections/RoomScreen'
import { StudioScreen } from '@/components/room-plan/sections/StudioScreen'

export function RoomPlanView(props: RoomPlanProps) {
  const plan = useRoomPlan(props)
  return plan.studio ? <StudioScreen plan={plan} /> : <RoomScreen plan={plan} />
}
