import { useSolidPacks } from '@/lib/view3d/solid-packs'
import { CabinetCapture } from '@/components/CabinetCapture'
import type { SpanDoor } from '@/lib/cabinets/joined'
import { useContext, useEffect, useMemo, useRef, useState } from 'react'
import { Board, DecorSheetContext, createDrawCam } from '@/lib/cabinets/draw-3d'
import { groupOuterSize } from '@/lib/cabinets/compose'
import { MIRROR_GLASS_COLOR } from '@/lib/cabinets/mirror'
import { type SceneSolid } from '@/lib/cabinets/scene-solids'
import type { ProjectRoom } from '@/lib/project-room'
import { defaultLift, pieceSpan, type RoomPiece } from '@/lib/room'
import { mountRoomStudio, type RoomPlacement, type RoomStudio } from '@/lib/view3d/room-photo'
import { Loading3D, Refreshing3D } from '@/components/Loading3D'
import { DecorReadyContext } from '@/lib/cabinets/decor-ready'
import { useDecorPictures, useDecorSheets, useFirstLoad, useSteady } from '@/lib/view3d/steady'
import { useTexturesLoading } from '@/lib/view3d/loading'

/** A closed door over more than one cabinet: a board, with its mirror in front. */
function ClosedSpanDoor({ door, color }: { door: SpanDoor; color: string }) {
  const { glass } = door
  const cam = createDrawCam({ ox: 0, oy: 0 })
  return (
    <>
      <Board
        x={door.x}
        y={door.y}
        z={0}
        w={door.w}
        h={door.h}
        d={18}
        color={color}
        cam={cam}
        faces={{ front: true, top: true, right: true }}
        pull={door.pull && { ...door.pull, at: door.at }}
      />
      {glass && (
        <Board
          x={door.x + glass.x}
          y={door.y + glass.y}
          z={-4}
          w={glass.width}
          h={glass.height}
          d={4}
          color={MIRROR_GLASS_COLOR}
          cam={cam}
          faces={{ front: true }}
          mirrorGlass
        />
      )}
    </>
  )
}

function solidFoot(solids: SceneSolid[]): { w: number; d: number; h: number } {
  let minX = Infinity
  let minY = Infinity
  let minZ = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  let maxZ = -Infinity
  const grow = (x: number, y: number, z: number, w: number, h: number, d: number) => {
    minX = Math.min(minX, x)
    maxX = Math.max(maxX, x + w)
    minY = Math.min(minY, y)
    maxY = Math.max(maxY, y + h)
    minZ = Math.min(minZ, z)
    maxZ = Math.max(maxZ, z + d)
  }
  for (const solid of solids) {
    if (solid.kind === 'box') grow(solid.x, solid.y, solid.z, solid.w, solid.h, solid.d)
    else if (solid.kind === 'rail') grow(solid.x, solid.y, Math.min(solid.z0, solid.z1), solid.w, solid.h, Math.abs(solid.z1 - solid.z0))
    else if (solid.kind === 'door') {
      const x = solid.side === 'left' ? solid.hingeX : solid.hingeX - solid.width
      grow(x, solid.y, solid.z, solid.width, solid.height, solid.thickness)
    }
  }
  if (!Number.isFinite(minX)) return { w: 600, d: 560, h: 720 }
  return { w: Math.max(1, maxX - minX), d: Math.max(1, maxZ - minZ), h: Math.max(1, maxY - minY) }
}

function overlaps(
  a: { x: number; y: number; w: number; d: number },
  b: { x: number; y: number; w: number; d: number },
) {
  return a.x < b.x + b.w - 1 && a.x + a.w > b.x + 1 && a.y < b.y + b.d - 1 && a.y + a.d > b.y + 1
}

function freeSeat(
  room: ProjectRoom['room'],
  taken: { x: number; y: number; w: number; d: number }[],
  foot: { w: number; d: number; h: number },
  typeId: string,
): Pick<RoomPiece, 'x' | 'y' | 'lift' | 'turn'> {
  const lift = defaultLift(typeId, foot.h, room.height)
  const againstBack = {
    x: Math.max(0, Math.round((room.width - foot.w) / 2)),
    y: Math.max(0, room.depth - foot.d),
    w: foot.w,
    d: foot.d,
  }
  if (
    againstBack.x + foot.w <= room.width + 1 &&
    againstBack.y + foot.d <= room.depth + 1 &&
    !taken.some((row) => overlaps(againstBack, row))
  ) {
    return { x: againstBack.x, y: againstBack.y, lift, turn: 0 }
  }
  const step = 100
  const limitX = Math.max(0, room.width - foot.w)
  const limitY = Math.max(0, room.depth - foot.d)
  for (let y = 0; y <= limitY; y += step) {
    for (let x = 0; x <= limitX; x += step) {
      const box = { x, y, w: foot.w, d: foot.d }
      if (!taken.some((row) => overlaps(box, row))) return { x, y, lift, turn: 0 }
    }
  }
  return { x: 0, y: 0, lift, turn: 0 }
}

export function CabinetRoom({ scene, solids }: { scene: ProjectRoom; solids: SceneSolid[] }) {
  const liveSheets = useContext(DecorSheetContext)
  const hostRef = useRef<HTMLDivElement>(null)
  const studioRef = useRef<RoomStudio | null>(null)
  const [failed, setFailed] = useState(false)
  const { packs, onSolids } = useSolidPacks()

  const texturesLoading = useTexturesLoading()
  const packList = useMemo(() => [solids, ...packs.values()], [solids, packs])
  const { sheets: finishSheets, ready: sheetsReady } = useDecorSheets(scene.finishes, packList)
  const liveReady = useContext(DecorReadyContext)

  const sheets = useMemo(() => {
    const merged = new Map(finishSheets)
    for (const [color, sheet] of liveSheets) merged.set(color, sheet)
    return merged
  }, [finishSheets, liveSheets])
  const pictures = useDecorPictures(sheets)

  const neighbors = useMemo(
    () =>
      scene.room.pieces.flatMap((piece) => {
        if (scene.replaceIds.includes(piece.cabinetId)) return []
        const cabinet = scene.cabinets.find((item) => item.id === piece.cabinetId)
        if (!cabinet || !groupOuterSize(cabinet, scene.cabinets)) return []
        return [{ piece, cabinet }]
      }),
    [scene.room.pieces, scene.replaceIds, scene.cabinets],
  )

  const placed = useMemo(() => {
    const taken = neighbors.flatMap(({ piece, cabinet }) => {
      const outer = groupOuterSize(cabinet, scene.cabinets)
      if (!outer) return []
      const box = pieceSpan(piece.turn, outer.w, outer.d)
      return [{ x: piece.x, y: piece.y, w: box.w, d: box.d }]
    })
    const foot = solidFoot(solids)
    const saved = scene.anchorIds.flatMap((id) => scene.room.pieces.filter((piece) => piece.cabinetId === id))
    const spots: RoomPiece[] = scene.group
      ? saved.slice(0, 1)
      : saved
    const here: RoomPiece[] =
      spots.length > 0
        ? spots
        : solids.length === 0
          ? []
          : [{ id: 'here', cabinetId: 'here', ...freeSeat(scene.room, taken, foot, scene.typeId) }]
    const own: RoomPlacement[] = here.map((piece) => {
      const box = pieceSpan(piece.turn, foot.w, foot.d)
      return {
        id: piece.id,
        x: piece.x,
        y: piece.y,
        lift: piece.lift,
        turn: piece.turn,
        w: box.w,
        d: box.d,
        solids,
        dims: 'detail' as const,
      }
    })
    const rest: RoomPlacement[] = neighbors.flatMap(({ piece, cabinet }) => {
      const outer = groupOuterSize(cabinet, scene.cabinets)
      if (!outer) return []
      const box = pieceSpan(piece.turn, outer.w, outer.d)
      return [{
        id: piece.id,
        x: piece.x,
        y: piece.y,
        lift: piece.lift,
        turn: piece.turn,
        w: box.w,
        d: box.d,
        solids: (packs.get(piece.cabinetId) ?? []).filter((solid) => solid.kind !== 'dim'),
        dims: 'none' as const,
      }]
    })
    return { own, rest, anchored: spots.length > 0 }
  }, [neighbors, scene, solids, packs])
  // The picture on screen stays until all of the next one is there.
  const ready = solids.length > 0 && sheetsReady && liveReady && pictures && neighbors.every(({ cabinet }) => packs.has(cabinet.id))
  const next = useMemo(
    () => ({ room: scene.room, placements: [...placed.rest, ...placed.own], sheets, focus: placed.own[0]?.id }),
    [scene.room, placed, sheets],
  )
  const shown = useSteady(next, ready)
  const first = useFirstLoad(!!shown && ready, texturesLoading)

  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    let studio: RoomStudio
    try {
      studio = mountRoomStudio(host)
    } catch {
      setFailed(true)
      return
    }
    studioRef.current = studio
    return () => {
      studio.dispose()
      studioRef.current = null
    }
  }, [])

  useEffect(() => {
    studioRef.current?.setComing(ready ? null : next.placements)
  }, [ready, next])

  useEffect(() => {
    if (shown) studioRef.current?.setRoom(shown.room, shown.placements, shown.sheets, shown.focus)
  }, [shown])

  if (failed) {
    return <p className="py-8 text-center text-sm text-neutral-600">Браузърът не пуска 3D картината.</p>
  }

  const neighborCabinets = useMemo(() => {
    const seen = new Set<string>()
    return neighbors.flatMap(({ cabinet }) => {
      if (seen.has(cabinet.id)) return []
      seen.add(cabinet.id)
      return [cabinet]
    })
  }, [neighbors])

  return (
    <div>
      {neighborCabinets.map((cabinet) => (
        <CabinetCapture
          key={cabinet.id}
          Door={ClosedSpanDoor}
          cabinet={cabinet}
          cabinets={scene.cabinets}
          finishes={scene.finishes}
          onSolids={onSolids}
        />
      ))}
      <div className="relative h-[560px] w-full">
        <div ref={hostRef} className="h-full w-full" />
        <Loading3D show={first} />
        <Refreshing3D show={!first && !ready} />
      </div>
      <p className="mt-1 text-center text-[11px] text-neutral-500">
        {placed.anchored
          ? 'Размерите се четат и докато въртиш. Клик отваря врата или чекмедже. Колелцето приближава.'
          : 'Размерите се четат и докато въртиш. Този шкаф още не е в плана и стои на свободно място.'}
      </p>
    </div>
  )
}
