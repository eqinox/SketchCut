import { addPiece } from '@/components/room-plan/logic/add-piece'
import { hoodActions } from '@/components/room-plan/logic/hood-actions'
import { kitchenColors } from '@/components/room-plan/logic/kitchen-colors'
import { kitchenMeasures } from '@/components/room-plan/logic/kitchen-measures'
import { moveActions } from '@/components/room-plan/logic/move-actions'
import { openingActions } from '@/components/room-plan/logic/opening-actions'
import { planFrame } from '@/components/room-plan/logic/plan-geometry'
import { removal } from '@/components/room-plan/logic/removal'
import { resizeActions } from '@/components/room-plan/logic/resize-actions'
import type { RoomBase } from '@/components/room-plan/logic/room-base'
import { roomForClaude } from '@/components/room-plan/logic/room-for-claude'
import { studioLook } from '@/components/room-plan/logic/studio-look'
import { useFollowers } from '@/components/room-plan/logic/use-followers'
import { useItemSlide } from '@/components/room-plan/logic/use-item-slide'
import { usePlanPointer } from '@/components/room-plan/logic/use-plan-pointer'
import { useReadyStrip } from '@/components/room-plan/logic/use-ready-strip'
import { useRoomPieces } from '@/components/room-plan/logic/use-room-pieces'
import { useStudioKeys } from '@/components/room-plan/logic/use-studio-keys'
import { useStudioState } from '@/components/room-plan/logic/use-studio-state'
import { worktopActions } from '@/components/room-plan/logic/worktop-actions'
import type { RoomPlanProps } from '@/components/room-plan/props'
import { useCopy } from '@/lib/clipboard'

/** Everything a section of the room may need. A section takes `plan` and picks its own from it. */
export type RoomModel = ReturnType<typeof useRoomPlan>

export function useRoomPlan(props: RoomPlanProps) {
  const state = useStudioState()
  const pieces = useRoomPieces(props, state)
  const base: RoomBase = { ...props, ...state, ...pieces, ...kitchenMeasures(props, pieces.standing) }
  useFollowers(base)

  const openings = openingActions(base)
  const moves = moveActions(base)
  const sizes = resizeActions(base)
  const colors = kitchenColors(base)
  const strip = useReadyStrip(base, colors)
  const worktops = worktopActions(base)
  const slide = useItemSlide(worktops)
  const hoods = hoodActions(base)
  const removing = removal(base)
  const pointer = usePlanPointer(base, openings, moves, sizes)
  useStudioKeys(base, openings, moves, removing)
  const { copied: copiedRoom, copy } = useCopy()

  return {
    ...base,
    ...openings,
    ...moves,
    ...sizes,
    ...colors,
    ...strip,
    ...worktops,
    slide,
    ...hoods,
    ...removing,
    ...pointer,
    ...studioLook(base, openings),
    frame: planFrame(props.room),
    addPiece: () => addPiece(base),
    copiedRoom,
    copyRoomForClaude: () => copy(roomForClaude(base)),
  }
}
