import { useFittings, usePicture } from '@/components/cabinet-preview/contexts'
import { scaledDimFont, SLIDE_STROKE_COLOR } from '@/components/cabinet-preview/logic/look'
import { drawerBoxFor, openingsOf, type CabinetFrame, type Opening } from '@/components/cabinet-preview/logic/openings'
import { SLIDE_FRONT_INSET, SLIDE_PROFILE_H, SLIDE_STROKE, slideCabinetParts } from '@/components/cabinet-preview/logic/slides'
import { CaptureOnly } from '@/components/cabinet-preview/parts/capture'
import { DRAWER_FILLER_FRONT_SETBACK_MM } from '@/lib/cabinets/door-hinges'
import { Board, DimText } from '@/lib/cabinets/draw-3d'
import { formatMm } from '@/lib/utils'

/** The runners on the sides of one opening, and the fillers they stand on beside a door hinge. */
export function DrawerSlidesOnCabinet({ frame, backZ, zoneId }: {
  frame: CabinetFrame
  /** Inside face of the back. The runner stops here and does not come out past the hardboard. */
  backZ: number
  /** The opening; `full` is the stack over the whole cabinet. */
  zoneId: string
}) {
  const opening = openingsOf(frame, useFittings()).find((one) => one.id === zoneId)
  if (!opening) return null
  return (
    <>
      <Fillers frame={frame} opening={opening} backZ={backZ} />
      {opening.fronts.map((front) =>
        front.kind === 'drawer' ? (
          <SlidePair key={front.index} frame={frame} opening={opening} front={front} backZ={backZ} written={front.index === 0} />
        ) : null,
      )}
    </>
  )
}

function Fillers({ frame, opening, backZ }: { frame: CabinetFrame; opening: Opening; backZ: number }) {
  const { fillerColor } = useFittings()
  const { left, right } = opening.fillers
  const z = frame.pageZ + frame.drawers.setback + DRAWER_FILLER_FRONT_SETBACK_MM
  const boards = [
    { side: 'left', x: opening.x - left, w: left },
    { side: 'right', x: opening.x + opening.w, w: right },
  ]
  return (
    <>
      {boards.map(({ side, x, w }) =>
        w > 0 ? (
          <Board
            key={side}
            x={x}
            y={opening.clear.y}
            z={z}
            w={w}
            h={opening.clear.h}
            d={Math.max(100, backZ - z)}
            color={fillerColor}
            cam={frame.cam}
            pick={`filler-${opening.id}-${side}`}
          />
        ) : null,
      )}
    </>
  )
}

/** The two runners of one drawer. */
function SlidePair({ frame, opening, front, backZ, written }: {
  frame: CabinetFrame
  opening: Opening
  front: { y: number; height: number }
  backZ: number
  /** With its length on it. */
  written: boolean
}) {
  const { marks } = usePicture()
  const { cam, T, pageZ, drawers } = frame
  const box = drawerBoxFor(frame, { y: front.y, h: front.height }, opening.w)
  if (!box) return null
  // Behind an inner front they begin where the front ends.
  const z = Math.max(pageZ + SLIDE_FRONT_INSET, frame.innerDrawerFronts ? pageZ + drawers.setback + T : 0)
  const length = Math.min(drawers.slideLength, Math.max(1, backZ - z))
  const yBot = box.bottom
  const side = { soft: drawers.soft, yBot, z, length }
  const lines = [yBot - SLIDE_PROFILE_H, yBot].map((y) => ({ a: cam.proj(opening.x, y, z), b: cam.proj(opening.x, y, z + length) }))
  const { a, b } = lines[1]!
  const middle = cam.proj(opening.x, yBot, z + length / 2)
  // The runner's slope on the drawing, so its length is written along it.
  const slant = Math.atan2(b.y - a.y, b.x - a.x)
  const font = scaledDimFont(Math.max(32, Math.min(drawers.slideLength * 0.1, 56)), frame.fontScale)
  return (
    <g>
      {length > 1 &&
        [
          ...slideCabinetParts({ ...side, sideX: opening.x, inward: 1 }),
          ...slideCabinetParts({ ...side, sideX: opening.x + opening.w, inward: -1 }),
        ].map((part, index) => <CaptureOnly key={index} solid={part} />)}
      <g stroke={SLIDE_STROKE_COLOR} fill="none" strokeWidth={SLIDE_STROKE}>
        {lines.map((line, index) => (
          <line key={index} x1={line.a.x} y1={line.a.y} x2={line.b.x} y2={line.b.y} />
        ))}
      </g>
      {marks && written && (
        // Along the runner itself, slanted as it goes back, a little under it so the top
        // board does not cover it.
        <DimText
          x={middle.x - Math.sin(slant) * font * 0.75}
          y={middle.y + Math.cos(slant) * font * 0.75}
          label={formatMm(drawers.slideLength)}
          fontSize={font}
          rotate={(slant * 180) / Math.PI}
          fill={SLIDE_STROKE_COLOR}
        />
      )}
    </g>
  )
}
