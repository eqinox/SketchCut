import type { ReactNode } from 'react'
import type { Placed, Turn } from '@/components/room-plan/logic/pieces'
import { type Box, INNER_X, INNER_Y, itemOnPlan, onPlan, openingRect, PAD_L, PAD_T } from '@/components/room-plan/logic/plan-geometry'
import { fitted, FONT, INK, PICKED_INK } from '@/components/room-plan/parts/ink'
import { parseWorktopParams } from '@/lib/cabinets/worktop'
import { itemSize, sinkBowl } from '@/lib/cabinets/worktop-items'
import { ROOM_WALL_MM, type RoomPlan } from '@/lib/room'
import { OPENING_NAME, openingColor, type RoomOpening, WALL_NAME } from '@/lib/room-openings'
import { formatMm } from '@/lib/utils'

/** The walls and the floor from above, with what is on the walls. */
export function RoomBaseMarks({ room, openings, selectedOpening, front }: { room: RoomPlan; openings: RoomOpening[]; selectedOpening?: string | null; front: { below: number; size: number } }) {
  return (
    <>
      <rect x={PAD_L} y={PAD_T} width={room.width + ROOM_WALL_MM * 2} height={room.depth + ROOM_WALL_MM * 2} fill={room.wallColor} stroke={INK} strokeWidth={2} />
      <rect x={INNER_X} y={INNER_Y} width={room.width} height={room.depth} fill={room.floorColor} stroke={INK} strokeWidth={2} />
      {openings.map((opening) => {
        const box = openingRect(room, opening)
        const on = opening.id === selectedOpening
        const label = OPENING_NAME[opening.kind]
        return (
          <g key={opening.id}>
            <title>{`${label}, ${WALL_NAME[opening.wall]}`}</title>
            <rect
              x={box.x}
              y={box.y}
              width={Math.max(box.w, 1)}
              height={Math.max(box.h, 1)}
              fill={openingColor(opening)}
              stroke={on ? PICKED_INK : INK}
              strokeWidth={on ? 8 : 3}
            />
            <OpeningLabel {...box} label={label} />
          </g>
        )
      })}
      <text x={INNER_X + room.width / 2} y={INNER_Y + room.depth + ROOM_WALL_MM + front.below} fill={INK} fontSize={front.size} textAnchor="middle">
        Отпред
      </text>
    </>
  )
}

/** The word sits on the opening. A tall narrow mark turns the word so it can be read. */
export function OpeningLabel({ x, y, w, h, label }: { x: number; y: number; w: number; h: number; label: string }) {
  const along = Math.max(w, h)
  const across = Math.min(w, h)
  if (along < 70) return null
  const size = Math.min(fitted(label, along - 16), Math.max(28, across * 0.7))
  const cx = x + w / 2
  const cy = y + h / 2
  return (
    <text
      pointerEvents="none"
      x={cx}
      y={cy}
      fill={INK}
      fontSize={size}
      fontWeight={600}
      textAnchor="middle"
      dominantBaseline="middle"
      transform={h > w ? `rotate(-90 ${cx} ${cy})` : undefined}
    >
      {label}
    </text>
  )
}

/** A worktop on the plan: only a dashed edge, so the cabinets under it stay in sight. */
export function WorktopMarks({ room, rows, selectedId }: { room: RoomPlan; rows: Placed[]; selectedId?: string | null }) {
  return rows
    .filter((row) => row.worktop)
    .map((row) => {
      const on = row.piece.id === selectedId
      const top = row.top ?? parseWorktopParams({})
      const mark = (key: string, spot: Box, round: number) => (
        <rect key={key} pointerEvents="none" {...onPlan(room, spot)} width={spot.w} height={spot.d} rx={round} fill="none" stroke={INK} strokeWidth={4} />
      )
      return [
        ...top.items.flatMap((item) => {
          const at = (part?: { x: number; z: number; w: number; d: number }) => itemOnPlan(row.piece, top.width, top.depth, item, part)
          const size = itemSize(item)
          const inner =
            item.kind === 'sink'
              ? [mark(`${item.id}-bowl`, at(sinkBowl(item)), 30)]
              : (item.burners === 4 ? [0.27, 0.73] : [0.5]).flatMap((x) =>
                  [0.35, 0.75].map((z) => mark(`${item.id}-${x}-${z}`, at({ x: size.w * x - 90, z: size.d * z - 90, w: 180, d: 180 }), 90)),
                )
          return [mark(item.id, at(), 10), ...inner]
        }),
        <rect
          key={row.piece.id}
          pointerEvents="none"
          {...onPlan(room, { ...row.piece, d: row.d })}
          width={row.w}
          height={row.d}
          fill="none"
          stroke={on ? PICKED_INK : INK}
          strokeWidth={on ? 10 : 5}
          strokeDasharray="36 20"
        />,
      ]
    })
}

/** The orange arrow at the doors' side of a cabinet. */
export function FrontMark({ turn, x, y, w, h }: { turn: Turn; x: number; y: number; w: number; h: number }) {
  const edge = [
    { x1: x, y1: y + h, x2: x + w, y2: y + h, nx: 0, ny: 1 },
    { x1: x, y1: y, x2: x, y2: y + h, nx: -1, ny: 0 },
    { x1: x, y1: y, x2: x + w, y2: y, nx: 0, ny: -1 },
    { x1: x + w, y1: y, x2: x + w, y2: y + h, nx: 1, ny: 0 },
  ][turn]!
  const len = Math.hypot(edge.x2 - edge.x1, edge.y2 - edge.y1)
  const midX = (edge.x1 + edge.x2) / 2
  const midY = (edge.y1 + edge.y2) / 2
  const reach = Math.min(240, Math.max(110, Math.min(w, h) * 0.45))
  const half = Math.min(len * 0.7, 380) / 2
  const px = -edge.ny
  const py = edge.nx
  const tipX = midX + edge.nx * reach
  const tipY = midY + edge.ny * reach
  const baseX = midX - edge.nx * reach * 0.2
  const baseY = midY - edge.ny * reach * 0.2
  return (
    <g aria-hidden pointerEvents="none">
      <line x1={edge.x1} y1={edge.y1} x2={edge.x2} y2={edge.y2} stroke={PICKED_INK} strokeWidth={Math.max(42, Math.min(w, h) * 0.1)} strokeLinecap="butt" />
      <polygon
        points={`${tipX},${tipY} ${baseX + px * half},${baseY + py * half} ${baseX - px * half},${baseY - py * half}`}
        fill={PICKED_INK}
      />
      {len > 560 && (
        <text
          x={midX + edge.nx * (reach + 90)}
          y={midY + edge.ny * (reach + 90)}
          fill={PICKED_INK}
          fontSize={84}
          fontWeight={700}
          textAnchor="middle"
          dominantBaseline="middle"
        >
          пред
        </text>
      )}
    </g>
  )
}

/** Sizes one after another on a line, with the marks between them. `at` gives the place of a mark on the drawing. */
export function DimRun({ line, start, stations, horizontal, at }: { line: number; start: number; stations: number[]; horizontal: boolean; at: (station: number) => number }) {
  if (stations.length < 2) return null
  const ends = [at(stations[0]!), at(stations[stations.length - 1]!)] as const
  const lineOf = (a: number, b: number, from: number, to: number) => (horizontal ? { x1: a, y1: from, x2: b, y2: to } : { x1: from, y1: a, x2: to, y2: b })
  return (
    <g fill={INK} stroke={INK} strokeWidth={1.6}>
      <line {...lineOf(ends[0], ends[1], line, line)} fill="none" />
      {stations.map((station, i) => {
        const prev = i > 0 ? stations[i - 1]! : null
        const label = prev != null ? formatMm(station - prev) : null
        const size = label && prev != null ? fitted(label, station - prev) : FONT
        const mid = prev != null ? at((prev + station) / 2) : 0
        return (
          <g key={station}>
            <line {...lineOf(at(station), at(station), start, line)} fill="none" />
            <line {...lineOf(at(station), at(station), line - 14, line + 14)} fill="none" />
            {label && (
              <text
                x={horizontal ? mid : line - 22}
                y={horizontal ? line - 22 : mid}
                fontSize={size}
                textAnchor={horizontal ? 'middle' : 'end'}
                dominantBaseline="middle"
                stroke="#ffffff"
                strokeWidth={Math.max(8, size * 0.28)}
                paintOrder="stroke"
              >
                {label}
              </text>
            )}
          </g>
        )
      })}
    </g>
  )
}

/** A word in the middle of a box, small enough to stay in it. */
export function BoxWords({ x, y, wide, children, ...rest }: { x: number; y: number; wide: number; children: string; dominantBaseline?: 'middle'; pointerEvents?: 'none'; fill?: string }): ReactNode {
  return (
    <text {...rest} x={x} y={y} fill={rest.fill ?? INK} fontSize={fitted(children, wide)} textAnchor="middle">
      {children}
    </text>
  )
}
