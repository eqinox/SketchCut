import { isLaid, withoutPieces } from '@/components/room-plan/logic/pieces'
import type { RoomBase } from '@/components/room-plan/logic/room-base'

/** Delete asks first: off the room only, or out of the project too (list, cutting, price). */
export function removal({ room, byId, selected, selectedCabinet, confirmRemove, setConfirmRemove, setSelected, onChange, onRemoveCabinet }: RoomBase) {
  const piece = confirmRemove ? room.pieces.find((item) => item.id === confirmRemove) : undefined
  const placesOf = (cabinetId: string) => room.pieces.filter((item) => item.cabinetId === cabinetId).map((item) => item.id)
  const takeOff = (ids: string[]) => onChange({ ...room, pieces: withoutPieces(room.pieces, new Set(ids)) })

  const removeFromRoom = (pieceId: string) => {
    takeOff([pieceId])
    setSelected((current) => (current === pieceId ? null : current))
    setConfirmRemove(null)
  }
  const removeEverywhere = (pieceId: string) => {
    const cabinetId = room.pieces.find((item) => item.id === pieceId)?.cabinetId
    if (!cabinetId) return
    // Every place this cabinet stands goes with it.
    takeOff(placesOf(cabinetId))
    onRemoveCabinet(cabinetId)
    setSelected(null)
    setConfirmRemove(null)
  }
  const removeSelected = () => {
    if (!selected) return
    // A worktop is only in the room: it leaves the project with it.
    if (selectedCabinet && isLaid(selectedCabinet.typeId)) removeEverywhere(selected)
    else setConfirmRemove(selected)
  }
  return {
    removeSelected,
    removeFromRoom,
    removeEverywhere,
    /** What is asked about, and in how many other places the same cabinet stands. */
    asking: piece ? { pieceId: piece.id, name: byId.get(piece.cabinetId)?.name || 'шкаф', otherSpots: placesOf(piece.cabinetId).length - 1 } : null,
  }
}
export type Removal = ReturnType<typeof removal>
