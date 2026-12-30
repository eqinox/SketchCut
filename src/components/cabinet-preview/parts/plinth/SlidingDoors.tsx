import { useFittings } from '@/components/cabinet-preview/contexts'
import { FRONT_FILL } from '@/components/cabinet-preview/logic/look'
import type { PlacedPlinthBox } from '@/components/cabinet-preview/logic/plinth-box'
import { SLIDING_PROFILE_OUT_MM, slidingLeafZ, trackSizes } from '@/components/cabinet-preview/logic/sliding-tracks'
import { DoorGlass } from '@/components/cabinet-preview/parts/DoorLeaf'
import { DepthSize } from '@/components/cabinet-preview/parts/Size'
import {
  SLIDING_BOTTOM_TRACK_MM, SLIDING_DOOR_BOTTOM_CLEAR_MM, SLIDING_LOWER_TRACK_DEPTH_MM, SLIDING_LOWER_TRACK_INSET_MM,
  SLIDING_UPPER_TRACK_DEPTH_MM, SLIDING_UPPER_TRACK_HEIGHT_MM, slidingProfileMm, type SlidingDoorLeaf,
} from '@/lib/cabinets'
import { BETWEEN_FACES, Board, BOX_FACES } from '@/lib/cabinets/draw-3d'
import { mirrorCoversDoor, mirrorGlass } from '@/lib/cabinets/mirror'

/** The sliding doors: the ones on the back track first. Open, they stand beside the cabinet. */
export function SlidingDoors({ box, open, color }: { box: PlacedPlinthBox; open: boolean; color?: string }) {
  const middleLast = [...box.leaves].sort((a, b) => Number(a.side === 'middle') - Number(b.side === 'middle'))
  return middleLast.map((leaf) => <SlidingLeaf key={leaf.index} box={box} leaf={leaf} open={open} color={color || FRONT_FILL} />)
}

function SlidingLeaf({ box, leaf, open, color }: { box: PlacedPlinthBox; leaf: SlidingDoorLeaf; open: boolean; color: string }) {
  const { doorMirror } = useFittings()
  const { T, W, cam, bottomY } = box
  const { gabaritW: w, gabaritH: h, side } = leaf
  const pick = `door-slide-${leaf.index}`
  const z = slidingLeafZ(box, leaf)
  const x = open && side === 'right' ? W + 36 : open && side === 'left' ? -w - 36 : T + leaf.x
  const foot = bottomY - SLIDING_DOOR_BOTTOM_CLEAR_MM
  const glass = doorMirror && mirrorCoversDoor(doorMirror, pick) ? mirrorGlass(leaf.cutW, leaf.cutH, doorMirror) : null
  const common = { y: foot - h, h, cam, faces: BOX_FACES }
  return (
    <g>
      <Board {...common} x={x} z={z} w={w} d={T} color={color} opacity={0.88} pick={pick} />
      {glass && <DoorGlass x={x + slidingProfileMm(leaf.edges.left) + glass.x} y={foot - leaf.cutH + glass.y} z={z - 6} glass={glass} cam={cam} />}
      {(['left', 'right'] as const).map((edge) => {
        const profile = slidingProfileMm(leaf.edges[edge])
        return profile > 0 && <Board key={edge} {...common} x={edge === 'left' ? x : x + w - profile} z={z - SLIDING_PROFILE_OUT_MM} w={profile} d={SLIDING_PROFILE_OUT_MM} color="#c5cad3" />
      })}
    </g>
  )
}

/** The upper track and the lower one with its two grooves. */
export function SlidingTracks({ box }: { box: PlacedPlinthBox }) {
  const { T, m, cam, zSide, innerTopY, bottomY } = box
  const track = { x: T, w: m.innerW, cam, faces: BETWEEN_FACES }
  const lower = { ...track, y: bottomY - SLIDING_BOTTOM_TRACK_MM }
  const zLower = zSide + SLIDING_LOWER_TRACK_INSET_MM
  return (
    <>
      <Board {...track} y={innerTopY} z={zSide} h={SLIDING_UPPER_TRACK_HEIGHT_MM} d={SLIDING_UPPER_TRACK_DEPTH_MM} color="#8a9199" />
      <Board {...lower} z={zLower} h={SLIDING_BOTTOM_TRACK_MM} d={SLIDING_LOWER_TRACK_DEPTH_MM} color="#6b7280" />
      {[10, 34].map((groove) => <Board key={groove} {...lower} z={zLower + groove} h={1} d={18} color="#374151" />)}
    </>
  )
}

export function TrackSizes({ box }: { box: PlacedPlinthBox }) {
  const { upper, lower, inset } = trackSizes(box)
  return [upper, lower, inset].map((size, index) => <DepthSize key={index} {...size} cam={box.cam} fontSize={box.small} />)
}
