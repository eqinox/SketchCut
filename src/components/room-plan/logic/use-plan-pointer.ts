import { type PointerEvent, useEffect, useRef } from 'react'
import type { OpeningActions } from '@/components/room-plan/logic/opening-actions'
import type { BoxSize, Placed, Turn } from '@/components/room-plan/logic/pieces'
import { type Box, inRoom, onPlan, openingRect, pointerAlong, pointOnSvg, strokeOf, wallAt } from '@/components/room-plan/logic/plan-geometry'
import type { moveActions } from '@/components/room-plan/logic/move-actions'
import type { resizeActions } from '@/components/room-plan/logic/resize-actions'
import type { RoomBase } from '@/components/room-plan/logic/room-base'
import { getCabinetType } from '@/lib/cabinets'
import { followPointer } from '@/lib/pointer-drag'
import { defaultLift, pullToWallsAndBumps, ROOM_WALL_MM } from '@/lib/room'
import { clampOpening, DRAFT_OPENING_ID, placeAt, placedByClick, type RoomOpening, type RoomOpeningKind, type RoomWall } from '@/lib/room-openings'
import type { Side } from '@/lib/room-place'
import { useLatest } from '@/lib/use-latest'
import { generateId } from '@/lib/utils'

type Point = { x: number; y: number }
/** What the finger holds on the plan: `move` with each step, `end` when it lets go. */
type Held = { move: (at: Point) => void; end?: () => void }

/** Where on a cabinet's box its sides are gripped: parts of its width and depth, from above. */
const GRIP_AT: Partial<Record<Side, [number, number]>> = { left: [0, 0.5], right: [1, 0.5], back: [0.5, 0], front: [0.5, 1] }
/** Nothing smaller than this is a cabinet. */
const LEAST_SKETCH_MM = 100
const LEAST_OPENING_MM = 180

/** The finger on the plan: picks and moves cabinets and openings, draws new ones, pulls a side. */
export function usePlanPointer(
  base: RoomBase,
  { openings, setOpenings, patchOpening }: OpeningActions,
  { movePiece }: ReturnType<typeof moveActions>,
  { stretched, stretchDone, stretchSides }: ReturnType<typeof resizeActions>,
) {
  const {
    room, placed, wallLift, onCreateCabinet, planRef, svgRef, studio, view, moveOn, pen, selected, drawCabinet, sketch,
    setSketch, setDrawCabinet, setNote, setGhost, setGhostText, setSelected, pickPiece, pickOpening, dropPick,
  } = base
  // A drag goes on over many renders: each of its steps starts from the room as it is by then.
  const latest = useLatest({ room, placed, openings, setOpenings, patchOpening, movePiece })
  const stopDrag = useRef<(() => void) | null>(null)
  const isHolding = useRef(false)

  useEffect(() => {
    const plan = planRef.current
    if (!plan) return
    const keepFinger = (event: TouchEvent) => {
      if (isHolding.current) event.preventDefault()
    }
    plan.addEventListener('touchmove', keepFinger, { passive: false })
    return () => {
      plan.removeEventListener('touchmove', keepFinger)
      stopDrag.current?.()
    }
    // The plan box is a new element when the design mode opens or the view changes.
  }, [studio, view, planRef])

  const pointAt = (event: { clientX: number; clientY: number }) => pointOnSvg(svgRef.current, event)

  // ── A cabinet drawn as a rectangle ──
  /** The rectangle is drawn: what cabinet it is, is asked next. */
  const finishSketch = (box: Box, where = '') => {
    if (box.w < LEAST_SKETCH_MM || box.d < LEAST_SKETCH_MM) {
      setSketch(null)
      setNote(`Дръпни по-голям правоъгълник${where} — поне 10 × 10 см.`)
      return
    }
    setNote('')
    dropPick()
    setSketch({ ...box, live: false })
  }
  /** Sizes snap to 10 mm and stay inside the room. */
  const startSketch = (event: PointerEvent) => {
    event.preventDefault()
    const snap = (value: number, max: number) => Math.max(0, Math.min(max, Math.round(value / 10) * 10))
    const spotOf = (at: { clientX: number; clientY: number }) => {
      const { x, y } = inRoom(room, pointAt(at))
      return { x: snap(x, room.width), y: snap(y, room.depth) }
    }
    const start = spotOf(event)
    const boxTo = (to: Point): Box => ({ x: Math.min(start.x, to.x), y: Math.min(start.y, to.y), w: Math.abs(start.x - to.x), d: Math.abs(start.y - to.y) })
    setSketch({ ...boxTo(start), live: true })
    dropPick()
    followPointer(event.pointerId, {
      move: (next) => setSketch({ ...boxTo(spotOf(next)), live: true }),
      up: (next) => finishSketch(boxTo(spotOf(next))),
    })
  }
  const createSketched = (typeId: string, size: BoxSize, turn: Turn) => {
    const type = getCabinetType(typeId)
    if (!sketch || !type) return
    const id = generateId()
    onCreateCabinet(
      { typeId, params: { ...structuredClone(type.defaultParams), width: size.w, depth: size.d, height: size.h } },
      { id, x: sketch.x, y: sketch.y, lift: defaultLift(typeId, size.h, room.height, wallLift), turn },
    )
    setSketch(null)
    setDrawCabinet(false)
    setSelected(id)
  }

  // ── A side pulled ──
  /** Where the sides of a cabinet are gripped on the plan, seen from above. */
  const planGrips = (row: Placed) => {
    const { x, y } = onPlan(room, { ...row.piece, d: row.d })
    return stretchSides(row).flatMap((side) => {
      const at = GRIP_AT[side]
      return at ? [{ side, x: x + row.w * at[0], y: y + row.d * at[1] }] : []
    })
  }
  const startStretch = (event: PointerEvent, row: Placed, side: Side) => {
    event.preventDefault()
    stopDrag.current?.()
    const from = pointAt(event)
    let by = 0
    const stopFollowing = followPointer(event.pointerId, {
      move: (ev) => {
        const at = pointAt(ev)
        const out = { left: from.x - at.x, right: at.x - from.x, back: from.y - at.y, front: at.y - from.y }[side as 'left' | 'right' | 'back' | 'front']
        const next = stretched(row, side, out)
        if (!next) return
        by = next.by
        setGhost({ x: next.box.x, y: next.box.y, w: next.box.w, d: next.box.d })
        setGhostText(next.text)
      },
      up: () => {
        stop()
        if (by !== 0) stretchDone(row, side, by)
      },
      cancel: () => stop(),
    })
    const stop = () => {
      stopFollowing()
      stopDrag.current = null
      setGhost(null)
      setGhostText('')
    }
    stopDrag.current = stop
  }

  // ── What is held ──
  const holdCabinet = (row: Placed, at: Point): Held => {
    const corner = onPlan(room, { ...row.piece, d: row.d })
    const grab = { x: at.x - corner.x, y: at.y - corner.y }
    pickPiece(row.piece.id)
    return {
      move: (point) => {
        const now = latest.current
        const current = now.placed.find((item) => item.piece.id === row.piece.id)
        if (!current) return
        const upper = inRoom(now.room, { x: point.x - grab.x, y: point.y - grab.y })
        // Close to a bump's face, the cabinet is pulled onto it, as onto a wall. The walls and niches
        // are left to the usual fit, so a cabinet can still go into a niche.
        const loose = { x: upper.x, y: upper.y - current.d }
        const { x, y } = pullToWallsAndBumps(now.room, loose, { w: current.w, d: current.d }, current.piece.lift, current.h, 80, false, {
          x: current.piece.x,
          y: current.piece.y,
        })
        now.movePiece(row.piece.id, x, y, true)
      },
    }
  }
  const holdOpening = ({ id, along, span, height, wall: own }: RoomOpening, at: Point): Held => {
    const grab = pointerAlong(own, at, room.depth) - along
    pickOpening(id)
    return {
      move: (point) => {
        const { room: live, patchOpening: patch } = latest.current
        const { wall } = wallAt(point.x, point.y, live.width, live.depth)
        patch(id, { wall, along: pointerAlong(wall, point, live.depth) - grab, span, height })
      },
    }
  }
  /** A window, door, niche or bump drawn along its wall. */
  const holdNewOpening = (kind: RoomOpeningKind, wall: RoomWall, at: Point): Held => {
    const size = strokeOf(kind, room.height)
    const start = pointerAlong(wall, at, room.depth)
    let along = start
    let span = 0
    const put = (id?: string) => {
      const now = latest.current
      const others = now.openings.filter((item) => item.id !== DRAFT_OPENING_ID)
      now.setOpenings(id ? [...others, clampOpening(now.room, { id, kind, wall, along, span, ...size })] : others)
    }
    dropPick()
    return {
      move: (point) => {
        const to = pointerAlong(wall, point, latest.current.room.depth)
        along = Math.min(to, start)
        span = Math.abs(to - start)
        put(DRAFT_OPENING_ID)
      },
      end: () => {
        if (span <= 0) return
        if (span < LEAST_OPENING_MM) {
          put()
          return
        }
        const id = generateId()
        put(id)
        pickOpening(id)
      },
    }
  }
  /** A socket, a switch or a radiator goes where the click is; holding on, it can be pulled along the wall. */
  const holdNewFixture = (kind: RoomOpeningKind, wall: RoomWall, at: Point): Held => {
    const made = placeAt(room, kind, wall, pointerAlong(wall, at, room.depth), null, generateId())
    setOpenings([...openings.filter((item) => item.id !== DRAFT_OPENING_ID), made])
    return holdOpening(made, at)
  }

  const follow = (event: PointerEvent, held: Held) => {
    const { pointerId } = event
    try {
      event.currentTarget.setPointerCapture(pointerId)
    } catch {
      // iPhone follows the finger through the window listeners below.
    }
    isHolding.current = true
    const end = () => {
      isHolding.current = false
      stopDrag.current = null
      held.end?.()
      const host = planRef.current
      if (!host?.hasPointerCapture(pointerId)) return
      try {
        host.releasePointerCapture(pointerId)
      } catch {
        // The phone already dropped the pointer.
      }
    }
    const stopFollowing = followPointer(pointerId, { move: (ev) => held.move(pointAt(ev)), up: end })
    stopDrag.current = () => {
      stopFollowing()
      end()
    }
  }

  const onPlanPointerDown = (event: PointerEvent) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return
    if (drawCabinet) {
      startSketch(event)
      return
    }
    const at = pointAt(event)
    const isIn = (box: { x: number; y: number; w: number; h: number }, slack = 0) =>
      at.x >= box.x - slack && at.x <= box.x + box.w + slack && at.y >= box.y - slack && at.y <= box.y + box.h + slack

    const chosen = studio ? placed.find((item) => item.piece.id === selected) : undefined
    /** Plan millimetres in one pixel of the screen. */
    const scale = svgRef.current?.getScreenCTM()?.a ?? 0
    const reach = 18 * (scale > 0 ? 1 / scale : 5)
    const grip = chosen && planGrips(chosen).find((spot) => Math.hypot(at.x - spot.x, at.y - spot.y) <= reach)
    if (chosen && grip) {
      startStretch(event, chosen, grip.side)
      return
    }
    // The cabinets lie under their worktop, yet they are what is picked and moved.
    const under = [...placed].reverse().filter((item) => isIn({ ...onPlan(room, { ...item.piece, d: item.d }), w: item.w, h: item.d }))
    const row = under.find((item) => !item.worktop && !item.kick) ?? under[0]
    const opening = row ? undefined : [...openings].reverse().find((item) => item.id !== DRAFT_OPENING_ID && isIn(openingRect(room, item), 40))
    const near = pen && !row && !opening ? wallAt(at.x, at.y, room.width, room.depth) : null
    const wall = near && near.dist <= ROOM_WALL_MM + 160 ? near.wall : null
    if (!row && !opening && !wall) {
      // A click on empty floor drops the selection.
      dropPick()
      return
    }
    if (row && studio && !moveOn && !event.shiftKey) {
      // «Мести» is off: the click only selects the cabinet. Shift + drag moves it anyway.
      pickPiece(row.piece.id)
      return
    }
    event.preventDefault()
    stopDrag.current?.()
    if (row) follow(event, holdCabinet(row, at))
    else if (opening) follow(event, holdOpening(opening, at))
    else if (pen && wall) follow(event, placedByClick(pen) ? holdNewFixture(pen, wall, at) : holdNewOpening(pen, wall, at))
  }

  return { planGrips, onPlanPointerDown, finishSketch, createSketched }
}
