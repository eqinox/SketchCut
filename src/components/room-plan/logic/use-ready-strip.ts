import { useMemo } from 'react'
import type { StripItem } from '@/components/CabinetStrip'
import type { KitchenColors } from '@/components/room-plan/logic/kitchen-colors'
import { isLaid, sizeOfCabinet, standingSize, stripSize } from '@/components/room-plan/logic/pieces'
import { inRoom, pointOnSvg } from '@/components/room-plan/logic/plan-geometry'
import type { RoomBase } from '@/components/room-plan/logic/room-base'
import { cabinetOuterSize, COMBINATION_TYPE, isCombinationType } from '@/lib/cabinets/compose'
import { isDishwasherType } from '@/lib/cabinets/dishwasher'
import { isFridgeType } from '@/lib/cabinets/fridge'
import { hoodDrop } from '@/lib/cabinets/kitchen-wall'
import { cabinetPresets } from '@/lib/cabinets/presets'
import { defaultLift, pieceSpan } from '@/lib/room'
import { dropBox, isFree, seatColumn, settleSpot } from '@/lib/room-place'
import { formatMm, generateId } from '@/lib/utils'
import type { CabinetInstance } from '@/types'

type Point = { x: number; y: number }

/** Everything of the kitchen that stands on the floor is one row, the tall ones too. */
const onKitchenFloor = ({ typeId, params }: { typeId: string; params: Record<string, unknown> }) =>
  typeId === 'kitchen-base' || isDishwasherType(typeId) || isFridgeType(typeId) || (typeId === 'box' && Number(params.bottomRaise) > 0)

/** The strip of cabinets to drag into the room: the ready ones and those of the project. */
export function useReadyStrip(
  {
    room, cabinets, solidOthers, kitchen, wallLift, wallTop, roomHoodDepth, light, stripOpen, planRef, svgRef, roomStudio,
    onChange, onCreateCabinet, setNote, pickPiece, setMoveOn, setPen, setDrawCabinet,
  }: RoomBase,
  { inKitchenColors }: KitchenColors,
) {
  /** The spot in the room under the finger, on the plan or in the 3D. */
  const roomPoint = (at: Point): Point | null => {
    const box = planRef.current?.getBoundingClientRect()
    if (box && at.x >= box.left && at.x <= box.right && at.y >= box.top && at.y <= box.bottom) {
      const { x, y } = inRoom(room, pointOnSvg(svgRef.current, { clientX: at.x, clientY: at.y }))
      const slack = 400
      if (x < -slack || y < -slack || x > room.width + slack || y > room.depth + slack) return null
      return { x: Math.max(0, Math.min(room.width, x)), y: Math.max(0, Math.min(room.depth, y)) }
    }
    return roomStudio?.floorUnder(at.x, at.y) ?? null
  }

  /** Where a cabinet from the strip goes: at the finger, or (tapped) beside the last one of its kind. */
  const spotFor = (item: StripItem, point: Point | null) => {
    const cabinet = item.column?.[0] ?? item.cabinet
    const size = stripSize(item, cabinets)
    if (!size || size.h > room.height) return null
    const lift = defaultLift(cabinet.typeId, size.h, room.height, wallLift + hoodDrop(cabinet.typeId, cabinet.params))
    const others = solidOthers()
    if (point) {
      const drop = dropBox(room, point, size, lift)
      const at = settleSpot(room, drop.at, drop.box, others, Infinity)
      return at && { ...at, turn: drop.turn, lift, w: drop.box.w, d: drop.box.d }
    }
    const last = [...others].reverse().find((row) => !row.on && (row.typeId === cabinet.typeId || (onKitchenFloor(cabinet) && onKitchenFloor(row))))
    const turn = last?.turn ?? 0
    const span = pieceSpan(turn, size.w, size.d)
    const start = !last
      ? { x: 0, y: room.depth - span.d }
      : turn % 2 === 0
        ? { x: last.x + last.w, y: turn === 0 ? last.y + last.d - span.d : last.y }
        : { x: turn === 1 ? last.x + last.w - span.w : last.x, y: last.y + last.d }
    const box = { ...span, lift, h: size.h }
    // Taken there: along the same wall, past what stands in the way. Full to its end: from its start.
    const along = turn % 2 === 0 ? 'x' : 'y'
    const alongWall = (from: number) => {
      const spot = { ...start, [along]: from }
      for (let step = 0; step <= others.length; step++) {
        const blocker = others.find((row) => !isFree(spot, box, [row]))
        if (!blocker) break
        spot[along] = blocker[along] + (along === 'x' ? blocker.w : blocker.d)
      }
      return spot.x + span.w <= room.width && spot.y + span.d <= room.depth ? spot : null
    }
    const beside = alongWall(start[along]) ?? alongWall(0)
    // The row is full: the nearest free place in the room, never past the wall.
    const inside = { x: Math.max(0, Math.min(start.x, room.width - span.w)), y: Math.max(0, Math.min(start.y, room.depth - span.d)) }
    const at = settleSpot(room, beside ?? inside, box, others, Infinity)
    return at && { ...at, turn, lift, w: span.w, d: span.d }
  }

  const putFromStrip = (item: StripItem, point: Point | null) => {
    const spot = spotFor(item, point)
    if (!spot) {
      setNote('Няма място за този шкаф в стаята.')
      return
    }
    const id = generateId()
    const piece = { id, x: Math.round(spot.x), y: Math.round(spot.y), lift: spot.lift, turn: spot.turn }
    if (item.column) {
      const parts = item.column.map((cabinet, index) => {
        const size = standingSize(cabinetOuterSize(cabinet.typeId, cabinet.params))
        return { id: index === 0 ? id : generateId(), ...spot, ...pieceSpan(spot.turn, size.w, size.d), h: size.h }
      })
      const [first, ...more] = seatColumn({ ...spot, x: piece.x, y: piece.y, id, h: 0 }, parts).map((seat, index) => {
        const { typeId, params } = item.column![index]!
        return {
          input: { typeId, params: inKitchenColors(typeId, params, index === 0 ? 'lower' : 'upper') },
          piece: index === 0 ? seat : { ...seat, on: parts[index - 1]!.id },
        }
      })
      onCreateCabinet(first!.input, first!.piece, more)
    } else if (item.waiting) onChange({ ...room, pieces: [...room.pieces, { ...piece, cabinetId: item.cabinet.id }] })
    else onCreateCabinet({ typeId: item.cabinet.typeId, params: inKitchenColors(item.cabinet.typeId, item.cabinet.params) }, piece)
    setNote('')
    pickPiece(id)
    // It can be moved right away.
    setMoveOn(true)
    setPen(null)
    setDrawCabinet(false)
  }

  const { kitchenBaseHeightMm: baseHeight, kitchenBaseDepthMm: baseDepth, kitchenWallHeightMm: wallHeight, kitchenWallDepthMm: wallDepth } = kitchen
  const lightTone = light.tone ?? undefined
  const stripItems = useMemo((): StripItem[] => {
    if (!stripOpen) return []
    const sizeText = (item: Pick<StripItem, 'cabinet' | 'column'>) => {
      const size = stripSize(item, cabinets)
      return size ? `${formatMm(size.w)}×${formatMm(size.h)}×${formatMm(size.d)}` : ''
    }
    const own: StripItem[] = []
    const seen = new Set<string>()
    const rows = cabinets
      .map((cabinet, index) => ({ cabinet, index, waiting: room.pieces.filter((piece) => piece.cabinetId === cabinet.id).length < cabinet.quantity }))
      .filter(({ cabinet, waiting }) => !isLaid(cabinet.typeId) && sizeOfCabinet(cabinet, cabinets) && (waiting || !isCombinationType(cabinet.typeId)))
    // Those not in the room yet come first; the same cabinet twice is one picture.
    for (const { cabinet, index, waiting } of [...rows.filter((row) => row.waiting), ...rows.filter((row) => !row.waiting)]) {
      const like = JSON.stringify([cabinet.typeId, cabinet.params])
      if (!waiting && seen.has(like)) continue
      seen.add(like)
      own.push({ key: cabinet.id, name: `Ш${index + 1} · ${cabinet.name || 'Шкаф'}`, size: sizeText({ cabinet }), group: 'От проекта', cabinet, waiting })
    }
    const ready = cabinetPresets({ base: baseHeight, baseDepth, wallTop, wallHeight, wallDepth, hoodDepth: roomHoodDepth, led: lightTone }).map((preset): StripItem => {
      const lower: CabinetInstance = { id: `ready-${preset.id}`, typeId: preset.typeId, name: preset.name, quantity: 1, params: preset.params, partIds: [] }
      const show = (item: Pick<StripItem, 'cabinet' | 'column'>): StripItem => ({ key: lower.id, name: preset.name, size: sizeText(item), group: preset.group, ...item })
      if (!preset.above) return show({ cabinet: lower })
      const upper: CabinetInstance = { ...lower, ...preset.above, id: `${lower.id}-above` }
      const members = [{ cabinetId: lower.id, place: 'host' }, { cabinetId: upper.id, place: 'above' }]
      return show({ cabinet: { ...lower, id: `${lower.id}-joined`, typeId: COMBINATION_TYPE, params: { hostId: lower.id, members } }, column: [lower, upper] })
    })
    return [...ready, ...own]
  }, [stripOpen, cabinets, room.pieces, baseHeight, baseDepth, wallTop, wallHeight, wallDepth, roomHoodDepth, lightTone])

  return { roomPoint, spotFor, putFromStrip, stripItems }
}
