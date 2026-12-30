import type { RoomModel } from '@/components/room-plan/logic/use-room-plan'
import { RoomPhoto } from '@/components/RoomPhoto'
import type { RoomStretch } from '@/lib/view3d/room-photo'

/** The sides of the picked cabinet that can be pulled in the 3D. */
function stretchOf({ selectedRow: row, pickedStanding: standing, stretchSides, stretched, stretchDone }: RoomModel): RoomStretch | null {
  const sides = row ? stretchSides(row) : []
  if (!row || !standing || sides.length === 0) return null
  const { id, x, y, w, d, lift, h, turn } = standing
  return {
    box: { id, x, y, w, d, lift, h, turn },
    sides,
    limit: (side, by) => stretched(row, side, by) ?? { by: 0, box: standing, text: '' },
    done: (side, by) => stretchDone(row, side, by),
  }
}

/** The room in 3D. In the design view cabinets are moved, drawn and pulled in it too. */
export function Room3d({ plan, heightClass, bare }: { plan: RoomModel; heightClass: string; bare: boolean }) {
  const { room, cabinets, finishes, onChange, selected, setSelected, selectedOpening, setSelectedOpening, studio, walk, pen, drawCabinet, ghost, sketch } = plan
  const { lampOn, night, blindsDown, ledOn } = plan
  return (
    <RoomPhoto
      key={plan.graphics}
      room={room}
      cabinets={cabinets}
      finishes={finishes}
      onChange={onChange}
      pickedId={selected}
      onPick={(id) => {
        setSelected(id)
        if (id) setSelectedOpening(null)
      }}
      heightClass={heightClass}
      bare={bare}
      drawing={studio && drawCabinet}
      sketch={ghost ?? sketch}
      onSketch={(rect) => plan.finishSketch(rect, ' по пода')}
      onMovePiece={studio ? plan.movePiece : undefined}
      stretch={studio && !walk ? stretchOf(plan) : null}
      slide={studio && !walk ? plan.slide : null}
      moveOn={plan.moveOn}
      lighting={{ lamp: lampOn, night, blinds: blindsDown, led: ledOn }}
      walk={studio && walk ? 'free' : false}
      openingTool={studio ? pen : undefined}
      selectedOpeningId={studio ? selectedOpening : undefined}
      onSelectOpening={
        studio
          ? (id) => {
              setSelectedOpening(id)
              if (id) setSelected(null)
            }
          : undefined
      }
      editOpenings={studio}
      keyFly={studio}
      onStudio={(next) => {
        plan.setRoomStudio(next)
        // The design view starts with the whole room in sight, once the room is built.
        if (next && studio) window.setTimeout(() => next.showRoom(), 150)
      }}
      // In the design mode the button is under „Изглед“.
      photoButton={!studio}
    />
  )
}
