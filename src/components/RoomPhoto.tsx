import { useSolidPacks } from '@/lib/view3d/solid-packs'
import { PaperButton, PhotoOpening } from '@/components/OpeningFields'
import { CabinetCapture } from '@/components/CabinetCapture'
import { createPortal } from 'react-dom'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { cabinetOuterSize, groupOuterSize, isCombinationType } from '@/lib/cabinets/compose'
import { type BoardFinish } from '@/lib/board-finishes'
import { type RoomPlacement, type RoomSlide, type RoomStretch, mountRoomStudio, type FloorRect, type RoomLighting, type RoomStudio } from '@/lib/view3d/room-photo'
import { pieceSpan, type RoomPlan } from '@/lib/room'
import {
  DRAFT_OPENING_ID, clampOpening, withOpening, isFixture, placeAt, placedByClick, openingsIn, type RoomOpening,
  type RoomOpeningKind,
} from '@/lib/room-openings'
import { pullRaises, withRaisedPulls } from '@/lib/room-pulls'
import { generateId } from '@/lib/utils'
import { PhotoShotButton } from '@/components/PhotoShot'
import { Loading3D, Refreshing3D } from '@/components/Loading3D'
import { useDecorPictures, useDecorSheets, useFirstLoad, useSteady } from '@/lib/view3d/steady'
import { useRoomPictures } from '@/lib/view3d/room-pictures'
import { RoomNotices } from '@/components/RoomNotices'
import { BED_MATTRESS_ABOVE_SIDES_MM, parseBedParams } from '@/lib/cabinets/bed'
import { getCabinetType } from '@/lib/cabinets'
import { followsCabinets, isKickType } from '@/lib/cabinets/kick'
import { isFillerType } from '@/lib/cabinets/filler'
import { useTexturesLoading } from '@/lib/view3d/loading'
import type { CabinetInstance } from '@/types'

const WALL_TOOLS = [
  ['look', 'Оглед'],
  ['window', 'Прозорец'],
  ['door', 'Врата'],
  ['niche', 'Ниша'],
] as const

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
  stretch = null,
  slide = null,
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
  /** The picked cabinet's sides can be pulled to change its size. */
  stretch?: RoomStretch | null
  /** What slides along the picked worktop. */
  slide?: RoomSlide | null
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
  const { packs, onSolids } = useSolidPacks()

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

  const texturesLoading = useTexturesLoading()
  const packList = useMemo(() => [...packs.values()], [packs])
  const { sheets, ready: sheetsReady } = useDecorSheets(finishes, packList)
  const pictures = useDecorPictures(sheets)
  const roomPictures = useRoomPictures(room)
  // The picture on screen stays until all of the next one is there: the decors, every cabinet's boards.
  const complete = sheetsReady && pictures && roomPictures && placed.every(({ cabinet }) => packs.has(cabinet.id))
  const raises = useMemo(
    () =>
      pullRaises(
        placed.map(({ piece, cabinet }) => {
          const outer = cabinetOuterSize(cabinet.typeId, cabinet.params)
          return { id: piece.id, typeId: cabinet.typeId, turn: piece.turn, top: piece.lift + outer.feet + outer.h - outer.doorTop }
        }),
      ),
    [placed],
  )
  const next = useMemo(
    () => ({
      room,
      sheets,
      placements: placed.map(({ piece, cabinet }): RoomPlacement => {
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
          solids: withRaisedPulls(packs.get(piece.cabinetId) ?? [], raises.get(piece.id) ?? 0),
          solid: !followsCabinets(cabinet.typeId),
          ...(isKickType(cabinet.typeId) || isFillerType(cabinet.typeId) ? { byFront: true } : {}),
          ...(piece.on ? { on: piece.on } : {}),
          // With many cabinets the sizes would cover the picture: then only the picked one has them.
          dims: !sizes || followsCabinets(cabinet.typeId) ? ('none' as const) : editOpenings && placed.length > 2 ? ('picked' as const) : ('outer' as const),
          ...(cabinet.typeId === 'bed' ? { fullUpTo: parseBedParams(cabinet.params).sideHeight + BED_MATTRESS_ABOVE_SIDES_MM } : {}),
          ...(tags?.[piece.cabinetId] ? { tag: tags[piece.cabinetId] } : {}),
        }
      }),
    }),
    [room, placed, cabinets, packs, raises, sheets, sizes, tags, editOpenings],
  )
  const shown = useSteady(next, complete)
  const first = useFirstLoad(!!shown && complete && (placed.length === 0 || packList.some((solids) => solids.length > 0)), texturesLoading) && !failed
  const refreshing = !first && !failed && !complete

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
    studioRef.current?.setComing(complete ? null : next.placements)
  }, [complete, next])

  useEffect(() => {
    if (shown) studioRef.current?.setRoom(shown.room, shown.placements, shown.sheets)
  }, [shown])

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

  // The grips are made again only when the cabinet or its sides change, not on every render.
  useEffect(() => {
    studioRef.current?.setSlide(slide)
  }, [slide, ready])
  const stretchRef = useRef(stretch)
  useEffect(() => {
    stretchRef.current = stretch
  }, [stretch])
  const stretchKey = stretch ? JSON.stringify([stretch.box, stretch.sides]) : ''
  useEffect(() => {
    const now = stretchRef.current
    studioRef.current?.setStretch(
      stretchKey && now
        ? {
            box: now.box,
            sides: now.sides,
            limit: (side, by) => (stretchRef.current ?? now).limit(side, by),
            done: (side, by) => stretchRef.current?.done(side, by),
          }
        : null,
    )
  }, [stretchKey, ready])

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
  const ledOn = lighting?.led ?? true
  useEffect(() => {
    studioRef.current?.setLighting({ lamp: lampOn, night, blinds: blindsDown, led: ledOn })
  }, [lampOn, night, blindsDown, ledOn, ready])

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
          id: DRAFT_OPENING_ID,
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
    if (selected && onChange) onChange({ ...room, openings: withOpening(room, openingsIn(room), selected.id, part) })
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
  const notices = !failed && liveStudio ? <RoomNotices studio={liveStudio} nameOf={nameOf} fillHint={!!onMovePiece} /> : null

  const captures = placed.map(({ piece, cabinet }) => (
    <CabinetCapture key={piece.id} cabinet={cabinet} cabinets={cabinets} finishes={finishes} onSolids={onSolids} />
  ))

  if (bare) {
    // Doors, drawers and bed frames open by clicking them in 3D. What a tool does and the sizes of
    // the picked window or door are in the design view's own bar and panel, off the picture.
    return (
      <div className="relative h-full">
        {failed ? (
          <p className="py-8 text-center text-sm text-neutral-600">Браузърът не пуска 3D картината.</p>
        ) : (
          <div ref={hostRef} className={`${heightClass ?? 'h-full'} isolate w-full overflow-hidden rounded-md bg-[#c9d3dc]`} />
        )}
        <Loading3D show={first} />
        <Refreshing3D show={refreshing} />
        {noticeSlot !== undefined
          ? noticeSlot && createPortal(notices, noticeSlot)
          : <div className="pointer-events-none absolute top-2 left-2 z-10">{notices}</div>}
        {photoButton && !failed && (
          <PhotoShotButton
            getStudio={() => studioRef.current}
            className="absolute right-2 top-2 z-10 flex items-center gap-1.5 rounded-md bg-black/60 px-2.5 py-1.5 text-sm text-white shadow hover:bg-black/75 disabled:opacity-60"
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
              {WALL_TOOLS.map(([id, label]) => (
                <PaperButton key={id} picked={tool === id} onClick={() => setTool(id)}>
                  {label}
                </PaperButton>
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
          <Loading3D show={first} />
        <Refreshing3D show={refreshing} />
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
        <PhotoOpening
          opening={selected}
          room={room}
          onPatch={patchOpening}
          onRemove={() => {
            onChange({ ...room, openings: openingsIn(room).filter((opening) => opening.id !== selected.id) })
            setSelectedId(null)
          }}
        />
      )}
      {captures}
    </figure>
  )
}
