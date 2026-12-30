import { usePicture } from '@/components/cabinet-preview/contexts'
import { depthSizeNumber, type Sheet } from '@/components/cabinet-preview/logic/sheet'
import { DimLine, DimText, WorldDim, type DrawCam } from '@/lib/cabinets/draw-3d'
import { formatMm } from '@/lib/utils'

type Point = { x: number; y: number }
type Place = [x: number, y: number, z: number]

/** One size: its number on the paper, and the same size with its line in the 3D picture. */
export function Size({ label, at, fontSize, rotate, run, off, of, from, to }: {
  /** Millimetres, or what is written instead of them. */
  label: number | string
  /** The middle of the number on the paper. */
  at: Point
  fontSize: number
  rotate?: number
  /** Length of its line: along it the number may slide. */
  run?: number
  /** How far under the middle of the number its line is. */
  off?: number
  /** The board whose own size it is. */
  of?: string
  /** The two ends in the 3D picture. */
  from: Place
  to: Place
}) {
  const text = typeof label === 'number' ? formatMm(label) : label
  return (
    <>
      <DimText x={at.x} y={at.y} label={text} fontSize={fontSize} rotate={rotate} run={run} off={off} />
      <WorldDim label={text} of={of} x0={from[0]} y0={from[1]} z0={from[2]} x1={to[0]} y1={to[1]} z1={to[2]} />
    </>
  )
}

/** A size that goes back into the cabinet: a line along the depth with the number over its middle. */
export function DepthSize({ cam, x, y, z, d, fontSize }: { cam: DrawCam; x: number; y: number; z: number; d: number; fontSize: number }) {
  const a = cam.proj(x, y, z)
  const b = cam.proj(x, y, z + d)
  const middle = depthSizeNumber(cam, { x, y, z, d }, fontSize)
  return (
    <>
      <DimLine x1={a.x} y1={a.y} x2={b.x} y2={b.y} />
      <DimText x={middle.x} y={middle.y} label={formatMm(d)} fontSize={fontSize} />
    </>
  )
}

/** The three outer sizes. The group drawing writes some of them itself. */
export function OuterNumbers({ sheet, coveredY, z = 0 }: {
  sheet: Sheet
  /** Height of the width's number when another cabinet stands on this one. */
  coveredY: number
  /** Where the width is measured. */
  z?: number
}) {
  const { outerHeight, outerWidth } = usePicture()
  const { W, H, D, topY, botY, font, heightX, depth, across } = sheet
  return (
    <>
      {outerHeight && <Size label={H} at={{ x: heightX, y: (topY + botY) / 2 }} fontSize={font} rotate={-90} from={[-36, topY, 0]} to={[-36, botY, 0]} />}
      <Size label={D} at={depth} fontSize={font} rotate={depth.rot} from={[W + 36, topY, 0]} to={[W + 36, topY, D]} />
      {outerWidth && <Size label={W} at={across(coveredY)} fontSize={font} from={[0, topY - 110, z]} to={[W, topY - 110, z]} />}
    </>
  )
}

/** The lines of the outer sizes. */
export function OuterLines({ sheet, coveredY }: { sheet: Sheet; coveredY: number }) {
  const { outerHeight, outerWidth } = usePicture()
  const { W, topY, botY, ox, font, heightX, depth, lean, coveredTop } = sheet
  // With a cabinet on top the width is under this one.
  const from = coveredTop ? ox : ox + lean.x
  const y = coveredTop ? coveredY : topY + lean.y - font * 0.2
  const x = heightX + font * 0.22
  return (
    <g>
      {outerHeight && <DimLine x1={x} y1={topY} x2={x} y2={botY} />}
      <DimLine x1={depth.x1} y1={depth.y1} x2={depth.x2} y2={depth.y2} />
      {outerWidth && <DimLine x1={from} y1={y} x2={from + W} y2={y} />}
    </g>
  )
}
