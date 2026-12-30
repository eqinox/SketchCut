import { type Box, INNER_X, INNER_Y, onPlan } from '@/components/room-plan/logic/plan-geometry'
import type { RoomModel } from '@/components/room-plan/logic/use-room-plan'
import { fitted, INK, PICKED_INK } from '@/components/room-plan/parts/ink'
import { FrontMark, RoomBaseMarks, WorktopMarks } from '@/components/room-plan/parts/marks'
import { followsCabinets } from '@/lib/cabinets/kick'
import { seamsOf } from '@/lib/room-place'
import { formatMm } from '@/lib/utils'

/** Words over the drawing, with a white edge so they are read on anything. */
const LOUD = { stroke: '#ffffff', strokeWidth: 24, paintOrder: 'stroke', fontSize: 90, fontWeight: 700, textAnchor: 'middle' } as const

/** The room seen from above, to work on: cabinets are picked, moved, drawn and pulled here. `fill`: as big as its place. */
export function LivePlan({ plan, fill }: { plan: RoomModel; fill: boolean }) {
  const {
    room, frame, openings, selectedOpening, placed, standing, seenFromAbove, solidOthers, selected, selectedRow, ghost, ghostText, sketch, drawCabinet,
    planGrips, planRef, svgRef, onPlanPointerDown,
  } = plan
  const picked = standing.find((row) => row.id === selected && !followsCabinets(row.typeId))
  // While a side is pulled the joints are those of the new size.
  const seams = picked ? seamsOf(ghost && ghostText ? { ...picked, ...ghost } : picked, solidOthers(picked.id)) : []
  const boxAt = (box: Box) => ({ ...onPlan(room, box), width: box.w, height: box.d })
  const sizeOf = (box: { w: number; d: number }) => `${formatMm(box.w)} × ${formatMm(box.d)}`
  return (
    <div
      ref={planRef}
      className={`overflow-hidden rounded-md border border-neutral-300 bg-white ${fill ? 'h-full min-h-0' : ''} ${
        drawCabinet ? 'cursor-crosshair [&_g]:!cursor-crosshair' : ''
      }`}
      style={{ touchAction: 'none' }}
      onPointerDown={onPlanPointerDown}
    >
      <svg
        ref={svgRef}
        viewBox={frame.planView}
        className={`${fill ? 'h-full' : 'h-auto'} w-full select-none`}
        role="img"
        aria-label="Нареждане в стаята, изглед отгоре"
        style={{ touchAction: 'none', WebkitUserSelect: 'none', WebkitTouchCallout: 'none' }}
      >
        <RoomBaseMarks room={room} openings={openings} selectedOpening={selectedOpening} front={{ below: 70, size: 64 }} />
        {seenFromAbove.map((row) => {
          const { x, y } = onPlan(room, { ...row.piece, d: row.d })
          const on = row.piece.id === selected || (selected != null && row.under?.includes(selected))
          const words = { pointerEvents: 'none', x: x + row.w / 2, fill: INK, textAnchor: 'middle' } as const
          return (
            <g key={row.piece.id} style={{ cursor: 'grab' }}>
              <rect x={x} y={y} width={row.w} height={row.d} fill={on ? '#fff7ed' : '#ffffff'} fillOpacity={0.92} stroke={on ? PICKED_INK : INK} strokeWidth={on ? 8 : 3} />
              <text {...words} y={y + row.d / 2 - 16} fontSize={fitted(row.name, row.w - 20)}>
                {row.name}
              </text>
              <text {...words} y={y + row.d / 2 + 56} fontSize={fitted(sizeOf(row), row.w - 20)}>
                {sizeOf(row)}
              </text>
              <FrontMark turn={row.piece.turn} x={x} y={y} w={row.w} h={row.d} />
            </g>
          )
        })}
        <WorktopMarks room={room} rows={placed} selectedId={selected} />
        {ghost && <rect pointerEvents="none" {...boxAt(ghost)} fill="#fb923c" fillOpacity={0.35} stroke="#ea580c" strokeWidth={8} />}
        {ghost && ghostText && (
          <text pointerEvents="none" x={INNER_X + ghost.x + ghost.w / 2} y={INNER_Y + room.depth - ghost.y - ghost.d / 2 + 30} fill="#1d4ed8" {...LOUD}>
            {ghostText}
          </text>
        )}
        {fill && !ghost && selectedRow &&
          planGrips(selectedRow).map((grip) => (
            <circle
              key={grip.side}
              cx={grip.x}
              cy={grip.y}
              r={frame.width / 75}
              fill="#2563eb"
              stroke="#ffffff"
              strokeWidth={frame.width / 300}
              style={{ cursor: grip.side === 'left' || grip.side === 'right' ? 'ew-resize' : 'ns-resize' }}
            />
          ))}
        {seams.map((seam) => (
          <g key={seam.id} pointerEvents="none">
            <rect
              x={INNER_X + seam.x - (seam.axis === 'x' ? 12 : 0)}
              y={INNER_Y + room.depth - seam.y - seam.d - (seam.axis === 'y' ? 12 : 0)}
              width={seam.axis === 'x' ? 24 : seam.w}
              height={seam.axis === 'y' ? 24 : seam.d}
              fill="#16a34a"
              fillOpacity={seam.axis === 'z' ? 0.3 : 1}
            />
            <text x={INNER_X + seam.x + seam.w / 2} y={INNER_Y + room.depth - seam.y - seam.d * 0.2} fill="#15803d" {...LOUD}>
              ✓ Слепени
            </text>
          </g>
        ))}
        {sketch && (
          <g pointerEvents="none">
            <rect
              {...boxAt(sketch)}
              width={Math.max(sketch.w, 1)}
              height={Math.max(sketch.d, 1)}
              fill="#fb923c"
              fillOpacity={0.25}
              stroke="#ea580c"
              strokeWidth={8}
              strokeDasharray="40 24"
            />
            {sketch.w >= 100 && sketch.d >= 100 && (
              <text
                x={INNER_X + sketch.x + sketch.w / 2}
                y={INNER_Y + room.depth - sketch.y - sketch.d / 2}
                fill="#9a3412"
                fontSize={fitted(sizeOf(sketch), sketch.w - 20)}
                textAnchor="middle"
                dominantBaseline="middle"
              >
                {sizeOf(sketch)}
              </text>
            )}
          </g>
        )}
      </svg>
    </div>
  )
}
