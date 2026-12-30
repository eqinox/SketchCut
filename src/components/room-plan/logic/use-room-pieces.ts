import { useCallback, useEffect, useMemo } from 'react'
import { type Placed, piecesInside, seatPieces, sizeOfCabinet, withoutPieces } from '@/components/room-plan/logic/pieces'
import type { StudioState } from '@/components/room-plan/logic/use-studio-state'
import type { CabinetChange, RoomPlanProps } from '@/components/room-plan/props'
import { followsCabinets, isKickType } from '@/lib/cabinets/kick'
import { isWorktopType, parseWorktopParams } from '@/lib/cabinets/worktop'
import { pieceSpan, type RoomPlan } from '@/lib/room'
import { columnOf } from '@/lib/room-place'
import { formatMm } from '@/lib/utils'
import type { StandingCabinet } from '@/lib/worktops'

/** The cabinets where they stand, and how the project is told of a change. */
export function useRoomPieces({ room, cabinets, onChange, onResizeCabinet }: RoomPlanProps, { selected }: StudioState) {
  const byId = useMemo(() => new Map(cabinets.map((cabinet) => [cabinet.id, cabinet])), [cabinets])

  const placed = useMemo(
    () =>
      room.pieces.flatMap((piece): Placed[] => {
        const cabinet = byId.get(piece.cabinetId)
        const size = sizeOfCabinet(cabinet, cabinets)
        if (!cabinet || !size) return []
        const worktop = isWorktopType(cabinet.typeId)
        return [
          {
            piece,
            name: cabinet.name || 'Шкаф',
            ...pieceSpan(piece.turn, size.w, size.d),
            h: size.h,
            worktop,
            kick: isKickType(cabinet.typeId),
            ...(worktop ? { top: parseWorktopParams(cabinet.params) } : {}),
          },
        ]
      }),
    [room.pieces, byId, cabinets],
  )

  const standing = useMemo(
    () =>
      placed.map((row): StandingCabinet => {
        const cabinet = byId.get(row.piece.cabinetId)!
        const { id, x, y, lift, turn, cabinetId, on } = row.piece
        return { id, x, y, lift, turn, cabinetId, ...(on ? { on } : {}), w: row.w, d: row.d, h: row.h, typeId: cabinet.typeId, params: cabinet.params }
      }),
    [placed, byId],
  )

  // The pieces are kept inside the room, and go with their cabinets.
  useEffect(() => {
    const inside = piecesInside(room, byId, cabinets)
    const gone = new Set(room.pieces.filter((piece) => !inside.some((item) => item.id === piece.id)).map((piece) => piece.id))
    // A cabinet changed in its form: what stands on it goes up or down with it.
    const pieces = seatPieces(withoutPieces(inside, gone), (piece) => sizeOfCabinet(byId.get(piece.cabinetId), cabinets)!)
    const same =
      pieces.length === room.pieces.length &&
      pieces.every((piece, index) => {
        const was = room.pieces[index]
        return !!was && (['id', 'x', 'y', 'lift', 'turn'] as const).every((key) => was[key] === piece[key])
      })
    if (!same) onChange({ ...room, pieces })
  }, [byId, cabinets, room, onChange])

  const nameOfCabinet = useCallback((id: string) => `Ш${cabinets.findIndex((cabinet) => cabinet.id === id) + 1}`, [cabinets])

  /** What a cabinet can bump into: everything but the worktops, which move out of the way by themselves. */
  const solidOthers = (without?: string) => {
    const own = without ? columnOf(without, standing) : []
    return standing.filter((row) => !own.includes(row) && !followsCabinets(row.typeId))
  }

  /** The room itself changed: the cabinets are kept inside it. */
  const setRoom = (next: RoomPlan) => onChange({ ...next, pieces: piecesInside(next, byId, cabinets) })

  /** New params of these cabinets, and where the pieces stand after that, as one step. */
  const changeCabinets = (changes: CabinetChange[], pieces = room.pieces) => {
    const [first, ...more] = changes
    if (first) onResizeCabinet(first.cabinetId, first.params, pieces, more)
  }

  const selectedRow = (selected && placed.find((row) => row.piece.id === selected)) || null
  const selectedCabinet = (selectedRow && byId.get(selectedRow.piece.cabinetId)) || null
  const pickedStanding = selected ? standing.find((row) => row.id === selected) : undefined

  // From above a column is one cabinet: only its top one is drawn, under one name.
  const seenFromAbove = placed.flatMap((row): (Placed & { under?: string[] })[] => {
    if (row.worktop || row.kick || placed.some((other) => other.piece.on === row.piece.id)) return []
    const column = columnOf(row.piece.id, standing)
    if (column.length < 2) return [row]
    const widest = Math.max(...column.map((piece) => (piece.turn % 2 === 0 ? piece.w : piece.d)))
    return [{ ...row, name: `Колона ${formatMm(widest)}`, under: column.map((piece) => piece.id) }]
  })

  return { byId, placed, standing, seenFromAbove, nameOfCabinet, solidOthers, setRoom, changeCabinets, selectedRow, selectedCabinet, pickedStanding }
}
export type RoomPieces = ReturnType<typeof useRoomPieces>
