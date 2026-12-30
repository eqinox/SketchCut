import type { ReactNode } from 'react'
import { INNER_X, INNER_Y, onPlan, PAD_L, PAD_T } from '@/components/room-plan/logic/plan-geometry'
import type { RoomModel } from '@/components/room-plan/logic/use-room-plan'
import { fitted, INK } from '@/components/room-plan/parts/ink'
import { DimRun, FrontMark, OpeningLabel, RoomBaseMarks, WorktopMarks } from '@/components/room-plan/parts/marks'
import { chainStations, ROOM_WALL_MM } from '@/lib/room'
import { OPENING_NAME, openingColor } from '@/lib/room-openings'
import { formatMm } from '@/lib/utils'

function Drawing({ title, view, children }: { title: string; view: string; children: ReactNode }) {
  return (
    <figure className="rounded-md border border-neutral-300 bg-white p-2">
      <figcaption className="mb-1 text-sm font-medium text-neutral-800">{title}</figcaption>
      <svg viewBox={view} className="h-auto w-full bg-white">
        {children}
      </svg>
    </figure>
  )
}

/** The room as a drawing with its sizes: from above and from the front. */
export function RoomDrawings({ plan }: { plan: RoomModel }) {
  const { room, frame } = plan
  const onFloor = plan.placed.filter((row) => !row.worktop && !row.kick)
  const stations = {
    x: chainStations(onFloor.map((row) => ({ a: row.piece.x, b: row.piece.x + row.w })), room.width),
    y: chainStations(onFloor.map((row) => ({ a: row.piece.y, b: row.piece.y + row.d })), room.depth),
  }
  return (
    <div className="mt-3 grid gap-4 xl:grid-cols-2">
      <Drawing title="Изглед отгоре" view={frame.planView}>
        <FromAbove plan={plan} stations={stations} />
      </Drawing>
      <Drawing title="Изглед отпред" view={frame.frontView}>
        <FromFront plan={plan} stations={stations.x} />
      </Drawing>
    </div>
  )
}

function FromAbove({ plan, stations }: { plan: RoomModel; stations: { x: number[]; y: number[] } }) {
  const { room, openings, placed, seenFromAbove } = plan
  const front = INNER_Y + room.depth
  const across = { horizontal: true, start: front, at: (station: number) => INNER_X + station }
  const deep = { horizontal: false, start: INNER_X, at: (station: number) => front - station }
  return (
    <>
      <RoomBaseMarks room={room} openings={openings} front={{ below: 64, size: 56 }} />
      {seenFromAbove.map((row) => {
        const { x, y } = onPlan(room, { ...row.piece, d: row.d })
        return (
          <g key={row.piece.id}>
            <rect x={x} y={y} width={row.w} height={row.d} fill="#ffffff" fillOpacity={0.88} stroke={INK} strokeWidth={3} />
            <text x={x + row.w / 2} y={y + row.d / 2} fill={INK} fontSize={fitted(row.name, row.w - 16)} textAnchor="middle" dominantBaseline="middle">
              {row.name}
            </text>
            <FrontMark turn={row.piece.turn} x={x} y={y} w={row.w} h={row.d} />
          </g>
        )
      })}
      <WorktopMarks room={room} rows={placed} />
      <DimRun {...across} line={front + ROOM_WALL_MM + 150} stations={stations.x} />
      <DimRun {...across} line={front + ROOM_WALL_MM + 280} stations={[0, room.width]} />
      <DimRun {...deep} line={PAD_L - 160} stations={stations.y} />
      <DimRun {...deep} line={PAD_L - 340} stations={[0, room.depth]} />
    </>
  )
}

function FromFront({ plan, stations }: { plan: RoomModel; stations: number[] }) {
  const { room, madeOpenings, placed } = plan
  const floor = PAD_T + room.height
  const wall = { y: PAD_T, height: room.height, stroke: INK, strokeWidth: 2 }
  const across = { horizontal: true, start: floor, at: (station: number) => INNER_X + station }
  return (
    <>
      <rect {...wall} x={PAD_L} width={ROOM_WALL_MM} fill={room.wallColor} />
      <rect {...wall} x={INNER_X + room.width} width={ROOM_WALL_MM} fill={room.wallColor} />
      <rect {...wall} x={INNER_X} width={room.width} fill="#f8fafc" />
      <rect x={INNER_X} y={floor - 28} width={room.width} height={28} fill={room.floorColor} stroke="none" />
      {madeOpenings
        .filter((opening) => opening.wall === 'front')
        .map((opening) => {
          const x = INNER_X + opening.along
          const y = floor - opening.sill - opening.height
          return (
            <g key={opening.id}>
              <rect x={x} y={y} width={opening.span} height={opening.height} fill={openingColor(opening)} stroke={INK} strokeWidth={2} />
              <OpeningLabel x={x} y={y} w={opening.span} h={opening.height} label={OPENING_NAME[opening.kind]} />
            </g>
          )
        })}
      {[...placed]
        .sort((a, b) => b.piece.y - a.piece.y)
        .map((row) => {
          const x = INNER_X + row.piece.x
          const y = floor - row.piece.lift - row.h
          const size = `${formatMm(row.w)} × ${formatMm(row.h)}`
          const words = { x: x + row.w / 2, fill: INK, textAnchor: 'middle' } as const
          return (
            <g key={row.piece.id}>
              <rect x={x} y={y} width={row.w} height={row.h} fill="#ffffff" stroke={INK} strokeWidth={3} />
              <text {...words} y={y + row.h / 2 - 10} fontSize={fitted(row.name, row.w - 16)}>
                {row.name}
              </text>
              <text {...words} y={y + row.h / 2 + 58} fontSize={fitted(size, row.w - 16)}>
                {size}
              </text>
              {row.piece.lift > 0 && (
                <text {...words} y={y + row.h + 52} fontSize={48}>
                  от пода {formatMm(row.piece.lift)}
                </text>
              )}
            </g>
          )
        })}
      <DimRun {...across} line={floor + 120} stations={stations} />
      <DimRun {...across} line={floor + 260} stations={[0, room.width]} />
      <DimRun horizontal={false} start={INNER_X} line={PAD_L - 180} stations={[0, room.height]} at={(station) => floor - station} />
    </>
  )
}
