import type { RoomBase } from '@/components/room-plan/logic/room-base'
import { withOpening, DRAFT_OPENING_ID, openingsIn, type RoomOpening } from '@/lib/room-openings'

/** The windows, doors, niches, sockets… on the walls. */
export function openingActions({ room, onChange, selectedOpening, setSelectedOpening }: RoomBase) {
  const openings = openingsIn(room)
  const setOpenings = (list: RoomOpening[]) => onChange({ ...room, openings: list })
  return {
    openings,
    /** Without the one that is still being drawn. */
    madeOpenings: openings.filter((opening) => opening.id !== DRAFT_OPENING_ID),
    pickedOpening: openings.find((opening) => opening.id === selectedOpening) ?? null,
    setOpenings,
    patchOpening: (id: string, part: Partial<RoomOpening>) =>
      setOpenings(withOpening(room, openings, id, part)),
    removeOpening: (id: string) => {
      setOpenings(openings.filter((item) => item.id !== id))
      setSelectedOpening((current) => (current === id ? null : current))
    },
  }
}
export type OpeningActions = ReturnType<typeof openingActions>
