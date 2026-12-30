import type { HeightDim } from '@/components/cabinet-preview/logic/height-dims'
import type { insideDims, WidthRow } from '@/components/cabinet-preview/logic/inside-dims'
import { Size } from '@/components/cabinet-preview/parts/Size'
import { DimLine, DRAW_DIM, type DrawCam } from '@/lib/cabinets/draw-3d'

/** The sizes inside the cabinet, as `insideDims` has placed them. */
export function InsideDims({ cam, fontSize, heights, gaps, widths }: ReturnType<typeof insideDims>) {
  const bold = Math.max(5, Math.min(8, fontSize * 0.045))
  return (
    <>
      {heights.map((dim) => <HeightSize key={dim.id} dim={dim} tick={Math.max(12, fontSize * 0.22)} tickWidth={2} />)}
      {widths.map((row) => <WidthSizes key={row.key} row={row} cam={cam} tick={Math.max(14, fontSize * 0.18)} lineWidth={bold} />)}
      {gaps.map((dim) => <HeightSize key={dim.id} dim={dim} tick={Math.max(12, fontSize * 0.18)} tickWidth={bold} lineWidth={bold} />)}
    </>
  )
}

function HeightSize({ dim: { of, label, font, x, y0, y1, z, a, b }, tick, tickWidth, lineWidth }: {
  dim: HeightDim
  tick: number
  tickWidth: number
  lineWidth?: number
}) {
  return (
    <g stroke={DRAW_DIM} fill={DRAW_DIM}>
      {[a, b].map((end, index) => <line key={index} x1={end.x - tick} y1={end.y} x2={end.x + tick} y2={end.y} strokeWidth={tickWidth} />)}
      <DimLine x1={a.x} y1={a.y} x2={b.x} y2={b.y} strokeWidth={lineWidth} />
      <Size
        label={label}
        at={{ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }}
        fontSize={font}
        rotate={-90}
        run={Math.abs(b.y - a.y)}
        of={of}
        from={[x, y0, z]}
        to={[x, y1, z]}
      />
    </g>
  )
}

function WidthSizes({ row: { dims, footY }, cam, tick, lineWidth }: { row: WidthRow; cam: DrawCam; tick: number; lineWidth: number }) {
  return dims.map((dim, index) => {
    const { a, b, z, x0, x1 } = dim
    // From under the cabinet the thin lines go up to what is measured.
    const reach = footY != null && dim.yy > footY ? footY - dim.rise : footY
    const ends = [
      { at: a, foot: reach == null ? a : cam.proj(x0, reach, dim.za) },
      { at: b, foot: reach == null ? b : cam.proj(x1, reach, dim.zb) },
    ]
    return (
      <g key={index} stroke={DRAW_DIM} fill={DRAW_DIM}>
        {ends.map(({ at, foot }, end) => <line key={end} x1={at.x} y1={at.y} x2={foot.x} y2={foot.y} strokeWidth={lineWidth} />)}
        {ends.map(({ at }, end) => <line key={end} x1={at.x} y1={at.y - tick} x2={at.x} y2={at.y + tick} strokeWidth={lineWidth} />)}
        <DimLine x1={a.x} y1={a.y} x2={b.x} y2={b.y} strokeWidth={lineWidth} />
        <Size
          label={dim.offsetMm}
          at={{ x: dim.labelX, y: dim.labelY }}
          fontSize={dim.font}
          run={Math.abs(b.x - a.x)}
          off={a.y - dim.labelY}
          from={[x0, dim.y3, z]}
          to={[x1, dim.y3, z]}
        />
      </g>
    )
  })
}
