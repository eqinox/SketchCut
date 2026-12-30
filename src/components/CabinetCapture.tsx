import { useEffect, useState, useSyncExternalStore, type ComponentType } from 'react'
import { MemberPreview } from '@/components/MemberPreview'
import type { BoardFinish } from '@/lib/board-finishes'
import { isCombinationType } from '@/lib/cabinets/compose'
import { HINGE_OPEN_3D_DEG } from '@/lib/cabinets/draw-3d'
import { hingeOffsetsFromTop } from '@/lib/cabinets/hardware'
import { joinedCabinets, type SpanDoor } from '@/lib/cabinets/joined'
import {
  createCaptureStore, DrawPlaceContext, SceneCaptureContext, useCaptureSolid, type SceneSolid,
} from '@/lib/cabinets/scene-solids'
import type { CabinetInstance } from '@/types'

type DoorProps = { door: SpanDoor; color: string }

/** Builds a cabinet's 3D pieces off screen and hands them over. `Door`: how a door over more than one cabinet is made. */
export function CabinetCapture({
  cabinet,
  cabinets,
  finishes,
  onSolids,
  Door = HingedSpanDoor,
}: {
  cabinet: CabinetInstance
  cabinets: CabinetInstance[]
  finishes: BoardFinish[]
  onSolids: (id: string, solids: SceneSolid[]) => void
  Door?: ComponentType<DoorProps>
}) {
  const [store] = useState(createCaptureStore)
  const solids = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot)
  useEffect(() => {
    onSolids(cabinet.id, solids)
  }, [cabinet.id, solids, onSolids])

  const group = isCombinationType(cabinet.typeId) ? joinedCabinets(cabinet, cabinets, finishes) : null
  return (
    <SceneCaptureContext.Provider value={store}>
      <div className="hidden" aria-hidden>
        {group ? (
          <>
            {group.members.map((member) => (
              <DrawPlaceContext.Provider key={member.key} value={{ x: member.at.x, y: member.at.y, localLeft: 0, localTop: 0 }}>
                <MemberPreview cabinet={member.cabinet} finishes={finishes} hideDoors={member.hideDoors} />
              </DrawPlaceContext.Provider>
            ))}
            {group.doors.map((door) => (
              <Door key={`${door.x}-${door.y}-${door.w}`} door={door} color={group.doorColor} />
            ))}
          </>
        ) : (
          <MemberPreview cabinet={cabinet} finishes={finishes} hideDoors={false} />
        )}
      </div>
    </SceneCaptureContext.Provider>
  )
}

/**
 * A door over the whole joined cabinet (wardrobe and top cabinet together): a real hinged door in
 * 3D, so a click opens it first, and only then the drawers behind it. The hinges are on the side
 * away from its handle.
 */
function HingedSpanDoor({ door, color }: DoorProps) {
  const { glass, hinge } = door
  useCaptureSolid({
    kind: 'door',
    hingeX: hinge === 'left' ? door.x : door.x + door.w,
    y: door.y,
    z: 0,
    width: door.w,
    height: door.h,
    thickness: 18,
    side: hinge,
    openDeg: HINGE_OPEN_3D_DEG,
    color,
    hingeFromTop: hingeOffsetsFromTop(door.h),
    pull: door.pull,
    ...(glass ? { mirror: { x: glass.x, y: glass.y, width: glass.width, height: glass.height } } : {}),
    ...(door.soft ? { soft: true } : {}),
  })
  return null
}
