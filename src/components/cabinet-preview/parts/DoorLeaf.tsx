import { useFittings } from '@/components/cabinet-preview/contexts'
import { mirrorLeavesNoPull } from '@/lib/cabinets/door-hinges'
import { Board, BOX_FACES, HingedDoor, type DrawCam } from '@/lib/cabinets/draw-3d'
import { MIRROR_GLASS_COLOR, mirrorCoversDoor, mirrorGlass } from '@/lib/cabinets/mirror'

type Box = { x: number; y: number; w: number; h: number }

/** One door: shut as a board, or on its hinges when it is open or stands in the 3D picture. */
export function DoorLeaf({ id, box, z, side, inset, hinged, thickness, color, cam }: {
  /** Its key among the doors. */
  id: string
  box: Box
  z: number
  /** Where its hinges usually are. */
  side: 'left' | 'right'
  /** Between the sides of the cabinet. */
  inset: boolean
  hinged: boolean
  thickness: number
  color: string
  cam: DrawCam
}) {
  const { doorHinges, doorMirror } = useFittings()
  const { x, y, w, h } = box
  const glass = doorMirror && mirrorCoversDoor(doorMirror, id) ? mirrorGlass(w, h, doorMirror) : null
  if (hinged) {
    const hingeSide = doorHinges[id] ?? side
    return (
      <HingedDoor
        hingeX={hingeSide === 'left' ? x : x + w}
        y={y}
        z={z}
        width={w}
        height={h}
        thickness={thickness}
        side={hingeSide}
        color={color}
        cam={cam}
        inset={inset}
        pick={id}
        mirror={glass ? { x: glass.x, y: glass.y, width: glass.width, height: glass.height } : undefined}
        noPull={Boolean(glass && doorMirror && mirrorLeavesNoPull(doorMirror))}
      />
    )
  }
  return (
    <>
      <Board {...box} z={z} d={thickness} color={color} cam={cam} faces={BOX_FACES} opacity={0.92} pick={id} />
      {glass && <DoorGlass x={x + glass.x} y={y + glass.y} z={Math.max(0, z - 6)} glass={glass} cam={cam} />}
    </>
  )
}

/** The mirror on a shut door. */
export function DoorGlass({ x, y, z, glass, cam }: { x: number; y: number; z: number; glass: { width: number; height: number }; cam: DrawCam }) {
  return (
    <Board x={x} y={y} z={z} w={glass.width} h={glass.height} d={4} color={MIRROR_GLASS_COLOR} cam={cam} faces={{ front: true }} mirrorGlass />
  )
}
