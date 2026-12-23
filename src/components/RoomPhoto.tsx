import { createPortal } from 'react-dom'
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { CabinetPreview } from '@/components/CabinetPreview'
import { HINGE_OPEN_3D_DEG } from '@/lib/cabinets/draw-3d'
import { softHinges } from '@/lib/cabinets/soft-hinges'
import { loadSettings } from '@/lib/settings'
import { DOOR_SIDE_GAP_EACH } from '@/lib/cabinets/materials'
import { hingeOffsetsFromTop } from '@/lib/cabinets/hardware'
import {
  DrawPlaceContext,
  SceneCaptureContext,
  createCaptureStore,
  useCaptureSolid,
  type CaptureStore,
  type SceneSolid,
} from '@/lib/cabinets/scene-solids'
import {
  arrangeMany,
  attachmentTouchesHost,
  cabinetOuterSize,
  groupOuterSize,
  isCombinationType,
  parseCombination,
  paramsWithSpanHinges,
  spanDoorCountOf,
  spanDoorKey,
  spanFrontBox,
} from '@/lib/cabinets/compose'
import { mirrorCoversDoor, mirrorGlass, parseMirrorSpec, type MirrorGlass } from '@/lib/cabinets/mirror'
import { mirrorLeavesNoPull, parseDoorHinges, usualHingeSide } from '@/lib/cabinets/door-hinges'
import { decorSheetFor, type DecorSheet } from '@/lib/finish-photo'
import { finishById, type BoardFinish } from '@/lib/board-finishes'
import { mountRoomStudio, type FloorRect, type RoomLighting, type RoomStudio } from '@/lib/view3d/room-photo'
import { pieceSpan, type RoomPlan } from '@/lib/room'
import {
  OPENING_NAME,
  WALL_NAME,
  clampOpening,
  isFixture,
  placeAt,
  placedByClick,
  RADIATOR_SECTION,
  openingColor,
  openingTop,
  openingsIn,
  swatchesFor,
  fixtureInsert,
  sashCount,
  windowFrame,
  alongForFar,
  limitEndLabel,
  limitStartLabel,
  openingFar,
  wallAlongLabel,
  wallFarLabel,
  wallLimits,
  type RoomOpening,
  type RoomOpeningKind,
  type RoomWall,
} from '@/lib/room-openings'
import { pullChoiceFrom, type PullSku } from '@/lib/cabinets/pulls'
import { generateId } from '@/lib/utils'
import { DraftNumber } from '@/components/DraftNumber'
import { RoomSwatchPicker, WindowFramePicker } from '@/components/RoomSwatchPicker'
import { Button } from '@/components/ui/button'
import { PhotoShotButton } from '@/components/PhotoShot'
import { Loading3D } from '@/components/Loading3D'
import { RoomNotices } from '@/components/RoomNotices'
import { BED_MATTRESS_ABOVE_SIDES_MM, parseBedParams } from '@/lib/cabinets/bed'
import { getCabinetType } from '@/lib/cabinets'
import { isWorktopType } from '@/lib/cabinets/worktop'
import { useTexturesLoading } from '@/lib/view3d/loading'
import type { CabinetInstance } from '@/types'

function finishOf(finishes: BoardFinish[], id: unknown): BoardFinish | undefined {
  // Also boards that are only in the Kronospan catalogue, not in this device's saved list.
  return typeof id === 'string' ? finishById(finishes, id) : undefined
}

function MemberPreview({
  cabinet,
  finishes,
  hideDoors,
}: {
  cabinet: CabinetInstance
  finishes: BoardFinish[]
  hideDoors: boolean
}) {
  const carcass = finishOf(finishes, cabinet.params.carcassFinishId)
  const front = finishOf(finishes, cabinet.params.frontFinishId) ?? carcass
  const back = finishOf(finishes, cabinet.params.backFinishId)
  return (
    <CabinetPreview
      typeId={cabinet.typeId}
      params={cabinet.params}
      part="main"
      captureSolids
      showFronts
      hideDoors={hideDoors}
      doorView="closed"
      carcassColor={carcass?.color}
      carcassImage={carcass?.image}
      frontColor={front?.color}
      frontImage={front?.image}
      backColor={back?.color}
      backImage={back?.image}
      finishes={finishes}
    />
  )
}

/** Builds a cabinet's 3D pieces off screen and hands them over. */
export function CabinetCapture({
  cabinet,
  cabinets,
  finishes,
  onSolids,
}: {
  cabinet: CabinetInstance
  cabinets: CabinetInstance[]
  finishes: BoardFinish[]
  onSolids: (id: string, solids: SceneSolid[]) => void
}) {
  const storeRef = useRef<CaptureStore | null>(null)
  if (!storeRef.current) storeRef.current = createCaptureStore()
  const store = storeRef.current
  const solids = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot)
  useEffect(() => {
    onSolids(cabinet.id, solids)
  }, [cabinet.id, solids, onSolids])

  const group = isCombinationType(cabinet.typeId) ? combinationCapture(cabinet, cabinets, finishes) : null
  return (
    <SceneCaptureContext.Provider value={store}>
      <div className="hidden" aria-hidden>
        {group ? (
          <>
            {group.guests.map((guest) => (
              <DrawPlaceContext.Provider key={guest.key} value={{ x: guest.at.x, y: guest.at.y, localLeft: 0, localTop: 0 }}>
                <MemberPreview cabinet={guest.cabinet} finishes={finishes} hideDoors={guest.hideDoors} />
              </DrawPlaceContext.Provider>
            ))}
            <DrawPlaceContext.Provider value={{ x: group.host.at.x, y: group.host.at.y, localLeft: 0, localTop: 0 }}>
              <MemberPreview cabinet={group.host.cabinet} finishes={finishes} hideDoors={group.host.hideDoors} />
            </DrawPlaceContext.Provider>
            {group.doors.map((door) => (
              <SpanDoor key={`${door.x}-${door.y}-${door.w}`} door={door} color={group.doorColor} />
            ))}
          </>
        ) : (
          <MemberPreview cabinet={cabinet} finishes={finishes} hideDoors={false} />
        )}
      </div>
    </SceneCaptureContext.Provider>
  )
}

/**
 * A door over the whole joined cabinet (wardrobe and top cabinet together): a real hinged door in
 * 3D, so a click opens it first, and only then the drawers behind it. The hinges are on the side
 * away from its handle.
 */
function SpanDoor({
  door,
  color,
}: {
  door: { x: number; y: number; w: number; h: number; hinge: 'left' | 'right'; sku: PullSku; glass: MirrorGlass | null; noPull: boolean; soft: boolean; pullX: number }
  color: string
}) {
  const glass = door.glass
  const sku = glass && door.noPull ? 'none' : door.sku
  const side = door.hinge
  useCaptureSolid({
    kind: 'door',
    hingeX: side === 'left' ? door.x : door.x + door.w,
    y: door.y,
    z: 0,
    width: door.w,
    height: door.h,
    thickness: 18,
    side,
    openDeg: HINGE_OPEN_3D_DEG,
    color,
    hingeFromTop: hingeOffsetsFromTop(door.h),
    pull: sku === 'none' ? undefined : { key: `span:${Math.round(door.pullX)}:${Math.round(door.y)}`, sku },
    ...(glass ? { mirror: { x: glass.x, y: glass.y, width: glass.width, height: glass.height } } : {}),
    ...(door.soft ? { soft: true } : {}),
  })
  return null
}

function combinationCapture(cabinet: CabinetInstance, cabinets: CabinetInstance[], finishes: BoardFinish[]) {
  const parsed = parseCombination(cabinet.params)
  if (!parsed) return null
  const found = cabinets.find((item) => item.id === parsed.hostId)
  if (!found || isCombinationType(found.typeId)) return null
  // The doors over both boxes: the inner drawers behind them step back so the handle misses them.
  const host = { ...found, params: paramsWithSpanHinges(found, cabinets) }
  const guests = parsed.members.flatMap((member, index) => {
    if (member.place === 'host') return []
    const item = cabinets.find((row) => row.id === member.cabinetId)
    if (!item || isCombinationType(item.typeId)) return []
    return [{ key: `${member.cabinetId}-${index}`, place: member.place, spanDoorCount: member.spanDoorCount, spanDoor: member.spanDoor, cabinet: item }]
  })
  const hostSize = cabinetOuterSize(host.typeId, host.params)
  const guestSizes = guests.map((guest) => cabinetOuterSize(guest.cabinet.typeId, guest.cabinet.params))
  const laid = arrangeMany(
    hostSize,
    guests.map((guest, index) => ({ size: guestSizes[index]!, place: guest.place })),
  )
  const rows = guests.map((guest) => ({ place: guest.place }))
  const handles = pullChoiceFrom(host.params)
  const mirror = parseMirrorSpec(host.params.doorMirror)
  const hinges = parseDoorHinges(host.params.doorHinges)
  const doors: { x: number; y: number; w: number; h: number; hinge: 'left' | 'right'; sku: PullSku; glass: MirrorGlass | null; noPull: boolean; soft: boolean; pullX: number }[] = []
  const soft = softHinges(host.params, loadSettings().useNormalHinge)
  guests.forEach((guest, index) => {
    const leaves = spanDoorCountOf(guest)
    if (leaves < 1 || !attachmentTouchesHost(rows, index)) return
    const box = spanFrontBox(hostSize, guestSizes[index]!, guest.place, laid.host, laid.guests[index]!)
    const leafW = box.w / leaves
    for (let leaf = 0; leaf < leaves; leaf++) {
      const key = spanDoorKey(index, leaf)
      const hinge = hinges[key] ?? usualHingeSide(leaf, leaves, true)
      // Each leaf is cut 3 mm narrower than its share: 1.5 mm of fuga on each side, so two leaves
      // (and the mirrors on them) stand 3 mm apart.
      const x = box.x + leaf * leafW
      const w = leafW - 2 * DOOR_SIDE_GAP_EACH
      const glass = mirrorCoversDoor(mirror, key) ? mirrorGlass(w, box.h, mirror) : null
      doors.push({ x: x + DOOR_SIDE_GAP_EACH, y: box.y, w, h: box.h, hinge, sku: handles.skuFor(`span:${Math.round(x)}:${Math.round(box.y)}`), glass, noPull: mirrorLeavesNoPull(mirror), soft, pullX: x })
    }
  })
  const front = finishOf(finishes, host.params.frontFinishId) ?? finishOf(finishes, host.params.carcassFinishId)
  return {
    host: { cabinet: host, at: laid.host, hideDoors: doors.length > 0 },
    guests: guests.map((guest, index) => ({
      key: guest.key,
      cabinet: guest.cabinet,
      at: laid.guests[index]!,
      hideDoors: spanDoorCountOf(guest) > 0 && attachmentTouchesHost(rows, index),
    })),
    doors,
    doorColor: front?.color || '#c4a06a',
  }
}

type WallTool = 'look' | RoomOpeningKind

export function RoomPhoto({
  room,
  cabinets,
  finishes,
  tall = false,
  onChange,
  pickedId = null,
  onPick,
  heightClass,
  bare = false,
  drawing = false,
  sketch = null,
  onSketch,
  onMovePiece,
  lighting,
  walk = false,
  onStudio,
  sizes = true,
  keyFly = false,
  moveOn = true,
  openingTool,
  selectedOpeningId,
  onSelectOpening,
  editOpenings = false,
  photoButton = true,
  tags,
  noticeSlot,
}: {
  /** A note over each cabinet, by cabinet id (the client's link: its price). */
  tags?: Readonly<Record<string, string>>
  /** Where the page puts the warnings about knocking doors and drawers. Missing: the picture's top left corner. */
  noticeSlot?: HTMLElement | null
  /** The „Снимка“ button over the picture. Off where the page has its own. */
  photoButton?: boolean
  room: RoomPlan
  cabinets: CabinetInstance[]
  finishes: BoardFinish[]
  /** Taller picture for the shared link. */
  tall?: boolean
  /** When set, windows, doors and niches can be drawn on the walls. */
  onChange?: (room: RoomPlan) => void
  /** The room piece that is selected, outlined in orange. */
  pickedId?: string | null
  /** A click on a cabinet gives its piece id; a click on empty room gives null. */
  onPick?: (id: string | null) => void
  /** Tailwind height of the picture, to match a plan beside it. */
  heightClass?: string
  /** Only the picture: no caption, wall tools, door buttons or hint. The design mode has its own menu. */
  bare?: boolean
  /** The left button draws a cabinet rectangle on the floor. */
  drawing?: boolean
  /** A drawn rectangle waiting for its cabinet, shown on the floor. */
  sketch?: FloorRect | null
  onSketch?: (rect: FloorRect) => void
  /** When set, the picked cabinet can be dragged over the floor; the drop lands here. */
  onMovePiece?: (id: string, x: number, y: number) => void
  /** Ceiling lamp on or off, day or night outside. Missing: lamp on, day. */
  lighting?: RoomLighting
  /** Walk round the room as in a game (W A S D and the mouse, a thumb stick on a phone). 'free': the walls do not stop it. */
  walk?: boolean | 'free'
  /** Gets the 3D picture once it is up (and null when it goes), for buttons laid over it. */
  onStudio?: (studio: RoomStudio | null) => void
  /** Write each cabinet's width, height and depth on the picture. Off for the client's link. */
  sizes?: boolean
  /** W A S D move the camera where it looks, while the mouse turns round the room as usual. */
  keyFly?: boolean
  /**
   * With `onMovePiece`: a plain drag moves the picked cabinet. Off: only Shift + drag moves one
   * (any cabinet), a plain drag turns the view.
   */
  moveOn?: boolean
  /** Design view: the tool from its menu. A window, door or niche is dragged along a wall; a socket or switch is put with a click. */
  openingTool?: RoomOpeningKind | null
  /** The picked window, door, niche, socket or switch, when the page keeps it (the design view). */
  selectedOpeningId?: string | null
  onSelectOpening?: (id: string | null) => void
  /**
   * Design view: Shift + drag moves a window, door, socket or switch, and a box over the picture
   * shows how far the picked one is from the walls, the floor and the ceiling, to type in.
   */
  editOpenings?: boolean
}) {
  const onStudioRef = useRef(onStudio)
  useEffect(() => {
    onStudioRef.current = onStudio
  }, [onStudio])
  const onSketchRef = useRef(onSketch)
  const onMoveRef = useRef(onMovePiece)
  useEffect(() => {
    onSketchRef.current = onSketch
    onMoveRef.current = onMovePiece
  }, [onSketch, onMovePiece])
  const onPickRef = useRef(onPick)
  useEffect(() => {
    onPickRef.current = onPick
  }, [onPick])
  const hostRef = useRef<HTMLDivElement>(null)
  const studioRef = useRef<RoomStudio | null>(null)
  const roomRef = useRef(room)
  const toolRef = useRef<WallTool>('look')
  const onChangeRef = useRef(onChange)
  roomRef.current = room
  onChangeRef.current = onChange
  const [failed, setFailed] = useState(false)
  const [ready, setReady] = useState(false)
  const [liveStudio, setLiveStudio] = useState<RoomStudio | null>(null)
  const [ownTool, setTool] = useState<WallTool>('look')
  // In the design view the tool comes from its menu.
  const tool: WallTool = bare && openingTool !== undefined ? (openingTool ?? 'look') : ownTool
  const [ownSelectedId, setOwnSelectedId] = useState<string | null>(null)
  const selectedId = onSelectOpening ? (selectedOpeningId ?? null) : ownSelectedId
  const setSelectedId = (id: string | null) => {
    if (onSelectOpening) onSelectOpening(id)
    else setOwnSelectedId(id)
  }
  const selectRef = useRef(setSelectedId)
  const editRef = useRef(editOpenings)
  const onSelectRef = useRef(onSelectOpening)
  useEffect(() => {
    selectRef.current = setSelectedId
    editRef.current = editOpenings
    onSelectRef.current = onSelectOpening
  })
  toolRef.current = tool
  const [packs, setPacks] = useState<ReadonlyMap<string, SceneSolid[]>>(new Map())
  const [sheets, setSheets] = useState<ReadonlyMap<string, DecorSheet>>(new Map())

  const byId = useMemo(() => new Map(cabinets.map((cabinet) => [cabinet.id, cabinet])), [cabinets])
  const placed = useMemo(
    () =>
      room.pieces.flatMap((piece) => {
        const cabinet = byId.get(piece.cabinetId)
        if (!cabinet || !groupOuterSize(cabinet, cabinets)) return []
        return [{ piece, cabinet }]
      }),
    [room.pieces, byId, cabinets],
  )

  const onSolids = useCallback((id: string, solids: SceneSolid[]) => {
    setPacks((prev) => {
      if (prev.get(id) === solids) return prev
      const next = new Map(prev)
      next.set(id, solids)
      return next
    })
  }, [])

  // Which decor list the boards were last made from, to tell when they are still coming.
  const [sheetsDone, setSheetsDone] = useState('')
  const sheetKey = finishes.map((finish) => `${finish.color}\n${finish.image ?? ''}`).join('|')
  useEffect(() => {
    let cancel = false
    const unique = new Map<string, string>()
    for (const finish of finishes) {
      if (!finish.color || !finish.image) continue
      unique.set(finish.color.toLowerCase(), finish.image)
    }
    if (unique.size === 0) {
      setSheets(new Map())
      return
    }
    void Promise.all([...unique.entries()].map(async ([color, image]) => [color, await decorSheetFor(image)] as const))
      .then((pairs) => {
        if (cancel) return
        setSheets(new Map(pairs))
        setSheetsDone(sheetKey)
      })
      .catch(() => {
        if (cancel) return
        setSheets(new Map())
        setSheetsDone(sheetKey)
      })
    return () => {
      cancel = true
    }
  }, [sheetKey, finishes])
  // Still coming: the decor photos, a cabinet's boards, or the floor and wall pictures.
  const texturesLoading = useTexturesLoading()
  const needsSheets = finishes.some((finish) => finish.color && finish.image)
  const loading =
    !failed &&
    ((needsSheets && sheetsDone !== sheetKey) || placed.some(({ cabinet }) => !packs.has(cabinet.id)) || texturesLoading)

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
    // While developing: the copied view („Копирай за Claude“) can be put back from the console.
    if (import.meta.env.DEV) (window as unknown as { __roomStudio?: RoomStudio }).__roomStudio = studio
    setReady(true)
    setLiveStudio(studio)
    onStudioRef.current?.(studio)
    return () => {
      onStudioRef.current?.(null)
      studio.dispose()
      studioRef.current = null
      setLiveStudio(null)
    }
  }, [])

  useEffect(() => {
    studioRef.current?.setRoom(
      room,
      placed.map(({ piece, cabinet }) => {
        const outer = groupOuterSize(cabinet, cabinets) ?? cabinetOuterSize(cabinet.typeId, cabinet.params)
        const box = pieceSpan(piece.turn, outer.w, outer.d)
        return {
          id: piece.id,
          x: piece.x,
          y: piece.y,
          lift: piece.lift,
          turn: piece.turn,
          w: box.w,
          d: box.d,
          size: { w: outer.w, h: outer.h + outer.feet, d: outer.d },
          solids: packs.get(piece.cabinetId) ?? [],
          // With many cabinets the sizes would cover the picture: then only the picked one has them.
          dims: !sizes || isWorktopType(cabinet.typeId) ? ('none' as const) : editOpenings && placed.length > 2 ? ('picked' as const) : ('outer' as const),
          ...(cabinet.typeId === 'bed' ? { fullUpTo: parseBedParams(cabinet.params).sideHeight + BED_MATTRESS_ABOVE_SIDES_MM } : {}),
          ...(tags?.[piece.cabinetId] ? { tag: tags[piece.cabinetId] } : {}),
        }
      }),
      sheets,
    )
  }, [room, placed, packs, sheets, sizes, tags, editOpenings])

  useEffect(() => {
    const studio = studioRef.current
    if (!studio) return
    studio.setNavigate(tool === 'look')
    studio.setSelected(selectedId)
  }, [tool, selectedId, ready, room])

  useEffect(() => {
    studioRef.current?.setPicked(pickedId)
  }, [pickedId, ready])

  useEffect(() => {
    studioRef.current?.setWalk(walk)
  }, [walk, ready])

  useEffect(() => {
    studioRef.current?.setKeyFly(keyFly)
  }, [keyFly, ready])

  const movable = !!onMovePiece && moveOn
  const shiftMove = !!onMovePiece
  useEffect(() => {
    const studio = studioRef.current
    if (!studio) return
    studio.setDrawing(drawing)
    studio.setMovable(movable)
    studio.setShiftMove(shiftMove)
  }, [drawing, movable, shiftMove, ready])

  useEffect(() => {
    studioRef.current?.showSketch(sketch)
  }, [sketch, ready])

  const lampOn = lighting?.lamp ?? true
  const night = lighting?.night ?? false
  const blindsDown = lighting?.blinds ?? true
  useEffect(() => {
    studioRef.current?.setLighting({ lamp: lampOn, night, blinds: blindsDown })
  }, [lampOn, night, blindsDown, ready])

  useEffect(() => {
    const studio = studioRef.current
    if (!studio) return
    const offSketch = studio.onSketch((rect) => onSketchRef.current?.(rect))
    const offMoved = studio.onMoved((id, x, y) => onMoveRef.current?.(id, x, y))
    return () => {
      offSketch()
      offMoved()
    }
  }, [ready])

  const picks = !!onPick
  useEffect(() => {
    const studio = studioRef.current
    // Without a listener a click on a door opens it straight away, as on the shared link.
    if (!studio || !picks) return
    return studio.onPick((id) => {
      if (toolRef.current !== 'look') return
      onPickRef.current?.(id)
    })
  }, [ready, picks])

  useEffect(() => {
    const host = hostRef.current
    const canvas = host?.querySelector('canvas')
    if (!host || !canvas || !ready) return
    const setSelectedId = (id: string | null) => selectRef.current(id)
    let pressAt: { x: number; y: number } | null = null
    let drag: {
      mode: 'move' | 'draw'
      opening: RoomOpening
      grabAlong: number
      grabUp: number
      rawSpan: number
      rawHeight: number
    } | null = null

    const down = (event: PointerEvent) => {
      if (event.button !== 0) return
      pressAt = { x: event.clientX, y: event.clientY }
      if (!onChangeRef.current) return
      // Shift + drag moves a window, door, niche, socket or switch without picking a tool.
      const shiftMove = toolRef.current === 'look' && event.shiftKey && editRef.current
      if (toolRef.current === 'look' && !shiftMove) return
      const hit = studioRef.current?.hit(event.clientX, event.clientY)
      if (!hit || hit.kind === 'busy') return
      if (shiftMove && hit.kind !== 'opening') return
      // Ours: the camera must not turn or slide while this drag goes on.
      event.stopPropagation()
      event.preventDefault()
      // A socket or switch tool on a bump puts it on the bump's face, not picks the bump.
      const onBump =
        hit.kind === 'opening' &&
        isFixture(toolRef.current as RoomOpeningKind) &&
        openingsIn(roomRef.current).some((item) => item.id === hit.id && item.kind === 'bump')
      if (hit.kind === 'opening' && !onBump) {
        const opening = openingsIn(roomRef.current).find((item) => item.id === hit.id)
        if (!opening) return
        drag = {
          mode: 'move',
          opening,
          grabAlong: hit.along - opening.along,
          grabUp: hit.up - opening.sill,
          rawSpan: opening.span,
          rawHeight: opening.height,
        }
        setSelectedId(opening.id)
        return
      }
      const kind = toolRef.current
      if (kind === 'look') return
      if (placedByClick(kind)) {
        // A socket, a switch or a radiator goes where the click is; holding on, it can be pulled to the exact spot.
        const roomNow = roomRef.current
        const made = placeAt(roomNow, kind, hit.wall, hit.along, hit.up, generateId())
        onChangeRef.current({ ...roomNow, openings: [...openingsIn(roomNow), made] })
        setSelectedId(made.id)
        drag = {
          mode: 'move',
          opening: made,
          grabAlong: hit.along - made.along,
          grabUp: hit.up - made.sill,
          rawSpan: made.span,
          rawHeight: made.height,
        }
        return
      }
      drag = {
        mode: 'draw',
        opening: {
          id: '__draft__',
          kind,
          wall: hit.wall,
          along: hit.along,
          span: 0,
          sill: kind === 'door' || kind === 'bump' ? 0 : hit.up,
          height: kind === 'bump' ? roomRef.current.height : 0,
          depth: kind === 'niche' ? 220 : kind === 'bump' ? 300 : 0,
        },
        grabAlong: hit.along,
        grabUp: hit.up,
        rawSpan: 0,
        rawHeight: 0,
      }
    }

    const move = (event: PointerEvent) => {
      const held = drag
      if (!held) return
      const roomNow = roomRef.current
      const kind = held.opening.kind
      if (held.mode === 'move') {
        // A socket or switch follows the face under the pointer (the wall or a bump's face); the
        // rest follow the wall plane.
        let aim = studioRef.current?.aimWall(event.clientX, event.clientY) ?? null
        if (isFixture(kind)) {
          const under = studioRef.current?.hit(event.clientX, event.clientY, held.opening.id)
          if (under && under.kind !== 'busy') aim = { wall: under.wall, along: under.along, up: under.up }
        }
        if (!aim) return
        held.opening = clampOpening(roomNow, {
          ...held.opening,
          wall: aim.wall,
          span: held.rawSpan,
          height: held.rawHeight,
          // Whole centimetres while dragging; exact millimetres can be typed in the box.
          along: Math.round((aim.along - held.grabAlong) / 10) * 10,
          sill: kind === 'door' ? 0 : Math.round((aim.up - held.grabUp) / 10) * 10,
        })
      } else {
        const spot = studioRef.current?.aimOn(event.clientX, event.clientY, held.opening.wall)
        if (!spot) return
        const along = Math.min(held.grabAlong, spot.along)
        const span = Math.abs(spot.along - held.grabAlong)
        // A bump runs from the floor to the ceiling at first; the box over the picture changes that.
        const height =
          kind === 'bump' ? roomNow.height : kind === 'door' ? Math.max(held.grabUp, spot.up) : Math.abs(spot.up - held.grabUp)
        const sill = kind === 'door' || kind === 'bump' ? 0 : Math.min(held.grabUp, spot.up)
        held.rawSpan = span
        held.rawHeight = height
        held.opening = clampOpening(roomNow, {
          ...held.opening,
          along,
          span,
          sill,
          height,
        })
      }
      const others = openingsIn(roomNow).filter((item) => item.id !== held.opening.id)
      studioRef.current?.preview([...others, held.opening])
    }

    const up = () => {
      if (!drag) {
        return
      }
      const made = drag.opening
      const mode = drag.mode
      const rawSpan = drag.rawSpan
      const rawHeight = drag.rawHeight
      drag = null
      const roomNow = roomRef.current
      const change = onChangeRef.current
      if (!change) return
      if (mode === 'draw' && (rawSpan < 180 || rawHeight < 180)) {
        studioRef.current?.preview(openingsIn(roomNow))
        return
      }
      const saved = mode === 'draw' ? { ...made, id: generateId() } : made
      const others = openingsIn(roomNow).filter((item) => item.id !== made.id && item.id !== saved.id)
      change({ ...roomNow, openings: [...others, clampOpening(roomNow, saved)] })
      setSelectedId(saved.id)
    }

    const lookClick = (event: PointerEvent) => {
      if (event.button !== 0 || drag) return
      const press = pressAt
      pressAt = null
      // A drag that turned the view is not a click.
      if (press && Math.hypot(event.clientX - press.x, event.clientY - press.y) > 6) return
      // Only where the room can be changed: the client's link cannot pick a window, a door, a socket
      // or a switch.
      if (!onChangeRef.current && !onSelectRef.current) return
      const hit = studioRef.current?.hit(event.clientX, event.clientY)
      if (hit?.kind === 'opening') setSelectedId(hit.id)
      // In the design view a click anywhere else lets the picked one go.
      else if (editRef.current && toolRef.current === 'look') setSelectedId(null)
    }

    // Capture on the box round the picture: this runs before the camera controls on the picture.
    host.addEventListener('pointerdown', down, true)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    canvas.addEventListener('pointerup', lookClick)
    return () => {
      host.removeEventListener('pointerdown', down, true)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      canvas.removeEventListener('pointerup', lookClick)
    }
  }, [ready])

  const selected = openingsIn(room).find((opening) => opening.id === selectedId) ?? null
  const patchOpening = (part: Partial<RoomOpening>) => {
    if (!selected || !onChange) return
    const next = openingsIn(room).map((opening) =>
      opening.id === selected.id ? clampOpening(room, { ...opening, ...part }) : opening,
    )
    onChange({ ...room, openings: next })
  }

  // „Нощно шкафче“, or „Нощно шкафче 2“ when the room has more than one of that kind.
  const pieceNames = useMemo(() => {
    const kinds = placed.map(({ piece, cabinet }) => ({
      id: piece.id,
      kind: isCombinationType(cabinet.typeId) ? 'Комбинация' : (getCabinetType(cabinet.typeId)?.name ?? cabinet.name),
    }))
    return new Map(
      kinds.map((row, index) => {
        const same = kinds.filter((other) => other.kind === row.kind).length
        const number = kinds.slice(0, index + 1).filter((other) => other.kind === row.kind).length
        return [row.id, same > 1 ? `${row.kind} ${number}` : row.kind] as const
      }),
    )
  }, [placed])
  const nameOf = useCallback((pieceId: string) => pieceNames.get(pieceId) ?? 'шкафа', [pieceNames])
  const notices = !failed && liveStudio ? <RoomNotices studio={liveStudio} nameOf={nameOf} /> : null

  const captures = placed.map(({ piece, cabinet }) => (
    <CabinetCapture key={piece.id} cabinet={cabinet} cabinets={cabinets} finishes={finishes} onSolids={onSolids} />
  ))

  if (bare) {
    // Doors, drawers and bed frames open by clicking them in 3D. In the design view a box over the
    // picture holds the picked window, door, socket or switch, and a line says what the tool does.
    const toolHint =
      editOpenings && tool !== 'look'
        ? placedByClick(tool)
          ? `Кликни на стената, където да е ${OPENING_NAME[tool].toLowerCase()}. Задръж и дърпай, за да го нагласиш.`
          : tool === 'bump'
            ? 'Дръпни по стената от къде до къде да е издатината. Излиза 30 см и стига до тавана; после го смени в кутийката.'
            : `Дръпни по стената от единия до другия ъгъл на ${tool === 'window' ? 'прозореца' : tool === 'door' ? 'вратата' : 'нишата'}.`
        : null
    return (
      <div className="relative h-full">
        {failed ? (
          <p className="py-8 text-center text-sm text-neutral-600">Браузърът не пуска 3D картината.</p>
        ) : (
          <div ref={hostRef} className={`${heightClass ?? 'h-full'} isolate w-full overflow-hidden rounded-md bg-[#c9d3dc]`} />
        )}
        <Loading3D show={loading} />
        {noticeSlot !== undefined
          ? noticeSlot && createPortal(notices, noticeSlot)
          : <div className="pointer-events-none absolute top-2 left-2 z-10">{notices}</div>}
        {photoButton && !failed && (
          <PhotoShotButton
            getStudio={() => studioRef.current}
            className="absolute right-2 top-2 z-10 flex items-center gap-1.5 rounded-md bg-black/60 px-2.5 py-1.5 text-sm text-white shadow hover:bg-black/75 disabled:opacity-60"
          />
        )}
        {toolHint && (
          <p className="pointer-events-none absolute inset-x-0 bottom-2 z-10 mx-auto w-fit max-w-[90%] rounded-md bg-black/65 px-3 py-1.5 text-center text-xs text-white">
            {toolHint}
          </p>
        )}
        {editOpenings && onChange && selected && (
          <OpeningBox
            opening={selected}
            room={room}
            onPatch={patchOpening}
            onRemove={() => {
              onChange({ ...room, openings: openingsIn(room).filter((opening) => opening.id !== selected.id) })
              setSelectedId(null)
            }}
            onClose={() => setSelectedId(null)}
          />
        )}
        {captures}
      </div>
    )
  }

  return (
    <figure className="rounded-md border border-neutral-300 bg-white p-2">
      <figcaption className="mb-1 text-sm font-medium text-neutral-800">Снимка</figcaption>
      {(onChange || photoButton) && (
        <div className="mb-2 flex flex-wrap gap-1">
          {onChange && (
            <>
          {(
            [
              ['look', 'Оглед'],
              ['window', 'Прозорец'],
              ['door', 'Врата'],
              ['niche', 'Ниша'],
            ] as [WallTool, string][]
          ).map(([id, label]) => (
            <Button
              key={id}
              type="button"
              size="sm"
              variant="outline"
              className={
                tool === id
                  ? 'border-neutral-900 bg-neutral-900 text-white hover:bg-neutral-800'
                  : 'border-neutral-400 bg-white text-neutral-900 hover:bg-neutral-100'
              }
              onClick={() => setTool(id)}
            >
              {label}
            </Button>
          ))}
            </>
          )}
          {photoButton && !failed && (
            <PhotoShotButton
              getStudio={() => studioRef.current}
              className="ml-auto flex h-8 items-center gap-1.5 rounded-md bg-neutral-900 px-3 text-sm text-white hover:bg-neutral-800 disabled:opacity-60"
            />
          )}
        </div>
      )}
      {failed ? (
        <p className="py-8 text-center text-sm text-neutral-600">Браузърът не пуска 3D картината.</p>
      ) : (
        <div className="relative rounded-sm">
          <div
            ref={hostRef}
            className={`${heightClass ?? (tall ? 'h-[min(78vh,820px)]' : 'h-[640px]')} isolate w-full overflow-hidden rounded-sm bg-[#c9d3dc]`}
          />
          <Loading3D show={loading} />
          <div className="pointer-events-none absolute top-2 left-2 z-10">{notices}</div>
        </div>
      )}
      <p className="mt-1 text-center text-[11px] text-neutral-500">
        {tool === 'look'
          ? onPick
            ? 'Кликни шкаф, за да го избереш — същият се избира и на плана. Втори клик на врата или чекмедже на избрания шкаф го отваря. Лявото копче върти, дясното мести настрани, колелцето приближава.'
            : 'Лявото копче върти, дясното мести настрани, колелцето приближава. Кликни прозорец, врата или ниша, за да го преместиш на друга стена или да го изтриеш.'
          : 'Дръпни по стената от тук до тук — така задаваш от къде до къде е отворът. Готовия го хвани и го занеси на друга стена, или го изтрий.'}
      </p>
      {onChange && selected && (
        <div className="mt-2 flex flex-wrap items-end gap-2">
          <p className="w-full text-xs font-medium text-neutral-700">
            {OPENING_NAME[selected.kind]} · {WALL_NAME[selected.wall]}
          </p>
          <div className="flex w-full flex-wrap gap-1">
            {(['front', 'back', 'left', 'right'] as RoomWall[]).map((wall) => (
              <Button
                key={wall}
                type="button"
                size="sm"
                variant="outline"
                className={
                  selected.wall === wall
                    ? 'border-neutral-900 bg-neutral-900 text-white hover:bg-neutral-800'
                    : 'border-neutral-400 bg-white text-neutral-900 hover:bg-neutral-100'
                }
                onClick={() => patchOpening({ wall })}
              >
                {WALL_NAME[wall]}
              </Button>
            ))}
          </div>
          <label className="text-xs text-neutral-600">
            Цвят
            <span className="mt-1 flex items-center gap-1">
              {swatchesFor(selected.kind).map((swatch) => (
                <button
                  key={swatch.color}
                  type="button"
                  title={swatch.name}
                  aria-label={swatch.name}
                  className="h-8 w-8 rounded border border-neutral-400"
                  style={{
                    background: swatch.color,
                    outline: openingColor(selected) === swatch.color ? '2px solid #c2410c' : undefined,
                  }}
                  onClick={() => patchOpening({ color: swatch.color })}
                />
              ))}
              <input
                type="color"
                aria-label="Цвят — друг цвят"
                value={openingColor(selected)}
                onChange={(event) => patchOpening({ color: event.target.value })}
                className="h-8 w-10 cursor-pointer bg-transparent"
              />
            </span>
          </label>
          <MmField label="Широчина" value={selected.span} onChange={(span) => patchOpening({ span })} />
          <MmField label="Височина" value={selected.height} onChange={(height) => patchOpening({ height })} />
          {selected.kind !== 'door' && (
            <MmField label="От пода" value={selected.sill} onChange={(sill) => patchOpening({ sill })} />
          )}
          <MmField label={wallAlongLabel(selected.wall)} value={selected.along} onChange={(along) => patchOpening({ along })} />
          <MmField
            label={wallFarLabel(selected.wall)}
            value={openingFar(room, selected)}
            onChange={(far) => patchOpening({ along: alongForFar(room, selected, far) })}
          />
          {selected.kind === 'niche' && (
            <MmField label="Дълбочина" value={selected.depth} onChange={(depth) => patchOpening({ depth })} />
          )}
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="border-neutral-400 bg-white text-neutral-900 hover:bg-neutral-100"
            onClick={() => {
              onChange({ ...room, openings: openingsIn(room).filter((opening) => opening.id !== selected.id) })
              setSelectedId(null)
            }}
          >
            Изтрий
          </Button>
        </div>
      )}
      {captures}
    </figure>
  )
}

/**
 * The picked window, door, niche, socket or switch, over the 3D picture: how far it is from each
 * wall end, from the floor and from the ceiling, to read and to type in. The same sizes are drawn
 * on the wall in orange.
 */
function OpeningBox({
  opening,
  room,
  onPatch,
  onRemove,
  onClose,
}: {
  opening: RoomOpening
  room: RoomPlan
  onPatch: (part: Partial<RoomOpening>) => void
  onRemove: () => void
  onClose: () => void
}) {
  const fixture = isFixture(opening.kind)
  const door = opening.kind === 'door'
  // Measured from a bump when one stands between it and the wall end.
  const lim = wallLimits(room, opening, openingsIn(room))
  const field = (label: string, value: number, commit: (value: number) => void) => (
    <label className="text-[11px] text-[var(--color-muted-foreground)]">
      {label}
      <DraftNumber className="mt-0.5 h-8 w-full text-sm text-[var(--color-foreground)]" inputMode="numeric" value={Math.round(value)} onCommit={commit} />
    </label>
  )
  return (
    <div
      className="absolute top-2 left-2 z-20 w-[17rem] max-w-[calc(100%-1rem)] rounded-lg border border-[var(--color-border)] bg-[var(--color-card)] p-2.5 text-[var(--color-foreground)] shadow-lg"
      // Typing and clicking here must not reach the picture underneath.
      onPointerDown={(event) => event.stopPropagation()}
    >
      <div className="mb-1.5 flex items-start justify-between gap-2">
        <div>
          <p className="text-sm font-semibold">{OPENING_NAME[opening.kind]}</p>
          <select
            aria-label="Стена"
            className="mt-0.5 h-7 rounded border border-[var(--color-border)] bg-[var(--color-card)] px-1 text-xs text-[var(--color-foreground)]"
            value={opening.wall}
            onChange={(event) => onPatch({ wall: event.target.value as RoomWall })}
          >
            {(['front', 'back', 'left', 'right'] as RoomWall[]).map((wall) => (
              <option key={wall} value={wall}>
                {WALL_NAME[wall]}
              </option>
            ))}
          </select>
        </div>
        <button type="button" aria-label="Затвори" className="rounded px-1.5 text-lg leading-none text-[var(--color-muted-foreground)] hover:bg-[var(--color-muted)]" onClick={onClose}>
          ×
        </button>
      </div>
      <p className="mb-1 text-[11px] text-[var(--color-muted-foreground)]">Разстояния в мм. Shift + дърпане го мести.</p>
      <div className="grid grid-cols-2 gap-1.5">
        {field(limitStartLabel(opening.wall, lim.startBump), opening.along - lim.start, (gap) => onPatch({ along: lim.start + gap }))}
        {field(limitEndLabel(opening.wall, lim.endBump), lim.end - opening.along - opening.span, (gap) =>
          onPatch({ along: lim.end - opening.span - gap }),
        )}
        {!door && field('От пода', opening.sill, (sill) => onPatch({ sill }))}
        {field('До тавана', openingTop(room, opening), (top) =>
          door ? onPatch({ height: room.height - top }) : onPatch({ sill: room.height - opening.height - top }),
        )}
        {!fixture && field('Широчина', opening.span, (span) => onPatch({ span }))}
        {!fixture && field('Височина', opening.height, (height) => onPatch({ height }))}
        {opening.kind === 'niche' && field('Дълбочина', opening.depth, (depth) => onPatch({ depth }))}
        {opening.kind === 'bump' && field('Колко излиза', opening.depth, (depth) => onPatch({ depth }))}
        {opening.kind === 'radiator' &&
          field('Брой секции', Math.max(1, Math.round(opening.span / RADIATOR_SECTION)), (n) =>
            onPatch({ span: Math.max(1, Math.round(n)) * RADIATOR_SECTION }),
          )}
      </div>
      <div className={opening.kind === 'door' ? 'hidden' : 'mt-2'}>
        <RoomSwatchPicker
          label="Цвят"
          small
          value={openingColor(opening)}
          image={opening.image}
          swatches={swatchesFor(opening.kind)}
          // A bump can wear a pattern photo; the rest take a colour.
          allowPhoto={opening.kind === 'bump'}
          onPick={(look) => onPatch({ color: look.color, image: look.image })}
        />
        {opening.image && (
          <div className="mt-1.5 grid grid-cols-2 gap-1.5">
            {field('Шарката през (мм)', opening.imageSize ?? 1000, (imageSize) => onPatch({ imageSize }))}
          </div>
        )}
        {isFixture(opening.kind) && (
          <div className="mt-2">
            <p className="mb-1 text-[11px] text-[var(--color-muted-foreground)]">{opening.kind === 'switch' ? 'Клавиш' : 'Вътрешна част'}</p>
            <RoomSwatchPicker
              label={opening.kind === 'switch' ? 'Клавиш' : 'Вътрешна част'}
              small
              value={fixtureInsert(opening)}
              swatches={INSERT_SWATCHES}
              onPick={(look) => onPatch({ insert: look.color })}
            />
          </div>
        )}
        {(opening.kind === 'window' || opening.kind === 'door') && (
          <div className="mt-2">
            <p className="mb-1 text-[11px] text-[var(--color-muted-foreground)]">{opening.kind === 'window' ? 'Рамка и перваз' : 'Рамка'}</p>
            <WindowFramePicker small value={windowFrame(opening)} onPick={(frame) => onPatch({ frame })} />
            {opening.kind === 'door' && (
              <>
                <label className="mt-1.5 flex items-center gap-2 text-xs">
                  <input type="checkbox" checked={opening.terrace === true} onChange={(event) => onPatch({ terrace: event.target.checked })} />
                  Към тераса: стъклена, в дълбочината на стената
                </label>
                <div className="mt-1.5 flex items-center gap-1 text-xs">
                  <span className="mr-1 text-[var(--color-muted-foreground)]">Дръжка (гледано от стаята):</span>
                  {(['left', 'right'] as const).map((side) => (
                    <button
                      key={side}
                      type="button"
                      aria-pressed={(opening.handle ?? 'right') === side}
                      className={`rounded border px-2 py-0.5 ${
                        (opening.handle ?? 'right') === side
                          ? 'border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-primary-foreground)]'
                          : 'border-[var(--color-border)]'
                      }`}
                      onClick={() => onPatch({ handle: side })}
                    >
                      {side === 'left' ? 'отляво' : 'отдясно'}
                    </button>
                  ))}
                </div>
              </>
            )}
            {opening.kind === 'window' && (
              <>
                <div className="mt-1.5 flex items-center gap-1 text-xs">
                  <span className="mr-1 text-[var(--color-muted-foreground)]">Крила:</span>
                  {([1, 2] as const).map((n) => (
                    <button
                      key={n}
                      type="button"
                      aria-pressed={sashCount(opening) === n}
                      className={`rounded border px-2 py-0.5 ${
                        sashCount(opening) === n
                          ? 'border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-primary-foreground)]'
                          : 'border-[var(--color-border)]'
                      }`}
                      onClick={() => onPatch({ sashes: n })}
                    >
                      {n === 1 ? 'единичен' : 'двоен'}
                    </button>
                  ))}
                </div>
                <div className="mt-1.5 flex items-center gap-1 text-xs">
                  <span className="mr-1 text-[var(--color-muted-foreground)]">Дръжка (гледано от стаята):</span>
                  {(['left', 'right'] as const).map((side) => (
                    <button
                      key={side}
                      type="button"
                      aria-pressed={(opening.handle ?? 'right') === side}
                      className={`rounded border px-2 py-0.5 ${
                        (opening.handle ?? 'right') === side
                          ? 'border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-primary-foreground)]'
                          : 'border-[var(--color-border)]'
                      }`}
                      onClick={() => onPatch({ handle: side })}
                    >
                      {side === 'left' ? 'отляво' : 'отдясно'}
                    </button>
                  ))}
                </div>
              </>
            )}
            {(opening.kind === 'window' || opening.terrace === true) && (
              <label className="mt-1.5 flex items-center gap-2 text-xs">
                <input type="checkbox" checked={opening.blinds !== false} onChange={(event) => onPatch({ blinds: event.target.checked })} />
                Щори (кликни го в разходка, за да ги вдигнеш или спуснеш)
              </label>
            )}
          </div>
        )}
      </div>
      <div className="mt-1 flex">
        <button type="button" className="ml-auto rounded px-2 py-1 text-xs text-[var(--color-destructive)] hover:bg-[var(--color-muted)]" onClick={onRemove}>
          Изтрий
        </button>
      </div>
    </div>
  )
}

/** Colours for a socket's face or a switch's rocker. */
const INSERT_SWATCHES = [
  { name: 'Тъмен (като на снимката)', color: '#4a463e' },
  { name: 'Като рамката: бял', color: '#f5f5f4' },
  { name: 'Сиво-син', color: '#7f8e98' },
  { name: 'Антрацит', color: '#43474d' },
  { name: 'Черен', color: '#1c1c1f' },
]

function MmField({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  return (
    <label className="text-xs text-neutral-600">
      {label}
      <DraftNumber className="mt-1 h-8 w-28" inputMode="numeric" value={value} onCommit={onChange} />
    </label>
  )
}

