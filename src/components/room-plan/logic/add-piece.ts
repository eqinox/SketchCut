import { clampCabinet, isOutside, overFloorOf, sizeOfCabinet } from '@/components/room-plan/logic/pieces'
import type { RoomBase } from '@/components/room-plan/logic/room-base'
import { hoodDrop } from '@/lib/cabinets/kitchen-wall'
import { defaultLift, type RoomPiece } from '@/lib/room'
import { openingsIn, type RoomWall } from '@/lib/room-openings'
import { generateId } from '@/lib/utils'

const STEP_MM = 100
const isSide = (wall: RoomWall) => wall === 'left' || wall === 'right'

/** Stands the project's cabinet chosen in the list on the first free place: on the floor, else in a niche. */
export function addPiece({ room, cabinets, byId, placed, pick, wallLift, onChange, setNote, pickPiece }: RoomBase) {
  const cabinet = byId.get(pick)
  const size = sizeOfCabinet(cabinet, cabinets)
  if (!cabinet || !size) return
  const { w, d, h } = size
  const lift = defaultLift(cabinet.typeId, h, room.height, wallLift + hoodDrop(cabinet.typeId, cabinet.params))
  const draft: RoomPiece = { id: generateId(), cabinetId: cabinet.id, x: 0, y: 0, lift, turn: 0 }
  const niches = openingsIn(room).filter((opening) => opening.kind === 'niche')
  const goesInNiche = niches.some((niche) => {
    const [along, cross, roomCross] = isSide(niche.wall) ? [d, w, room.width] : [w, d, room.depth]
    return along <= niche.span + 1 && h <= niche.height + 1 && cross <= roomCross + niche.depth + 1
  })
  if ((w > room.width || d > room.depth || h > room.height) && !goesInNiche) {
    setNote('Мебелът е по-голям от стаята.')
    return
  }
  const isFreeAt = (x: number, y: number) => !placed.some((row) => overFloorOf(row, { x, y, w, d }))
  const seated = clampCabinet(room, draft, cabinet, cabinets)
  const onFloor = () => {
    for (let y = 0; y <= room.depth - d; y += STEP_MM) {
      for (let x = 0; x <= room.width - w; x += STEP_MM) if (isFreeAt(x, y)) return { ...seated, x, y }
    }
  }
  const inNiche = () => {
    for (const niche of niches) {
      const own = isSide(niche.wall) ? d : w
      const along = niche.along + Math.max(0, Math.round((niche.span - Math.min(own, niche.span)) / 2))
      const at = {
        front: { x: along, y: -niche.depth },
        back: { x: along, y: room.depth - d + niche.depth },
        left: { x: -niche.depth, y: along },
        right: { x: room.width - w + niche.depth, y: along },
      }[niche.wall]
      const trial = clampCabinet(room, { ...draft, ...at }, cabinet, cabinets)
      if (isOutside(room, { x: trial.x, y: trial.y, w, d }) && isFreeAt(trial.x, trial.y)) return trial
    }
  }
  const seat = onFloor() ?? inNiche()
  if (!seat && placed.length > 0) {
    setNote('Няма свободно място на стъпка 100 мм. Премести нещо и опитай пак.')
    return
  }
  setNote('')
  pickPiece(draft.id)
  onChange({ ...room, pieces: [...room.pieces, seat ?? seated] })
}
