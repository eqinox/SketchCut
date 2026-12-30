import { isLaid, type Placed, sizeOfCabinet, stackSize, standingSize, withSeats } from '@/components/room-plan/logic/pieces'
import type { RoomBase } from '@/components/room-plan/logic/room-base'
import type { CabinetChange } from '@/components/room-plan/props'
import { cabinetOuterSize } from '@/lib/cabinets/compose'
import { type CabinetSizes, cabinetSizes, resizeCabinet } from '@/lib/cabinets/resize'
import { isWorktopType } from '@/lib/cabinets/worktop'
import { pieceSpan } from '@/lib/room'
import { columnBox, columnOf, placeResized, seatColumn, type Side, sideSize, stretchSide } from '@/lib/room-place'
import type { StandingCabinet } from '@/lib/worktops'

/** New sizes for a cabinet in the room: typed, or pulled by a side. */
export function resizeActions({ room, cabinets, byId, standing, solidOthers, changeCabinets, setNote }: RoomBase) {
  const sizesOf = (cabinetId: string) => {
    const cabinet = byId.get(cabinetId)
    const sizes = cabinet && cabinetSizes(cabinet.typeId, cabinet.params)
    return cabinet && sizes ? { cabinet, sizes } : null
  }

  /**
   * What a new size of one cabinet does to the others of its column: the width and the depth change
   * by as much, and the one above gives or takes the height, so the top stays where it was.
   */
  const columnMates = (row: Placed, to: Partial<CabinetSizes>): { changes: CabinetChange[] } | { error: string } => {
    const own = sizesOf(row.piece.cabinetId)
    const column = columnOf(row.piece.id, standing)
    const changes: CabinetChange[] = []
    if (!own || column.length < 2) return { changes }
    const by = (key: keyof CabinetSizes) => (to[key] == null ? 0 : to[key] - own.sizes[key])
    const at = column.findIndex((piece) => piece.id === row.piece.id)
    for (const [index, piece] of column.entries()) {
      const mate = sizesOf(piece.cabinetId)
      if (!mate || mate.cabinet.id === own.cabinet.id) continue
      const next: Partial<CabinetSizes> = {}
      if (by('w') !== 0) next.w = mate.sizes.w + by('w')
      if (by('d') !== 0) next.d = mate.sizes.d + by('d')
      if (by('h') !== 0 && index === at + 1) next.h = mate.sizes.h - by('h')
      if (Object.keys(next).length === 0) continue
      const result = resizeCabinet(mate.cabinet.typeId, mate.cabinet.params, next)
      if ('error' in result) return { error: `${index > at ? 'Горният' : 'Долният'} шкаф от колоната: ${result.error}` }
      changes.push({ cabinetId: mate.cabinet.id, params: result.params })
    }
    return { changes }
  }

  /** Width, height or depth typed for the selected cabinet, or `held`: where it stands after a pull on one side. */
  const resizeSelected = (row: Placed, to: Partial<CabinetSizes>, held?: { x: number; y: number; lift: number }) => {
    const cabinet = byId.get(row.piece.cabinetId)
    if (!cabinet) return
    const result = resizeCabinet(cabinet.typeId, cabinet.params, to)
    if ('error' in result) {
      setNote(result.error)
      return
    }
    const own = { cabinetId: cabinet.id, params: result.params }
    if (isWorktopType(cabinet.typeId)) {
      setNote('')
      changeCabinets([own])
      return
    }
    // The other cabinets of its column change with it.
    const mates = columnMates(row, to)
    if ('error' in mates) {
      setNote(mates.error)
      return
    }
    const changes = new Map([own, ...mates.changes].map((item) => [item.cabinetId, item.params]))
    const sizeOf = (piece: StandingCabinet) => {
      const params = changes.get(piece.cabinetId)
      return params ? standingSize(cabinetOuterSize(piece.typeId, params)) : sizeOfCabinet(byId.get(piece.cabinetId), cabinets)!
    }
    // The same cabinet can stand in more than one place: all of them change. A column is one box.
    const solid = solidOthers()
    let boxes = solid
      .map((piece) => columnOf(piece.id, solid))
      .filter((column, index) => column[0] === solid[index])
      .map((column) => ({ column, box: columnBox(column) }))
    for (const { column, box: old } of [...boxes]) {
      if (!column.some((piece) => changes.has(piece.cabinetId))) continue
      const now = boxes.find((item) => item.box.id === old.id)!.box
      const sizes = column.map(sizeOf)
      const size = stackSize(sizes)
      const pulled = held && column.some((piece) => piece.id === row.piece.id) ? held : undefined
      const lift = pulled ? now.lift + pulled.lift - row.piece.lift : Math.max(0, Math.min(now.lift, room.height - size.h))
      const spots = pulled
        ? new Map([[now.id, { x: now.x + pulled.x - row.piece.x, y: now.y + pulled.y - row.piece.y }]])
        : placeResized(room, { ...now, lift }, size, boxes.filter((item) => item.box.id !== now.id).map((item) => item.box))
      if (!spots) {
        setNote('Няма място за този размер: пречи стена или друг шкаф. Премести го и опитай пак.')
        return
      }
      boxes = boxes.map((item) => {
        const at = spots.get(item.box.id)
        if (!at) return item
        if (item.box.id !== now.id) return { ...item, box: { ...item.box, ...at } }
        return {
          column: item.column.map((piece, index) => ({ ...piece, ...pieceSpan(now.turn, sizes[index]!.w, sizes[index]!.d), h: sizes[index]!.h })),
          box: { ...now, ...at, ...pieceSpan(now.turn, size.w, size.d), h: size.h, lift },
        }
      })
    }
    setNote('')
    changeCabinets([own, ...mates.changes], withSeats(room.pieces, boxes.flatMap((item) => seatColumn(item.box, item.column))))
  }

  /** What pulling one side of this cabinet by `by` mm makes of it. */
  const stretched = (row: Placed, side: Side, by: number) => {
    const own = sizesOf(row.piece.cabinetId)
    const box = standing.find((item) => item.id === row.piece.id)
    if (!own || !box) return null
    const others = solidOthers(row.piece.id)
    const key = sideSize(side, row.piece.turn)
    let pulled = stretchSide(room, box, side, by, others)
    // A column is widened as a whole: it goes as far as each of its cabinets can.
    if (key !== 'h') {
      for (const mate of columnOf(row.piece.id, standing)) {
        const far = stretchSide(room, mate, side, by, others)
        if (by > 0 && far.by < pulled.by) pulled = stretchSide(room, box, side, far.by, others)
      }
    }
    const to = { [key]: Math.round(own.sizes[key] + pulled.by) }
    const bad = pulled.by !== 0 && ('error' in resizeCabinet(own.cabinet.typeId, own.cabinet.params, to) || 'error' in columnMates(row, to))
    return { by: pulled.by, box: pulled.box, to, bad, text: `${{ w: 'Ширина', h: 'Височина', d: 'Дълбочина' }[key]} ${to[key]}` }
  }
  const stretchDone = (row: Placed, side: Side, by: number) => {
    const next = stretched(row, side, by)
    if (next && next.by !== 0) resizeSelected(row, next.to, next.box)
  }

  /** The sides of the selected cabinet that can be pulled. */
  const stretchSides = (row: Placed): Side[] => {
    const cabinet = sizesOf(row.piece.cabinetId)?.cabinet
    if (!cabinet || isLaid(cabinet.typeId)) return []
    const { x, y, lift, turn } = row.piece
    const walls: [Side, number][] = [
      ['back', room.depth - y - row.d],
      ['right', room.width - x - row.w],
      ['front', y],
      ['left', x],
    ]
    // The back stands at its wall: there is nothing to pull there.
    const flat = walls.filter(([, gap], index) => index !== turn || gap > 10).map(([side]) => side)
    if (cabinet.typeId === 'bed') return flat
    // The bottle rack is made for one width: only the sides along the depth can be pulled.
    if (cabinet.params.bottlePullout === true) return [...flat.filter((side) => sideSize(side, turn) !== 'w'), 'top']
    // In a column the upper cabinet stands on the lower one: its bottom goes where that one's top is.
    return [...flat, 'top', ...(lift > 0 && !row.piece.on ? (['bottom'] as const) : [])]
  }

  return { resizeSelected, stretched, stretchDone, stretchSides }
}
