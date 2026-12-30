import { withSpots } from '@/components/room-plan/logic/pieces'
import type { RoomBase } from '@/components/room-plan/logic/room-base'
import type { CabinetChange } from '@/components/room-plan/props'
import { cabinetOuterSize } from '@/lib/cabinets/compose'
import { hoodDrop, KITCHEN_WALL_TYPE_ID, type KitchenWallParams, parseKitchenWallParams } from '@/lib/cabinets/kitchen-wall'
import type { MirrorHalo } from '@/lib/cabinets/mirror'
import { cabinetSizes, resizeCabinet } from '@/lib/cabinets/resize'
import { frontDoorOverhang } from '@/lib/cabinets/types'
import type { EvenResult, EvenRow } from '@/lib/even-doors'
import { planHoodDepth } from '@/lib/hood-seat'
import type { RoomPiece } from '@/lib/room'
import { ductHood, firstPipe, layDuct, pipeFromLeft, pipeStart, wallPipe } from '@/lib/room-duct'
import { planLed } from '@/lib/room-led'
import { clampOpening, FIXTURE_SIZE, openingsIn, type RoomOpening, type RoomWall } from '@/lib/room-openings'
import { columnOf } from '@/lib/room-place'
import type { KitchenSizes } from '@/lib/settings'
import { generateId } from '@/lib/utils'
import type { CabinetInstance } from '@/types'

/** Where the pipe goes: `left` from the left end of its wall as one looks at it, `up` from the floor. */
export type PipeSpot = { wall?: RoomWall; left?: number; up?: number }

const depthOf = (cabinet: CabinetInstance) => cabinetSizes(cabinet.typeId, cabinet.params)?.d

/** The wall cabinets: the hood and its pipe, how deep they are, the same doors, the light under them. */
export function hoodActions({
  room, byId, placed, standing, kitchen, roomHood, nameOfCabinet, changeCabinets, onChange, onKitchenSizes,
  setNote, dropPick, setMoveOn, setMenu, makeWay, setPanel,
}: RoomBase) {
  /** New sizes for some cabinets. Null: one of them cannot be made so, and why is said. */
  const resizeAll = (list: { cabinet: CabinetInstance; to: { w?: number; d?: number } }[]): CabinetChange[] | null => {
    const changes: CabinetChange[] = []
    for (const { cabinet, to } of list) {
      const result = resizeCabinet(cabinet.typeId, cabinet.params, to)
      if ('error' in result) {
        setNote(`${cabinet.name || 'Шкаф'}: ${result.error}`)
        return null
      }
      changes.push({ cabinetId: cabinet.id, params: result.params })
    }
    return changes
  }

  // ── The hood and the depth of the wall cabinets ──
  /** One wall cabinet changed, and all of them made for a hood this deep, as one step. */
  const layDepths = (own: CabinetChange, pieces: RoomPiece[], deep: number | null) => {
    const plan = deep == null ? null : planHoodDepth(standing.map((row) => (row.cabinetId === own.cabinetId ? { ...row, params: own.params } : row)), deep)
    const changes = new Map([own, ...(plan?.changes ?? [])].map((item) => [item.cabinetId, item.params]))
    setNote('')
    changeCabinets([...changes].map(([cabinetId, params]) => ({ cabinetId, params })), withSpots(pieces, plan?.spots))
  }
  /**
   * Another hood, or none. The cabinet's top stays where it is and its bottom goes up by as much as the
   * hood comes down, so the lowest back edge stays on the splashback.
   */
  const setHood = (cabinet: CabinetInstance, patch: Partial<KitchenWallParams>) => {
    const params = { ...cabinet.params, ...patch }
    const was = hoodDrop(cabinet.typeId, cabinet.params)
    const drop = hoodDrop(cabinet.typeId, params)
    const now = cabinetSizes(cabinet.typeId, cabinet.params)
    if (!now) return
    const by = drop - was
    const result = by === 0 ? { params } : resizeCabinet(cabinet.typeId, params, { h: now.h - by })
    if ('error' in result) {
      setNote(result.error)
      return
    }
    // A new hood takes the depth the cabinets already have. Without one they go back to the usual depth.
    const other = standing.some((row) => row.cabinetId !== cabinet.id && hoodDrop(row.typeId, row.params) > 0)
    const lastGone = was > 0 && drop <= 0 && !other
    layDepths(
      { cabinetId: cabinet.id, params: result.params },
      room.pieces.map((piece) => (piece.cabinetId === cabinet.id ? { ...piece, lift: Math.max(0, piece.lift + by) } : piece)),
      lastGone ? kitchen.kitchenWallDepthMm + frontDoorOverhang(parseKitchenWallParams(params).thickness) : null,
    )
  }
  const setHoodDepth = (cabinet: CabinetInstance, mm: number) => layDepths({ cabinetId: cabinet.id, params: cabinet.params }, room.pieces, mm)
  /** The size new cabinets are made with. With a hood in the room the wall cabinets there get their depth at once. */
  const setKitchenSize = (key: keyof KitchenSizes, mm: number) => {
    onKitchenSizes({ [key]: mm })
    const leader = roomHood && byId.get(roomHood.cabinetId)
    if (key === 'kitchenWallDepthMm' && leader) setHoodDepth(leader, mm + frontDoorOverhang(18))
  }
  /** The other wall cabinets that are not as deep as this one: the hood decides how deep they all are. */
  const otherDepths = (cabinet: CabinetInstance) => {
    const others = standing.filter((row) => row.typeId === KITCHEN_WALL_TYPE_ID && row.cabinetId !== cabinet.id && columnOf(row.id, standing).length === 1)
    return [...new Set(others.map((row) => row.cabinetId))].map((id) => byId.get(id)!).filter((other) => depthOf(other) !== depthOf(cabinet))
  }
  const evenDepths = (cabinet: CabinetInstance) => {
    const changes = resizeAll(otherDepths(cabinet).map((other) => ({ cabinet: other, to: { d: depthOf(cabinet) } })))
    if (!changes) return
    // The back stays at the wall: the front comes out or goes in.
    const pieces = room.pieces.map((piece) => {
      const params = changes.find((item) => item.cabinetId === piece.cabinetId)?.params
      const was = placed.find((row) => row.piece.id === piece.id)
      if (!params || !was) return piece
      const by = cabinetOuterSize(KITCHEN_WALL_TYPE_ID, params).d - (piece.turn % 2 === 0 ? was.d : was.w)
      return piece.turn === 0 ? { ...piece, y: piece.y - by } : piece.turn === 1 ? { ...piece, x: piece.x - by } : piece
    })
    setNote('')
    changeCabinets(changes, pieces)
  }

  // ── The hood's pipe in the wall ──
  const vent = wallPipe(room)
  /** Puts the pipe's middle here, or takes it away. */
  const setPipe = (to: PipeSpot | null) => {
    const rest = openingsIn(room).filter((opening) => opening.kind !== 'vent')
    if (!to) {
      onChange({ ...room, openings: rest })
      return
    }
    const size = FIXTURE_SIZE.vent
    const first = vent ? null : firstPipe(standing)
    const old: RoomOpening | null =
      vent ?? (first && { id: generateId(), kind: 'vent', wall: first.wall, along: first.along - size.span / 2, sill: first.up - size.height / 2, ...size, depth: 0 })
    if (!old) return
    const wall = to.wall ?? old.wall
    // On a side wall the pipe starts level with the middle of the hood.
    const hood = wall === old.wall ? null : ductHood(standing)
    let along = hood ? pipeStart(hood, wall) - size.span / 2 : old.along
    if (to.left != null) along = pipeFromLeft(room, { ...old, wall }, to.left) - size.span / 2
    const next = clampOpening(room, { ...old, wall, along, ...(to.up != null ? { sill: to.up - size.height / 2 } : {}) })
    onChange({ ...room, openings: [...rest, next] })
  }

  // ── The same doors, and the light ──
  const openKitchen = (what: 'even' | 'led') => {
    dropPick()
    setMoveOn(false)
    setMenu(null)
    makeWay()
    setNote('')
    setPanel(what)
  }
  /** The light under all the wall cabinets, as one step. */
  const layLed = (tone: MirrorHalo | null) => changeCabinets(planLed(standing, tone))
  const layRow = (row: EvenRow, laid: EvenResult) => {
    // The same cabinet in two places is changed once.
    const widths = new Map<CabinetInstance, number>()
    for (const { cabinetId, width } of laid.parts) {
      const cabinet = byId.get(cabinetId)
      if (cabinet && !widths.has(cabinet) && cabinetSizes(cabinet.typeId, cabinet.params)?.w !== width) widths.set(cabinet, width)
    }
    const changes = resizeAll([...widths].map(([cabinet, w]) => ({ cabinet, to: { w } })))
    if (!changes) return
    const pieces = withSpots(room.pieces, new Map(laid.parts.map((part) => [part.pieceId, { [row.axis]: part.at }])))
    setNote('')
    if (changes.length > 0) changeCabinets(changes, pieces)
    else onChange({ ...room, pieces })
  }

  return {
    duct: layDuct(room, standing, nameOfCabinet),
    vent,
    ownDuct: (cabinet: CabinetInstance) => ductHood(standing)?.cabinetId === cabinet.id,
    setHood, setHoodDepth, setKitchenSize, otherDepths, evenDepths, setPipe, openKitchen, layLed, layRow,
  }
}
