import { useEffect, useMemo, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { FoldTitle } from '@/components/PhoneFold'
import { usePhoneFold } from '@/lib/phone-fold'
import { Blinds, Camera, Check, ClipboardCopy, Eye, Footprints, House, LayoutGrid, Lightbulb, LightbulbOff, Moon, Move, Plus, Redo2, RotateCw, Ruler, SquareDashed, Sun, Trash2, Undo2, X, ZoomIn, type LucideIcon } from 'lucide-react'
import { GraphicsQualityButton } from '@/components/GraphicsQualityButton'
import { PhotoShotButton } from '@/components/PhotoShot'
import type { RoomStretch, RoomStudio } from '@/lib/view3d/room-photo'
import { useGraphicsQuality } from '@/lib/view3d/quality'
import { walkJustUnlocked } from '@/lib/view3d/walk'
import { Button } from '@/components/ui/button'
import { SheetBar } from '@/components/ui/sheet-bar'
import { ProjectColors } from '@/components/ProjectColors'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { DraftNumber } from '@/components/DraftNumber'
import { CabinetStrip, type StripItem } from '@/components/CabinetStrip'
import { cabinetOuterSize, groupOuterSize, groupSolidBlocks, isCombinationType } from '@/lib/cabinets/compose'
import { CABINET_TYPES, formatEur, getCabinetType } from '@/lib/cabinets'
import { cabinetPresets } from '@/lib/cabinets/presets'
import { cabinetSizes, resizeCabinet, type CabinetSizes } from '@/lib/cabinets/resize'
import { isWorktopType, parseWorktopParams, WORKTOP_COLORS } from '@/lib/cabinets/worktop'
import { dragSpot, dropBox, isFree, placeResized, seamsOf, slideSpot, settleSpot, sideSize, stretchSide, type Side } from '@/lib/room-place'
import { planWorktops, type StandingCabinet, type WorktopPlan } from '@/lib/worktops'
import {
  DEFAULT_CEILING,
  LAMINATE_OAK,
  ROOM_WALL_MM,
  SKIRTING_OAK,
  skirtingOf,
  boxesOverlap,
  chainStations,
  bumpsAt,
  pieceLimits,
  clampPiece,
  pullToWallsAndBumps,
  defaultLift,
  pieceSpan,
  type RoomPiece,
  type RoomPlan,
} from '@/lib/room'
import { formatMm, generateId } from '@/lib/utils'
import type { BoardFinish } from '@/lib/board-finishes'
import { OpeningFields, RoomPhoto } from '@/components/RoomPhoto'
import { RoomLink } from '@/components/RoomLink'
import { DecorPicker, RoomSwatchPicker, WindowFramePicker } from '@/components/RoomSwatchPicker'
import type { OwnerPricing } from '@/lib/room-share'
import type { ClientChoices } from '@/lib/client-room'
import type { ColorVariant } from '@/lib/color-variants'
import {
  OPENING_NAME,
  WALL_NAME,
  clampOpening,
  isFixture,
  placeAt,
  placedByClick,
  swatchesFor,
  openingColor,
  openingsIn,
  wallLimits,
  WENGE_COLOR,
  WENGE_TEXTURE,
  sashCount,
  windowFrame,
  limitStartLabel,
  limitEndLabel,
  type RoomOpening,
  type RoomOpeningKind,
  type RoomWall,
} from '@/lib/room-openings'
import type { CabinetInstance } from '@/types'

const FLOORS = [
  { name: 'Ламинат (от снимката: сив дъб)', color: '#8a7764', image: LAMINATE_OAK },
  { name: 'Дъб', color: '#c4a574' },
  { name: 'Бук', color: '#e6c39a' },
  { name: 'Сив', color: '#b9b3a8' },
  { name: 'Бял', color: '#f5f5f4' },
]
/** The skirting board: white, the oak from the room's photo, venge, or a colour. */
const SKIRTINGS = [
  { name: 'Бял', value: '#f7f4ef', color: '#f7f4ef' },
  { name: 'Дъб (от снимката)', value: 'oak', color: '#b58d5c', image: SKIRTING_OAK },
  { name: 'Венге', value: 'wenge', color: WENGE_COLOR, image: WENGE_TEXTURE },
  { name: 'Сив', value: '#9a958d', color: '#9a958d' },
  { name: 'Черен', value: '#262626', color: '#262626' },
] as const
const CEILINGS = [
  { name: 'Бяло', color: '#f6f4f0' },
  { name: 'Чисто бяло', color: '#ffffff' },
  { name: 'Крем', color: '#f1ead9' },
  { name: 'Сиво', color: '#d9d6d0' },
]
const WALLS = [
  { name: 'Бяло', color: '#f7f5f2' },
  { name: 'Крем', color: '#f3efe6' },
  { name: 'Сиво', color: '#d9d6d0' },
  { name: 'Топло', color: '#e7d7c4' },
]

const PAD_L = 520
const PAD_R = 160
const PAD_T = 120
const PAD_B = 420
const FONT = 78
const INNER_X = PAD_L + ROOM_WALL_MM
const INNER_Y = PAD_T + ROOM_WALL_MM

function openingRect(room: { width: number; depth: number }, opening: RoomOpening) {
  if (isFixture(opening.kind) || opening.kind === 'bump' || opening.kind === 'radiator') {
    // A socket or switch is a small mark on the inside of its wall; a bump or a radiator stands into the room.
    const t = opening.kind === 'bump' ? Math.max(20, opening.depth) : opening.kind === 'radiator' ? 135 : 70
    const a = opening.along
    const w = opening.span
    if (opening.wall === 'front') return { x: INNER_X + a, y: INNER_Y + room.depth - t, w, h: t }
    if (opening.wall === 'back') return { x: INNER_X + a, y: INNER_Y, w, h: t }
    if (opening.wall === 'left') return { x: INNER_X, y: INNER_Y + room.depth - a - w, w: t, h: w }
    return { x: INNER_X + room.width - t, y: INNER_Y + room.depth - a - w, w: t, h: w }
  }
  const along = opening.along
  const span = opening.span
  const pocket = opening.kind === 'niche' ? Math.max(ROOM_WALL_MM, opening.depth) : ROOM_WALL_MM
  if (opening.wall === 'front') return { x: INNER_X + along, y: INNER_Y + room.depth, w: span, h: pocket }
  if (opening.wall === 'back') return { x: INNER_X + along, y: INNER_Y - pocket, w: span, h: pocket }
  if (opening.wall === 'left') return { x: INNER_X - pocket, y: INNER_Y + room.depth - along - span, w: pocket, h: span }
  return { x: INNER_X + room.width, y: INNER_Y + room.depth - along - span, w: pocket, h: span }
}

function wallAt(localX: number, localY: number, width: number, depth: number): { wall: RoomWall; dist: number } {
  const bands: { wall: RoomWall; x: number; y: number; w: number; h: number; dist: number }[] = [
    { wall: 'front', x: INNER_X, y: INNER_Y + depth, w: width, h: ROOM_WALL_MM, dist: Math.abs(localY - (INNER_Y + depth)) },
    { wall: 'back', x: INNER_X, y: PAD_T, w: width, h: ROOM_WALL_MM, dist: Math.abs(localY - INNER_Y) },
    { wall: 'left', x: PAD_L, y: INNER_Y, w: ROOM_WALL_MM, h: depth, dist: Math.abs(localX - INNER_X) },
    { wall: 'right', x: INNER_X + width, y: INNER_Y, w: ROOM_WALL_MM, h: depth, dist: Math.abs(localX - (INNER_X + width)) },
  ]
  const inside = bands.find(
    (band) => localX >= band.x && localX <= band.x + band.w && localY >= band.y && localY <= band.y + band.h,
  )
  if (inside) return { wall: inside.wall, dist: 0 }
  const nearest = bands.reduce((best, band) => (band.dist < best.dist ? band : best))
  return { wall: nearest.wall, dist: nearest.dist }
}

function nearestWall(localX: number, localY: number, width: number, depth: number): RoomWall {
  return wallAt(localX, localY, width, depth).wall
}

function strokeOf(kind: RoomOpeningKind, roomHeight: number) {
  if (kind === 'door') return { height: Math.min(2100, Math.max(120, roomHeight - 40)), sill: 0, depth: 0 }
  if (kind === 'niche') return { height: 600, sill: 1100, depth: 220 }
  if (kind === 'bump') return { height: roomHeight, sill: 0, depth: 300 }
  return { height: 1400, sill: 900, depth: 0 }
}

function pointerAlong(wall: RoomWall, localX: number, localY: number, depth: number) {
  if (wall === 'front' || wall === 'back') return localX - INNER_X
  return INNER_Y + depth - localY
}

interface Placed {
  piece: RoomPiece
  name: string
  w: number
  d: number
  h: number
  /** A kitchen worktop: lies over the cabinets. */
  worktop: boolean
}

function fitted(label: string, span: number): number {
  let size = FONT
  while (size > 28 && label.length * size * 0.58 > span) size -= 10
  return size
}

/** The word sits on the opening. A tall narrow mark turns the word so it can be read. */
function OpeningLabel({ x, y, w, h, label }: { x: number; y: number; w: number; h: number; label: string }) {
  const along = Math.max(w, h)
  const across = Math.min(w, h)
  if (along < 70) return null
  const size = Math.min(fitted(label, along - 16), Math.max(28, across * 0.7))
  const cx = x + w / 2
  const cy = y + h / 2
  const turn = h > w
  return (
    <text
      pointerEvents="none"
      x={cx}
      y={cy}
      fill="#1e293b"
      fontSize={size}
      fontWeight={600}
      textAnchor="middle"
      dominantBaseline="middle"
      transform={turn ? `rotate(-90 ${cx} ${cy})` : undefined}
    >
      {label}
    </text>
  )
}

function DimRun({
  x,
  y,
  along,
  from,
  stations,
  horizontal,
}: {
  x: number
  y: number
  along: (station: number) => { x: number; y: number }
  from: (station: number) => { x: number; y: number }
  stations: number[]
  horizontal: boolean
}) {
  if (stations.length < 2) return null
  const ends = stations.map(along)
  const line = horizontal
    ? { x1: ends[0]!.x, y1: y, x2: ends[ends.length - 1]!.x, y2: y }
    : { x1: x, y1: ends[0]!.y, x2: x, y2: ends[ends.length - 1]!.y }
  return (
    <g fill="#1e293b" stroke="#1e293b" strokeWidth={1.6}>
      <line x1={line.x1} y1={line.y1} x2={line.x2} y2={line.y2} fill="none" />
      {stations.map((station, i) => {
        const p = along(station)
        const origin = from(station)
        const tick = horizontal
          ? { x1: p.x, y1: y - 14, x2: p.x, y2: y + 14 }
          : { x1: x - 14, y1: p.y, x2: x + 14, y2: p.y }
        const prev = i > 0 ? stations[i - 1]! : null
        const label = prev != null ? formatMm(station - prev) : null
        const span = prev != null ? station - prev : 0
        const size = label ? fitted(label, span) : FONT
        const mid = prev != null ? along((prev + station) / 2) : null
        return (
          <g key={station}>
            <line x1={origin.x} y1={origin.y} x2={horizontal ? p.x : x} y2={horizontal ? y : p.y} fill="none" />
            <line x1={tick.x1} y1={tick.y1} x2={tick.x2} y2={tick.y2} fill="none" />
            {label && mid && (
              <text
                x={horizontal ? mid.x : x - 22}
                y={horizontal ? y - 22 : mid.y}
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

export function RoomPlanView({
  room,
  cabinets,
  finishes,
  userId,
  onChange,
  onEditCabinet,
  onCreateCabinet,
  onRemoveCabinet,
  onResizeCabinet,
  onLayWorktops,
  onWorktopPrice,
  onSwapColor,
  onApplyClientChoices,
  onShowVariant,
  projectPriceEur,
  onUndo,
  onRedo,
  undoCount = 0,
  pricing,
  onWorkDaysChange,
}: {
  room: RoomPlan
  cabinets: CabinetInstance[]
  finishes: BoardFinish[]
  userId: string | null
  onChange: (room: RoomPlan) => void
  /** Opens the full cabinet form for this cabinet id. */
  onEditCabinet?: (cabinetId: string) => void
  /** Adds a cabinet drawn on the plan and stands it at the drawn spot. */
  onCreateCabinet?: (input: { typeId: string; params: Record<string, unknown> }, piece: Omit<RoomPiece, 'cabinetId'>) => void
  /** Removes a cabinet from the project list (and so from cutting and price). */
  onRemoveCabinet?: (cabinetId: string) => void
  /** A cabinet's new params and where the pieces of the room stand after that, as one step. */
  onResizeCabinet?: (cabinetId: string, params: Record<string, unknown>, pieces: RoomPiece[]) => void
  /** Lays, moves and takes away worktops. Not its own step when they only follow the cabinets. */
  onLayWorktops?: (plan: WorktopPlan, ownStep: boolean) => void
  /** Saves the worktop's price per metre in the settings. */
  onWorktopPrice?: (eurPerMeter: number) => void
  /** Puts one board colour in place of another across the whole project. */
  onSwapColor?: (from: string, to: string) => void
  /** Puts a client's choice from the shared room (colours and handle) on the whole project. */
  onApplyClientChoices?: (choices: ClientChoices) => void
  /** Puts a saved colour variant back on the project. */
  onShowVariant?: (variant: ColorVariant) => void
  /** The whole project's price, so a colour change shows what it costs. */
  projectPriceEur?: number | null
  /** Steps back one change. Missing when there is nothing to undo. */
  onUndo?: () => void
  /** Puts back a change that was undone. Missing when there is nothing to redo. */
  onRedo?: () => void
  /** How many steps can be undone, shown on the button. */
  undoCount?: number
  /** The workshop's prices, for a client link that shows a price. */
  pricing?: OwnerPricing | null
  /** Saves the days the workshop works on orders (for the offer's lead time). */
  onWorkDaysChange?: (workDays: number[]) => void
}) {
  const [pen, setPen] = useState<RoomOpeningKind | null>(null)
  const [selected, setSelected] = useState<string | null>(null)
  const [selectedOpening, setSelectedOpening] = useState<string | null>(null)
  const [pick, setPick] = useState('')
  const [note, setNote] = useState('')
  // Plan and 3D side by side, like PRO100. The 3D starts hidden: it keeps the computer busy while it is on.
  const [showPhoto, setShowPhoto] = useState(false)
  // Full-screen design mode: the same room and cabinets, laid out like a drawing program.
  const [studio, setStudio] = useState(false)
  // Arrow keys, Page Up/Down and Delete act on the selected cabinet. Filled in after each render.
  const studioKey = useRef<(event: KeyboardEvent) => void>(() => {})
  /** Room piece waiting for the «only the room, or the list too» answer. */
  const [confirmRemove, setConfirmRemove] = useState<string | null>(null)
  // The design view starts with the 3D alone; the plan beside it is there when asked for, and stays so.
  const [view, setViewNow] = useState<'2d' | 'both' | '3d'>(savedStudioView)
  const setView = (next: '2d' | 'both' | '3d') => {
    setViewNow(next)
    try {
      localStorage.setItem(STUDIO_VIEW_KEY, next)
    } catch {
      // not remembered, still used now
    }
  }
  // The design view keeps the whole screen for the room: the side panel shows only when asked for.
  // `pick` is about what is selected, so it goes away with the selection.
  const [panel, setPanel] = useState<'pick' | 'room' | 'colors' | null>(null)
  // The buttons are in two groups that open over the room, one at a time.
  const [menu, setMenu] = useState<'add' | 'view' | null>(null)
  // The strip of ready cabinets under the picture, and where the one being dragged would stand.
  const [stripOpen, setStripOpen] = useState(false)
  const [ghost, setGhost] = useState<Sketch | null>(null)
  const [ghostText, setGhostText] = useState('')
  // «Начертай шкаф»: a rectangle dragged on the plan, in room mm. `live` while the button is held.
  const [drawCabinet, setDrawCabinet] = useState(false)
  const [sketch, setSketch] = useState<(Sketch & { live: boolean }) | null>(null)
  // «Мести»: in the design view a drag moves a cabinet only while this is on, so looking round
  // a selected cabinet never shifts it by accident. Off when the view opens.
  const [moveOn, setMoveOn] = useState(false)
  // The 3D room's light: the ceiling lamp and day or night outside the window.
  const [lampOn, setLampOn] = useState(true)
  // A new quality builds the 3D room again from the start.
  const graphics = useGraphicsQuality()
  // The 3D room on screen, for its „Снимка“ button.
  const [roomStudio, setRoomStudio] = useState<RoomStudio | null>(null)
  const [copiedRoom, setCopiedRoom] = useState(false)
  /**
   * The whole design as text for Claude: the room, its cabinets, where the camera looks from, the
   * light and the graphics. Pasted into a chat, the same picture can be set up and looked at.
   */
  const copyRoomForClaude = async () => {
    // Uploaded photos are long; only that there is one matters.
    const photo = (value: string | undefined) => (value ? (value.startsWith('data:') ? '(снимка)' : value) : undefined)
    const data = {
      sketchcutRoom: 1,
      room: {
        ...room,
        wallImage: photo(room.wallImage),
        floorImage: photo(room.floorImage),
        ceilingImage: photo(room.ceilingImage),
        openings: room.openings?.map((opening) =>
          'image' in opening && typeof opening.image === 'string' ? { ...opening, image: photo(opening.image) } : opening,
        ),
        // The client's colour variants do not change the picture on screen.
        variants: undefined,
      },
      cabinets: cabinets.map((cabinet) => ({
        id: cabinet.id,
        name: cabinet.name,
        typeId: cabinet.typeId,
        quantity: cabinet.quantity,
        params: cabinet.params,
      })),
      finishes: finishes.map((finish) => ({ id: finish.id, name: finish.name, color: finish.color, image: photo(finish.image) })),
      view: roomStudio?.view() ?? null,
      lighting: { lamp: lampOn, night, blinds: blindsDown },
      walk,
      graphics,
      screen: { width: window.innerWidth, height: window.innerHeight, pixelRatio: window.devicePixelRatio },
    }
    const text = `3D проектиране от SketchCut:\n\`\`\`json\n${JSON.stringify(data)}\n\`\`\``
    let ok = false
    try {
      await navigator.clipboard.writeText(text)
      ok = true
    } catch {
      const area = document.createElement('textarea')
      area.value = text
      area.style.position = 'fixed'
      area.style.opacity = '0'
      document.body.appendChild(area)
      area.select()
      try {
        ok = document.execCommand('copy')
      } catch {
        // left as not copied
      }
      area.remove()
    }
    if (ok) {
      setCopiedRoom(true)
      window.setTimeout(() => setCopiedRoom(false), 2000)
    }
  }
  const [night, setNight] = useState(false)
  // The windows' venetian blinds: down (as in the photo of the room) or pulled up.
  const [blindsDown, setBlindsDown] = useState(true)
  // «Разходка»: walk round the 3D room as in a game (W A S D and the mouse, a thumb stick on a phone).
  const [walk, setWalk] = useState(false)
  const walkRef = useRef(walk)
  useEffect(() => {
    walkRef.current = walk
  }, [walk])
  // On a phone the room and the drawing fold to their titles.
  const roomFold = usePhoneFold('room')
  const drawingFold = usePhoneFold('drawing')
  // The plan's pointer handler is bound once; it reads these through refs.
  const moveOnRef = useRef(moveOn)
  const studioRef = useRef(studio)
  useEffect(() => {
    moveOnRef.current = moveOn
    studioRef.current = studio
  }, [moveOn, studio])
  // Escape drops the selection first; with nothing selected it closes the design view.
  const hasPick = Boolean(selected || selectedOpening)
  useEffect(() => {
    if (!studio) return
    const before = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (event: KeyboardEvent) => {
      // A cabinet form opened from here closes itself first.
      if (document.querySelector('[role="dialog"]')) return
      // Esc that only let the mouse go from walking does not also close the view.
      if (event.key === 'Escape' && (document.pointerLockElement || walkJustUnlocked())) return
      // While walking, the arrows walk; they do not move the selected cabinet.
      if (walkRef.current && event.key !== 'Escape' && !event.ctrlKey && !event.metaKey) return
      if (event.key === 'Escape') {
        if (menu) {
          setMenu(null)
          return
        }
        // A tool for windows, doors, sockets… stops first.
        if (pen) {
          setPen(null)
          return
        }
        if (walkRef.current) {
          setWalk(false)
          return
        }
        if (hasPick) {
          setSelected(null)
          setSelectedOpening(null)
          return
        }
        setStudio(false)
        setMoveOn(false)
        setWalk(false)
        return
      }
      studioKey.current(event)
    }
    // Capture phase: this runs before the form's own Escape handler removes the form.
    window.addEventListener('keydown', onKey, true)
    return () => {
      document.body.style.overflow = before
      window.removeEventListener('keydown', onKey, true)
    }
  }, [studio, hasPick, pen, menu])
  const svgRef = useRef<SVGSVGElement | null>(null)
  const planRef = useRef<HTMLDivElement | null>(null)
  const drag = useRef<{ id: string; ox: number; oy: number } | null>(null)
  const openingDrag = useRef<
    | { mode: 'move'; id: string; grab: number; span: number; height: number }
    | { mode: 'draw'; kind: RoomOpeningKind; wall: RoomWall; start: number; from: number; height: number; sill: number; depth: number; span: number }
    | null
  >(null)
  const penRef = useRef<RoomOpeningKind | null>(null)
  const stopDrag = useRef<(() => void) | null>(null)

  const byId = useMemo(() => new Map(cabinets.map((cabinet) => [cabinet.id, cabinet])), [cabinets])

  const placed = useMemo(() => {
    const rows: Placed[] = []
    for (const piece of room.pieces) {
      const cabinet = byId.get(piece.cabinetId)
      const outer = cabinet ? groupOuterSize(cabinet, cabinets) : null
      if (!cabinet || !outer) continue
      const box = pieceSpan(piece.turn, outer.w, outer.d)
      rows.push({
        piece,
        name: cabinet.name || 'Шкаф',
        w: box.w,
        d: box.d,
        h: outer.h + outer.feet,
        worktop: isWorktopType(cabinet.typeId),
      })
    }
    return rows
  }, [room.pieces, byId, cabinets])

  useEffect(() => {
    const live = new Set(cabinets.filter((cabinet) => groupOuterSize(cabinet, cabinets)).map((cabinet) => cabinet.id))
    const pieces = room.pieces.flatMap((piece) => {
      if (!live.has(piece.cabinetId)) return []
      const cabinet = byId.get(piece.cabinetId)
      const outer = cabinet ? groupOuterSize(cabinet, cabinets) : null
      if (!cabinet || !outer) return []
      return [clampPiece(room, piece, { w: outer.w, d: outer.d, h: outer.h + outer.feet }, groupSolidBlocks(cabinet, cabinets) ?? undefined)]
    })
    const same =
      pieces.length === room.pieces.length &&
      pieces.every((piece, index) => {
        const prev = room.pieces[index]
        return (
          !!prev &&
          prev.id === piece.id &&
          prev.x === piece.x &&
          prev.y === piece.y &&
          prev.lift === piece.lift &&
          prev.turn === piece.turn
        )
      })
    if (same) return
    onChange({ ...room, pieces })
  }, [byId, cabinets, room, onChange])

  const choices = cabinets.filter((cabinet) => groupOuterSize(cabinet, cabinets) && !isWorktopType(cabinet.typeId))

  const standing = useMemo(
    (): StandingCabinet[] =>
      placed.map((row) => {
        const cabinet = byId.get(row.piece.cabinetId)!
        const { id, x, y, lift, turn, cabinetId } = row.piece
        return { id, x, y, lift, turn, cabinetId, w: row.w, d: row.d, h: row.h, typeId: cabinet.typeId, params: cabinet.params }
      }),
    [placed, byId],
  )
  // The worktops follow their cabinets: moved, resized, added beside or taken away.
  const layRef = useRef(onLayWorktops)
  useEffect(() => {
    layRef.current = onLayWorktops
  }, [onLayWorktops])
  const followed = useRef('')
  useEffect(() => {
    const plan = planWorktops(room, standing, false, generateId)
    if (!plan) {
      followed.current = ''
      return
    }
    const timer = window.setTimeout(() => {
      // Asked for already and still not so: leave it, instead of asking for ever.
      const asked = JSON.stringify([plan.remove, plan.lay.map((item) => [item.cabinetId, item.params, item.piece.x, item.piece.y])])
      if (asked === followed.current) return
      followed.current = asked
      layRef.current?.(plan, false)
    }, 200)
    return () => window.clearTimeout(timer)
  }, [room, standing])
  /** What a cabinet can bump into: everything but the worktops, which move out of the way by themselves. */
  const solidOthers = (without?: string) => standing.filter((row) => row.id !== without && !isWorktopType(row.typeId))

  const setRoom = (next: RoomPlan) => {
    const clamped: RoomPlan = {
      ...next,
      pieces: next.pieces.flatMap((piece) => {
        const cabinet = byId.get(piece.cabinetId)
        const outer = cabinet ? groupOuterSize(cabinet, cabinets) : null
        if (!cabinet || !outer) return []
        return [clampPiece(next, piece, { w: outer.w, d: outer.d, h: outer.h + outer.feet }, groupSolidBlocks(cabinet, cabinets) ?? undefined)]
      }),
    }
    onChange(clamped)
  }

  const patchPiece = (id: string, patch: Partial<RoomPiece>) => {
    const current = placed.find((row) => row.piece.id === id)
    if (!current) return
    const next = { ...current.piece, ...patch }
    const cabinet = byId.get(next.cabinetId)
    const outer = cabinet ? groupOuterSize(cabinet, cabinets) : null
    if (!cabinet || !outer) return
    const seated = clampPiece(room, next, { w: outer.w, d: outer.d, h: outer.h + outer.feet }, groupSolidBlocks(cabinet, cabinets) ?? undefined, {
      x: current.piece.x,
      y: current.piece.y,
    })
    const box = pieceSpan(seated.turn, outer.w, outer.d)
    const wantedOut =
      next.x < -1 ||
      next.y < -1 ||
      next.x + box.w > room.width + 1 ||
      next.y + box.d > room.depth + 1
    const entered =
      seated.x < -1 ||
      seated.y < -1 ||
      seated.x + box.w > room.width + 1 ||
      seated.y + box.d > room.depth + 1
    // Two pieces clash only when they share floor area and height too: a wall cabinet can hang above a base one.
    const tall = outer.h + outer.feet
    const hit = placed.some(
      (row) =>
        row.piece.id !== id &&
        !isWorktopType(byId.get(row.piece.cabinetId)?.typeId ?? '') &&
        boxesOverlap({ x: seated.x, y: seated.y, w: box.w, d: box.d }, { x: row.piece.x, y: row.piece.y, w: row.w, d: row.d }) &&
        seated.lift < row.piece.lift + row.h &&
        row.piece.lift < seated.lift + tall,
    )
    if (hit) {
      setNote('Там вече има мебел.')
      return
    }
    setNote(
      wantedOut && !entered
        ? 'Шкафът не влиза в нишата. Частта, която опира в стената, трябва да се събере в отвора.'
        : '',
    )
    onChange({ ...room, pieces: room.pieces.map((piece) => (piece.id === id ? seated : piece)) })
  }

  /** A cabinet dragged by hand. On the plan each step starts where it stands, so it never goes through another. */
  const movePiece = (id: string, x: number, y: number, step = false) => {
    const row = standing.find((item) => item.id === id)
    if (!row) return
    if (isWorktopType(row.typeId)) {
      setNote('Плотът следва шкафовете под него. Мести шкафовете.')
      return
    }
    const others = solidOthers(id)
    // The 3D has already kept it clear and beside its neighbour: there it stays.
    const spot = step ? dragSpot(room, row, { x, y }, row, others) : isFree({ x, y }, row, others) ? { x, y } : settleSpot(room, { x, y }, row, others)
    if (spot) patchPiece(id, spot)
    else setNote('Там вече има мебел.')
  }

  /** The spot in the room under the finger, on the plan or in the 3D. */
  const roomPoint = (at: { x: number; y: number }) => {
    const box = planRef.current?.getBoundingClientRect()
    if (box && at.x >= box.left && at.x <= box.right && at.y >= box.top && at.y <= box.bottom) {
      const local = svgPoint({ clientX: at.x, clientY: at.y })
      const x = local.x - INNER_X
      const y = room.depth - (local.y - INNER_Y)
      const slack = 400
      if (x < -slack || y < -slack || x > room.width + slack || y > room.depth + slack) return null
      return { x: Math.max(0, Math.min(room.width, x)), y: Math.max(0, Math.min(room.depth, y)) }
    }
    return roomStudio?.floorUnder(at.x, at.y) ?? null
  }

  /** Where a cabinet from the strip goes: at the finger, or (tapped) beside the last one of its kind. */
  const spotFor = (cabinet: CabinetInstance, point: { x: number; y: number } | null) => {
    const outer = groupOuterSize(cabinet, cabinets)
    if (!outer) return null
    const size = { w: outer.w, d: outer.d, h: outer.h + outer.feet }
    if (size.h > room.height) return null
    const lift = defaultLift(cabinet.typeId, size.h, room.height)
    const others = solidOthers()
    if (point) {
      const drop = dropBox(room, point, size, lift)
      const at = settleSpot(room, drop.at, drop.box, others, Infinity)
      return at && { ...at, turn: drop.turn, lift, w: drop.box.w, d: drop.box.d }
    }
    const last = [...others].reverse().find((row) => row.typeId === cabinet.typeId)
    const turn = last?.turn ?? 0
    const span = pieceSpan(turn, size.w, size.d)
    const start = !last
      ? { x: 0, y: room.depth - span.d }
      : turn % 2 === 0
        ? { x: last.x + last.w, y: turn === 0 ? last.y + last.d - span.d : last.y }
        : { x: turn === 1 ? last.x + last.w - span.w : last.x, y: last.y + last.d }
    const at = settleSpot(room, start, { ...span, lift, h: size.h }, others, Infinity)
    return at && { ...at, turn, lift, w: span.w, d: span.d }
  }

  const putFromStrip = (item: StripItem, point: { x: number; y: number } | null) => {
    const spot = spotFor(item.cabinet, point)
    if (!spot) {
      setNote('Няма място за този шкаф в стаята.')
      return
    }
    const id = generateId()
    const piece = { id, x: Math.round(spot.x), y: Math.round(spot.y), lift: spot.lift, turn: spot.turn }
    if (item.waiting) onChange({ ...room, pieces: [...room.pieces, { ...piece, cabinetId: item.cabinet.id }] })
    else onCreateCabinet?.({ typeId: item.cabinet.typeId, params: structuredClone(item.cabinet.params) }, piece)
    setNote('')
    setSelected(id)
    setSelectedOpening(null)
    // It can be moved right away.
    setMoveOn(true)
    setPen(null)
    setDrawCabinet(false)
  }

  const stripItems = useMemo((): StripItem[] => {
    if (!stripOpen) return []
    const sizeText = (cabinet: CabinetInstance) => {
      const outer = groupOuterSize(cabinet, cabinets)
      return outer ? `${formatMm(outer.w)}×${formatMm(outer.h + outer.feet)}×${formatMm(outer.d)}` : ''
    }
    const own: StripItem[] = []
    const seen = new Set<string>()
    const rows = cabinets
      .map((cabinet, index) => ({
        cabinet,
        index,
        waiting: room.pieces.filter((piece) => piece.cabinetId === cabinet.id).length < cabinet.quantity,
      }))
      .filter(({ cabinet, waiting }) => !isWorktopType(cabinet.typeId) && groupOuterSize(cabinet, cabinets) && (waiting || !isCombinationType(cabinet.typeId)))
    // Those not in the room yet come first; the same cabinet twice is one picture.
    for (const { cabinet, index, waiting } of [...rows.filter((row) => row.waiting), ...rows.filter((row) => !row.waiting)]) {
      const like = JSON.stringify([cabinet.typeId, cabinet.params])
      if (!waiting && seen.has(like)) continue
      seen.add(like)
      own.push({ key: cabinet.id, name: `Ш${index + 1} · ${cabinet.name || 'Шкаф'}`, size: sizeText(cabinet), group: 'От проекта', cabinet, waiting })
    }
    const ready = cabinetPresets().map((preset): StripItem => {
      const cabinet: CabinetInstance = { id: `ready-${preset.id}`, typeId: preset.typeId, name: preset.name, quantity: 1, params: preset.params, partIds: [] }
      return { key: cabinet.id, name: preset.name, size: sizeText(cabinet), group: preset.group, cabinet }
    })
    return [...ready, ...own]
  }, [stripOpen, cabinets, room.pieces])

  /** Width, height or depth typed for the selected cabinet, or `held`: where it stands after a pull on one side. */
  const resizeSelected = (row: Placed, to: Partial<CabinetSizes>, held?: { x: number; y: number; lift: number }) => {
    const cabinet = byId.get(row.piece.cabinetId)
    if (!cabinet || !onResizeCabinet) return
    const result = resizeCabinet(cabinet.typeId, cabinet.params, to)
    if ('error' in result) {
      setNote(result.error)
      return
    }
    if (isWorktopType(cabinet.typeId)) {
      setNote('')
      onResizeCabinet(cabinet.id, result.params, room.pieces)
      return
    }
    const outer = cabinetOuterSize(cabinet.typeId, result.params)
    const size = { w: outer.w, d: outer.d, h: outer.h + outer.feet }
    // The same cabinet can stand in more than one place: all of them change.
    let list = solidOthers()
    let pieces = room.pieces
    for (const piece of room.pieces.filter((item) => item.cabinetId === cabinet.id)) {
      const now = list.find((item) => item.id === piece.id)
      if (!now) continue
      const pulled = piece.id === row.piece.id ? held : undefined
      const lift = pulled?.lift ?? Math.max(0, Math.min(now.lift, room.height - size.h))
      const spots = pulled ? new Map([[piece.id, { x: pulled.x, y: pulled.y }]]) : placeResized(room, { ...now, lift }, size, list.filter((item) => item.id !== piece.id))
      if (!spots) {
        setNote('Няма място за този размер: пречи стена или друг шкаф. Премести го и опитай пак.')
        return
      }
      const span = pieceSpan(piece.turn, size.w, size.d)
      list = list.map((item) => {
        const at = spots.get(item.id)
        if (!at) return item
        return item.id === piece.id ? { ...item, ...at, ...span, h: size.h, lift } : { ...item, ...at }
      })
      pieces = pieces.map((item) => {
        const at = spots.get(item.id)
        return at ? { ...item, x: Math.round(at.x), y: Math.round(at.y), ...(item.id === piece.id ? { lift } : {}) } : item
      })
    }
    setNote('')
    onResizeCabinet(cabinet.id, result.params, pieces)
  }

  /** What pulling one side of this cabinet by `by` mm makes of it. */
  const stretched = (row: Placed, side: Side, by: number) => {
    const cabinet = byId.get(row.piece.cabinetId)
    const box = standing.find((item) => item.id === row.piece.id)
    const sizes = cabinet && cabinetSizes(cabinet.typeId, cabinet.params)
    if (!cabinet || !box || !sizes) return null
    const pulled = stretchSide(room, box, side, by, solidOthers(row.piece.id))
    const key = sideSize(side, row.piece.turn)
    const to = { [key]: Math.round(sizes[key] + pulled.by) }
    const bad = pulled.by !== 0 && 'error' in resizeCabinet(cabinet.typeId, cabinet.params, to)
    const name = key === 'w' ? 'Ширина' : key === 'h' ? 'Височина' : 'Дълбочина'
    return { by: pulled.by, box: pulled.box, to, bad, text: `${name} ${to[key]}` }
  }
  const stretchDone = (row: Placed, side: Side, by: number) => {
    const next = stretched(row, side, by)
    if (next && next.by !== 0) resizeSelected(row, next.to, next.box)
  }
  /** The sides of the selected cabinet that can be pulled. */
  const stretchSides = (row: Placed): Side[] => {
    const cabinet = byId.get(row.piece.cabinetId)
    if (!cabinet || !onResizeCabinet || isWorktopType(cabinet.typeId) || !cabinetSizes(cabinet.typeId, cabinet.params)) return []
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
    return [...flat, 'top', ...(lift > 0 ? (['bottom'] as const) : [])]
  }

  const layWorktops = () => {
    if (!standing.some((row) => row.typeId === 'kitchen-base')) {
      setNote('Първо сложи долни кухненски шкафове. Плотът ляга върху тях.')
      return
    }
    const plan = planWorktops(room, standing, true, generateId)
    if (!plan) {
      setNote('Всички долни шкафове вече са с плот.')
      return
    }
    setNote('')
    onLayWorktops?.(plan, true)
    const fresh = plan.lay.find((item) => !item.cabinetId) ?? plan.lay[0]
    if (fresh) {
      setSelected(fresh.piece.id)
      setSelectedOpening(null)
      // Its thickness, colour and price are in the panel.
      setPanel('pick')
      if (window.innerWidth < 768) setStripOpen(false)
    }
  }

  const addPiece = () => {
    const cabinet = byId.get(pick)
    const outer = cabinet ? groupOuterSize(cabinet, cabinets) : null
    if (!cabinet || !outer) return
    const lift = defaultLift(cabinet.typeId, outer.h + outer.feet, room.height)
    const draft: RoomPiece = { id: generateId(), cabinetId: cabinet.id, x: 0, y: 0, lift, turn: 0 }
    const nicheRoom = openingsIn(room).some((opening) => {
      if (opening.kind !== 'niche') return false
      const along = opening.wall === 'left' || opening.wall === 'right' ? outer.d : outer.w
      const cross = opening.wall === 'left' || opening.wall === 'right' ? outer.w : outer.d
      const roomCross = opening.wall === 'left' || opening.wall === 'right' ? room.width : room.depth
      return along <= opening.span + 1 && outer.h + outer.feet <= opening.height + 1 && cross <= roomCross + opening.depth + 1
    })
    if ((outer.w > room.width || outer.d > room.depth || outer.h + outer.feet > room.height) && !nicheRoom) {
      setNote('Мебелът е по-голям от стаята.')
      return
    }
    const blocks = groupSolidBlocks(cabinet, cabinets) ?? undefined
    let seat = clampPiece(room, draft, { w: outer.w, d: outer.d, h: outer.h + outer.feet }, blocks)
    const step = 100
    let found = false
    for (let y = 0; y <= room.depth - outer.d && !found; y += step) {
      for (let x = 0; x <= room.width - outer.w && !found; x += step) {
        const trial = { ...seat, x, y }
        const blocked = placed.some((row) =>
          boxesOverlap({ x, y, w: outer.w, d: outer.d }, { x: row.piece.x, y: row.piece.y, w: row.w, d: row.d }),
        )
        if (!blocked) {
          seat = trial
          found = true
        }
      }
    }
    if (!found) {
      const height = outer.h + outer.feet
      for (const opening of openingsIn(room)) {
        if (opening.kind !== 'niche' || found) continue
        const side = opening.wall === 'left' || opening.wall === 'right'
        const alongSize = side ? outer.d : outer.w
        const along = opening.along + Math.max(0, Math.round((opening.span - Math.min(alongSize, opening.span)) / 2))
        const into = opening.depth
        const at =
          opening.wall === 'front'
            ? { x: along, y: -into }
            : opening.wall === 'back'
              ? { x: along, y: room.depth - outer.d + into }
              : opening.wall === 'left'
                ? { x: -into, y: along }
                : { x: room.width - outer.w + into, y: along }
        const trial = clampPiece(room, { ...draft, ...at }, { w: outer.w, d: outer.d, h: height }, blocks)
        const pushed =
          trial.x < -1 || trial.y < -1 || trial.x + outer.w > room.width + 1 || trial.y + outer.d > room.depth + 1
        if (!pushed) continue
        const blocked = placed.some((row) =>
          boxesOverlap({ x: trial.x, y: trial.y, w: outer.w, d: outer.d }, { x: row.piece.x, y: row.piece.y, w: row.w, d: row.d }),
        )
        if (!blocked) {
          seat = trial
          found = true
        }
      }
    }
    if (!found && placed.length > 0) {
      setNote('Няма свободно място на стъпка 100 мм. Премести нещо и опитай пак.')
      return
    }
    setNote('')
    setSelected(seat.id)
    setSelectedOpening(null)
    onChange({ ...room, pieces: [...room.pieces, seat] })
  }

  const planW = PAD_L + ROOM_WALL_MM * 2 + room.width + PAD_R
  const planH = PAD_T + ROOM_WALL_MM * 2 + room.depth + PAD_B
  const elevW = PAD_L + ROOM_WALL_MM * 2 + room.width + PAD_R
  const elevH = PAD_T + room.height + PAD_B

  const placedRef = useRef(placed)
  const roomRef = useRef(room)
  const moveRef = useRef(movePiece)
  const openings = openingsIn(room)
  const nichePast = { left: 0, right: 0, front: 0, back: 0 }
  for (const opening of openings) {
    if (opening.kind !== 'niche') continue
    nichePast[opening.wall] = Math.max(nichePast[opening.wall], opening.depth)
  }
  const planBleed = {
    l: Math.max(0, nichePast.left - PAD_L - ROOM_WALL_MM),
    r: Math.max(0, nichePast.right - PAD_R - ROOM_WALL_MM),
    t: Math.max(0, nichePast.back - PAD_T - ROOM_WALL_MM),
    b: Math.max(0, nichePast.front - PAD_B - ROOM_WALL_MM),
  }
  const planView = `-${planBleed.l} -${planBleed.t} ${planW + planBleed.l + planBleed.r} ${planH + planBleed.t + planBleed.b}`
  const openingsRef = useRef(openings)
  placedRef.current = placed
  roomRef.current = room
  moveRef.current = movePiece
  openingsRef.current = openings
  penRef.current = pen

  const patchOpening = (id: string, part: Partial<RoomOpening>) => {
    const current = roomRef.current
    onChange({
      ...current,
      openings: openingsIn(current).map((item) =>
        item.id === id ? clampOpening(current, { ...item, ...part }) : item,
      ),
    })
  }
  const patchOpeningRef = useRef(patchOpening)
  patchOpeningRef.current = patchOpening

  const commitOpenings = (list: RoomOpening[]) => {
    onChange({ ...roomRef.current, openings: list })
  }
  const commitRef = useRef(commitOpenings)
  commitRef.current = commitOpenings

  const removeOpening = (id: string) => {
    const current = roomRef.current
    onChange({ ...current, openings: openingsIn(current).filter((item) => item.id !== id) })
    setSelectedOpening((currentId) => (currentId === id ? null : currentId))
  }

  useEffect(() => {
    const plan = planRef.current
    if (!plan) return
    const keepFinger = (event: TouchEvent) => {
      if (drag.current || openingDrag.current) event.preventDefault()
    }
    plan.addEventListener('touchmove', keepFinger, { passive: false })
    return () => {
      plan.removeEventListener('touchmove', keepFinger)
      stopDrag.current?.()
    }
    // The plan box is a new element when the design mode opens or the view changes.
  }, [studio, view])

  const svgPoint = (event: { clientX: number; clientY: number }) => {
    const svg = svgRef.current
    if (!svg) return { x: 0, y: 0 }
    const pt = svg.createSVGPoint()
    pt.x = event.clientX
    pt.y = event.clientY
    const ctm = svg.getScreenCTM()
    if (!ctm) return { x: 0, y: 0 }
    const local = pt.matrixTransform(ctm.inverse())
    return { x: local.x, y: local.y }
  }

  /** Drag a rectangle on the plan. Sizes snap to 10 mm and stay inside the room. */
  const startSketch = (event: PointerEvent) => {
    event.preventDefault()
    const current = roomRef.current
    const snap = (value: number, max: number) => Math.max(0, Math.min(max, Math.round(value / 10) * 10))
    const toRoom = (at: { clientX: number; clientY: number }) => {
      const local = svgPoint(at)
      return { x: snap(local.x - INNER_X, current.width), y: snap(current.depth - (local.y - INNER_Y), current.depth) }
    }
    const boxOf = (a: { x: number; y: number }, b: { x: number; y: number }): Sketch => ({
      x: Math.min(a.x, b.x),
      y: Math.min(a.y, b.y),
      w: Math.abs(a.x - b.x),
      d: Math.abs(a.y - b.y),
    })
    const start = toRoom(event)
    setSketch({ ...boxOf(start, start), live: true })
    setSelected(null)
    setSelectedOpening(null)
    const move = (next: globalThis.PointerEvent) => setSketch({ ...boxOf(start, toRoom(next)), live: true })
    const up = (next: globalThis.PointerEvent) => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      const box = boxOf(start, toRoom(next))
      if (box.w < 100 || box.d < 100) {
        setSketch(null)
        setNote('Дръпни по-голям правоъгълник — поне 10 × 10 см.')
        return
      }
      setNote('')
      setSketch({ ...box, live: false })
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
  }

  /** Plan millimetres in one pixel of the screen. */
  const planUnit = () => {
    const scale = svgRef.current?.getScreenCTM()?.a ?? 0
    return scale > 0 ? 1 / scale : 5
  }
  /** Where the sides of a cabinet are gripped on the plan, seen from above. */
  const planGrips = (row: Placed) => {
    const x = INNER_X + row.piece.x
    const y = INNER_Y + (room.depth - row.piece.y - row.d)
    return stretchSides(row).flatMap((side): { side: Side; x: number; y: number }[] =>
      side === 'left'
        ? [{ side, x, y: y + row.d / 2 }]
        : side === 'right'
          ? [{ side, x: x + row.w, y: y + row.d / 2 }]
          : side === 'back'
            ? [{ side, x: x + row.w / 2, y }]
            : side === 'front'
              ? [{ side, x: x + row.w / 2, y: y + row.d }]
              : [],
    )
  }
  const startStretch = (event: PointerEvent, row: Placed, side: Side) => {
    event.preventDefault()
    stopDrag.current?.()
    const id = event.pointerId
    const from = svgPoint(event)
    let by = 0
    const move = (ev: globalThis.PointerEvent) => {
      if (ev.pointerId !== id) return
      const at = svgPoint(ev)
      const out = side === 'left' ? from.x - at.x : side === 'right' ? at.x - from.x : side === 'back' ? from.y - at.y : at.y - from.y
      const next = stretched(row, side, out)
      if (!next) return
      by = next.by
      setGhost({ x: next.box.x, y: next.box.y, w: next.box.w, d: next.box.d })
      setGhostText(next.text)
    }
    const stop = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', cancel)
      stopDrag.current = null
      setGhost(null)
      setGhostText('')
    }
    const up = (ev: globalThis.PointerEvent) => {
      if (ev.pointerId !== id) return
      stop()
      if (by !== 0) stretchDone(row, side, by)
    }
    const cancel = (ev: globalThis.PointerEvent) => {
      if (ev.pointerId === id) stop()
    }
    stopDrag.current = stop
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', cancel)
  }

  const createSketched = (typeId: string, size: { w: number; d: number; h: number }, turn: 0 | 1 | 2 | 3) => {
    if (!sketch || !onCreateCabinet) return
    const type = getCabinetType(typeId)
    if (!type) return
    const id = generateId()
    onCreateCabinet(
      { typeId, params: { ...structuredClone(type.defaultParams), width: size.w, depth: size.d, height: size.h } },
      { id, x: sketch.x, y: sketch.y, lift: defaultLift(typeId, size.h, room.height), turn },
    )
    setSketch(null)
    setDrawCabinet(false)
    setSelected(id)
  }

  const onPlanPointerDown = (event: PointerEvent) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return
    if (drawCabinet) {
      startSketch(event)
      return
    }
    const local = svgPoint(event)
    const depth = roomRef.current.depth
    const chosen = placedRef.current.find((item) => item.piece.id === selected)
    const reach = 18 * planUnit()
    const grip = studio && chosen ? planGrips(chosen).find((at) => Math.hypot(local.x - at.x, local.y - at.y) <= reach) : undefined
    if (chosen && grip) {
      startStretch(event, chosen, grip.side)
      return
    }
    const under = [...placedRef.current].reverse().filter((item) => {
      const sx = INNER_X + item.piece.x
      const sy = INNER_Y + (depth - item.piece.y - item.d)
      return local.x >= sx && local.x <= sx + item.w && local.y >= sy && local.y <= sy + item.d
    })
    // The cabinets lie under their worktop, yet they are what is picked and moved.
    const row = under.find((item) => !item.worktop) ?? under[0]
    const opening = row
      ? undefined
      : [...openingsRef.current].reverse().find((item) => {
          if (item.id === '__draft__') return false
          const box = openingRect(roomRef.current, item)
          const pad = 40
          return (
            local.x >= box.x - pad &&
            local.x <= box.x + box.w + pad &&
            local.y >= box.y - pad &&
            local.y <= box.y + box.h + pad
          )
        })
    const kind = !opening && !row ? penRef.current : null
    const spot = kind ? wallAt(local.x, local.y, roomRef.current.width, depth) : null
    const drawing = Boolean(kind && spot && spot.dist <= ROOM_WALL_MM + 160)
    if (!opening && !row && !drawing) {
      // A click on empty floor drops the selection.
      setSelected(null)
      setSelectedOpening(null)
      return
    }
    if (row && studioRef.current && !moveOnRef.current && !event.shiftKey) {
      // «Мести» is off: the click only selects the cabinet. Shift + drag moves it anyway.
      setSelected(row.piece.id)
      setSelectedOpening(null)
      return
    }
    event.preventDefault()
    stopDrag.current?.()
    const pointerId = event.pointerId
    const plan = event.currentTarget as Element
    try {
      plan.setPointerCapture(pointerId)
    } catch {
      // iPhone follows the finger through the window listeners below.
    }
    if (opening) {
      const along = pointerAlong(opening.wall, local.x, local.y, depth)
      openingDrag.current = {
        mode: 'move',
        id: opening.id,
        grab: along - opening.along,
        span: opening.span,
        height: opening.height,
      }
      drag.current = null
      setSelected(null)
      setSelectedOpening(opening.id)
    } else if (row) {
      const sx = INNER_X + row.piece.x
      const sy = INNER_Y + (depth - row.piece.y - row.d)
      drag.current = { id: row.piece.id, ox: local.x - sx, oy: local.y - sy }
      openingDrag.current = null
      setSelected(row.piece.id)
      setSelectedOpening(null)
    } else if (kind && spot && placedByClick(kind)) {
      // A socket, a switch or a radiator goes where the click is; holding on, it can be pulled along the wall.
      const along = pointerAlong(spot.wall, local.x, local.y, depth)
      const made = placeAt(roomRef.current, kind, spot.wall, along, null, generateId())
      commitRef.current([...openingsIn(roomRef.current).filter((item) => item.id !== '__draft__'), made])
      openingDrag.current = { mode: 'move', id: made.id, grab: along - made.along, span: made.span, height: made.height }
      drag.current = null
      setSelected(null)
      setSelectedOpening(made.id)
    } else if (kind && spot) {
      const along = pointerAlong(spot.wall, local.x, local.y, depth)
      const size = strokeOf(kind, roomRef.current.height)
      openingDrag.current = { mode: 'draw', kind, wall: spot.wall, start: along, from: along, span: 0, ...size }
      drag.current = null
      setSelected(null)
      setSelectedOpening(null)
    }
    const move = (ev: globalThis.PointerEvent) => {
      if (ev.pointerId !== pointerId) return
      const heldOpening = openingDrag.current
      if (heldOpening?.mode === 'draw') {
        const point = svgPoint(ev)
        const live = roomRef.current
        const along = pointerAlong(heldOpening.wall, point.x, point.y, live.depth)
        const span = Math.abs(along - heldOpening.start)
        heldOpening.span = span
        heldOpening.from = Math.min(along, heldOpening.start)
        const draft = clampOpening(live, {
          id: '__draft__',
          kind: heldOpening.kind,
          wall: heldOpening.wall,
          along: Math.min(along, heldOpening.start),
          span,
          height: heldOpening.height,
          sill: heldOpening.kind === 'door' ? 0 : heldOpening.sill,
          depth: heldOpening.depth,
        })
        const others = openingsIn(live).filter((item) => item.id !== '__draft__')
        commitRef.current([...others, draft])
        return
      }
      if (heldOpening?.mode === 'move') {
        const point = svgPoint(ev)
        const live = roomRef.current
        const wall = nearestWall(point.x, point.y, live.width, live.depth)
        const along = pointerAlong(wall, point.x, point.y, live.depth) - heldOpening.grab
        patchOpeningRef.current(heldOpening.id, {
          wall,
          along,
          span: heldOpening.span,
          height: heldOpening.height,
        })
        return
      }
      const held = drag.current
      if (!held) return
      const current = placedRef.current.find((item) => item.piece.id === held.id)
      if (!current) return
      const point = svgPoint(ev)
      const loose = {
        x: point.x - held.ox - INNER_X,
        y: roomRef.current.depth - (point.y - held.oy - INNER_Y) - current.d,
      }
      // Close to a bump's face, the cabinet is pulled onto it, as onto a wall. The walls and niches
      // are left to the usual fit, so a cabinet can still go into a niche.
      const { x, y } = pullToWallsAndBumps(roomRef.current, loose, { w: current.w, d: current.d }, current.piece.lift, current.h, 80, false, {
        x: current.piece.x,
        y: current.piece.y,
      })
      moveRef.current(held.id, x, y, true)
    }
    const up = (ev: globalThis.PointerEvent) => {
      if (ev.pointerId !== pointerId) return
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      const finished = openingDrag.current
      drag.current = null
      openingDrag.current = null
      stopDrag.current = null
      if (finished?.mode === 'draw' && finished.span > 0) {
        const live = roomRef.current
        const others = openingsIn(live).filter((item) => item.id !== '__draft__')
        if (finished.span < 180) {
          commitRef.current(others)
        } else {
          const id = generateId()
          const made = clampOpening(live, {
            id,
            kind: finished.kind,
            wall: finished.wall,
            along: finished.from,
            span: finished.span,
            height: finished.height,
            sill: finished.kind === 'door' ? 0 : finished.sill,
            depth: finished.depth,
          })
          commitRef.current([...others, made])
          setSelected(null)
          setSelectedOpening(id)
        }
      }
      const host = planRef.current
      if (host?.hasPointerCapture(pointerId)) {
        try {
          host.releasePointerCapture(pointerId)
        } catch {
          // The phone already dropped the pointer.
        }
      }
    }
    stopDrag.current = () => up(new PointerEvent('pointerup', { pointerId }))
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
  }

  const xStations = chainStations(
    placed.filter((row) => !row.worktop).map((row) => ({ a: row.piece.x, b: row.piece.x + row.w })),
    room.width,
  )
  const yStations = chainStations(
    placed.filter((row) => !row.worktop).map((row) => ({ a: row.piece.y, b: row.piece.y + row.d })),
    room.depth,
  )

  const roomFields = (
    <>
      <SizeField label="Широчина" value={room.width} onChange={(width) => setRoom({ ...room, width })} />
      <SizeField label="Дълбочина" value={room.depth} onChange={(depth) => setRoom({ ...room, depth })} />
      <SizeField label="Височина" value={room.height} onChange={(height) => setRoom({ ...room, height })} />
      <ColorField
        label="Под"
        value={room.floorColor}
        image={room.floorImage}
        swatches={FLOORS}
        allowPhoto
        onChange={(floorColor, floorImage) => onChange(withImage({ ...room, floorColor }, 'floorImage', floorImage))}
      />
      <ColorField
        label="Стени"
        value={room.wallColor}
        image={room.wallImage}
        swatches={WALLS}
        allowPhoto
        onChange={(wallColor, wallImage) => onChange(withImage({ ...room, wallColor }, 'wallImage', wallImage))}
      />
      <div>
        <Label>Перваз (на пода)</Label>
        <div className="mt-1">
          <DecorPicker
            label="Перваз"
            value={skirtingOf(room.skirting)}
            options={SKIRTINGS}
            onPick={(skirting) => onChange({ ...room, skirting })}
          />
        </div>
      </div>
      <ColorField
        label="Таван"
        value={room.ceilingColor ?? DEFAULT_CEILING}
        image={room.ceilingImage}
        swatches={CEILINGS}
        allowPhoto
        onChange={(ceilingColor, ceilingImage) => onChange(withImage({ ...room, ceilingColor }, 'ceilingImage', ceilingImage))}
      />
    </>
  )

  const cabinetPicker = (
    <select
      id="room-cabinet"
      aria-label="Мебел от проекта"
      className="mt-1 flex h-9 w-full rounded-md border border-[var(--color-input)] bg-[var(--color-background)] px-3 text-sm"
      value={pick}
      onChange={(event) => setPick(event.target.value)}
    >
      <option value="">Избери шкаф</option>
      {choices.map((cabinet, index) => (
        <option key={cabinet.id} value={cabinet.id}>
          Ш{index + 1} · {cabinet.name}
        </option>
      ))}
    </select>
  )

  /** A tool from the design view's menu starts on a clear picture. */
  const startTool = () => {
    setMenu(null)
    setPanel(null)
    setStripOpen(false)
    setWalk(false)
    setSelected(null)
    setSelectedOpening(null)
    setNote('')
  }

  const penButtons = (size?: 'sm') =>
    (
      [
        ['window', 'Прозорец'],
        ['door', 'Врата'],
        ['niche', 'Ниша'],
        ['bump', 'Издатина'],
        ['socket', 'Контакт'],
        ['socket2', 'Двоен контакт'],
        ['socket3', 'Троен контакт'],
        ['switch', 'Ключ'],
        ['radiator', 'Радиатор'],
      ] as const
    ).map(([kind, label]) => (
      <Button
        key={kind}
        type="button"
        size={size}
        variant={pen === kind ? 'default' : 'outline'}
        title={
          placedByClick(kind)
            ? 'Кликни на стената (на плана или в 3D), където да е. После го мести с Shift + дърпане.'
            : 'Дръпни по стената (на плана или в 3D) от къде до къде да е.'
        }
        onClick={() => {
          setPen((current) => (current === kind ? null : kind))
          setDrawCabinet(false)
          setSketch(null)
          if (studio) startTool()
        }}
      >
        {label}
      </Button>
    ))

  const selectedOnPlan = placed.find((row) => row.piece.id === selected)
  const picked = standing.find((row) => row.id === selected && !isWorktopType(row.typeId))
  // While a side is pulled the joints are those of the new size.
  const seams = picked ? seamsOf(ghost && ghostText ? { ...picked, ...ghost } : picked, solidOthers(picked.id)) : []
  const planBox = (fill: boolean) => (
    <div
      ref={planRef}
      className={`overflow-hidden rounded-md border border-neutral-300 bg-white ${fill ? 'h-full min-h-0' : ''} ${
        drawCabinet ? 'cursor-crosshair [&_g]:!cursor-crosshair' : ''
      }`}
      style={{ touchAction: 'none' }}
      onPointerDown={onPlanPointerDown}
    >
      <svg
        ref={svgRef}
        viewBox={planView}
        className={`${fill ? 'h-full' : 'h-auto'} w-full select-none`}
        role="img"
        aria-label="Нареждане в стаята, изглед отгоре"
        style={{ touchAction: 'none', WebkitUserSelect: 'none', WebkitTouchCallout: 'none' }}
      >
        <rect x={PAD_L} y={PAD_T} width={room.width + ROOM_WALL_MM * 2} height={room.depth + ROOM_WALL_MM * 2} fill={room.wallColor} stroke="#1e293b" strokeWidth={2} />
        <rect x={INNER_X} y={INNER_Y} width={room.width} height={room.depth} fill={room.floorColor} stroke="#1e293b" strokeWidth={2} />
        <OpeningMarks room={room} openings={openings} selectedId={selectedOpening} />
        <text x={INNER_X + room.width / 2} y={INNER_Y + room.depth + ROOM_WALL_MM + 70} fill="#1e293b" fontSize={64} textAnchor="middle">
          Отпред
        </text>
        {placed.filter((row) => !row.worktop).map((row) => {
          const sx = INNER_X + row.piece.x
          const sy = INNER_Y + (room.depth - row.piece.y - row.d)
          const on = row.piece.id === selected
          return (
            <g key={row.piece.id} style={{ cursor: 'grab' }}>
              <rect
                x={sx}
                y={sy}
                width={row.w}
                height={row.d}
                fill={on ? '#fff7ed' : '#ffffff'}
                fillOpacity={0.92}
                stroke={on ? '#c2410c' : '#1e293b'}
                strokeWidth={on ? 8 : 3}
              />
              <text pointerEvents="none" x={sx + row.w / 2} y={sy + row.d / 2 - 16} fill="#1e293b" fontSize={fitted(row.name, row.w - 20)} textAnchor="middle">
                {row.name}
              </text>
              <text pointerEvents="none" x={sx + row.w / 2} y={sy + row.d / 2 + 56} fill="#1e293b" fontSize={fitted(`${formatMm(row.w)} × ${formatMm(row.d)}`, row.w - 20)} textAnchor="middle">
                {formatMm(row.w)} × {formatMm(row.d)}
              </text>
              <FrontMark turn={row.piece.turn} x={sx} y={sy} w={row.w} h={row.d} />
            </g>
          )
        })}
        <WorktopMarks room={room} rows={placed} selectedId={selected} />
        {ghost && (
          <rect
            pointerEvents="none"
            x={INNER_X + ghost.x}
            y={INNER_Y + room.depth - ghost.y - ghost.d}
            width={ghost.w}
            height={ghost.d}
            fill="#fb923c"
            fillOpacity={0.35}
            stroke="#ea580c"
            strokeWidth={8}
          />
        )}
        {ghost && ghostText && (
          <text
            pointerEvents="none"
            x={INNER_X + ghost.x + ghost.w / 2}
            y={INNER_Y + room.depth - ghost.y - ghost.d / 2 + 30}
            fill="#1d4ed8"
            stroke="#ffffff"
            strokeWidth={24}
            paintOrder="stroke"
            fontSize={90}
            fontWeight={700}
            textAnchor="middle"
          >
            {ghostText}
          </text>
        )}
        {fill && !ghost && selectedOnPlan &&
          planGrips(selectedOnPlan).map((grip) => (
            <circle
              key={grip.side}
              cx={grip.x}
              cy={grip.y}
              r={planW / 75}
              fill="#2563eb"
              stroke="#ffffff"
              strokeWidth={planW / 300}
              style={{ cursor: grip.side === 'left' || grip.side === 'right' ? 'ew-resize' : 'ns-resize' }}
            />
          ))}
        {seams.map((seam) => (
          <g key={seam.id} pointerEvents="none">
            <rect
              x={INNER_X + seam.x - (seam.axis === 'x' ? 12 : 0)}
              y={INNER_Y + room.depth - seam.y - seam.d - (seam.axis === 'y' ? 12 : 0)}
              width={seam.axis === 'x' ? 24 : seam.w}
              height={seam.axis === 'y' ? 24 : seam.d}
              fill="#16a34a"
              fillOpacity={seam.axis === 'z' ? 0.3 : 1}
            />
            <text
              x={INNER_X + seam.x + seam.w / 2}
              y={INNER_Y + room.depth - seam.y - seam.d * 0.2}
              fill="#15803d"
              stroke="#ffffff"
              strokeWidth={24}
              paintOrder="stroke"
              fontSize={90}
              fontWeight={700}
              textAnchor="middle"
            >
              ✓ Слепени
            </text>
          </g>
        ))}
        {sketch && (
          <g pointerEvents="none">
            <rect
              x={INNER_X + sketch.x}
              y={INNER_Y + room.depth - sketch.y - sketch.d}
              width={Math.max(sketch.w, 1)}
              height={Math.max(sketch.d, 1)}
              fill="#fb923c"
              fillOpacity={0.25}
              stroke="#ea580c"
              strokeWidth={8}
              strokeDasharray="40 24"
            />
            {sketch.w >= 100 && sketch.d >= 100 && (
              <text
                x={INNER_X + sketch.x + sketch.w / 2}
                y={INNER_Y + room.depth - sketch.y - sketch.d / 2}
                fill="#9a3412"
                fontSize={fitted(`${formatMm(sketch.w)} × ${formatMm(sketch.d)}`, sketch.w - 20)}
                textAnchor="middle"
                dominantBaseline="middle"
              >
                {formatMm(sketch.w)} × {formatMm(sketch.d)}
              </text>
            )}
          </g>
        )}
      </svg>
    </div>
  )

  const stretch3d = (): RoomStretch | null => {
    const row = selected ? placed.find((item) => item.piece.id === selected) : undefined
    const box = row && standing.find((item) => item.id === row.piece.id)
    const sides = row ? stretchSides(row) : []
    if (!row || !box || sides.length === 0) return null
    const { id, x, y, w, d, lift, h, turn } = box
    return {
      box: { id, x, y, w, d, lift, h, turn },
      sides,
      limit: (side, by) => stretched(row, side, by) ?? { by: 0, box, text: '' },
      done: (side, by) => stretchDone(row, side, by),
    }
  }

  const photo = (heightClass: string, bare: boolean) => (
    <RoomPhoto
      key={graphics}
      room={room}
      cabinets={cabinets}
      finishes={finishes}
      onChange={onChange}
      pickedId={selected}
      onPick={(id) => {
        setSelected(id)
        if (id) setSelectedOpening(null)
      }}
      heightClass={heightClass}
      bare={bare}
      drawing={studio && drawCabinet}
      sketch={ghost ?? sketch}
      onSketch={(rect) => {
        if (rect.w < 100 || rect.d < 100) {
          setSketch(null)
          setNote('Дръпни по-голям правоъгълник по пода — поне 10 × 10 см.')
          return
        }
        setNote('')
        setSelected(null)
        setSelectedOpening(null)
        setSketch({ ...rect, live: false })
      }}
      onMovePiece={studio ? movePiece : undefined}
      stretch={studio && !walk ? stretch3d() : null}
      moveOn={moveOn}
      lighting={{ lamp: lampOn, night, blinds: blindsDown }}
      walk={studio && walk ? 'free' : false}
      openingTool={studio ? pen : undefined}
      selectedOpeningId={studio ? selectedOpening : undefined}
      onSelectOpening={
        studio
          ? (id) => {
              setSelectedOpening(id)
              if (id) setSelected(null)
            }
          : undefined
      }
      editOpenings={studio}
      keyFly={studio}
      onStudio={(next) => {
        setRoomStudio(next)
        // The design view starts with the whole room in sight, once the room is built.
        if (next && studio) window.setTimeout(() => next.showRoom(), 150)
      }}
      // In the design mode the button is under „Изглед“.
      photoButton={!studio}
    />
  )

  const selectedRow = selected ? (placed.find((row) => row.piece.id === selected) ?? null) : null
  const selectedCabinet = selectedRow ? (byId.get(selectedRow.piece.cabinetId) ?? null) : null
  // Delete asks first: off the room only, or out of the project too (list, cutting, price).
  const removeSelected = () => {
    if (!selected) return
    // A worktop is only in the room: it leaves the project with it.
    if (selectedCabinet && isWorktopType(selectedCabinet.typeId)) removeEverywhere(selected)
    else setConfirmRemove(selected)
  }
  const removeFromRoom = (pieceId: string) => {
    onChange({ ...room, pieces: room.pieces.filter((piece) => piece.id !== pieceId) })
    setSelected((current) => (current === pieceId ? null : current))
    setConfirmRemove(null)
  }
  const removeEverywhere = (pieceId: string) => {
    const piece = room.pieces.find((item) => item.id === pieceId)
    if (!piece || !onRemoveCabinet) return
    // Every place this cabinet stands goes with it.
    onChange({ ...room, pieces: room.pieces.filter((item) => item.cabinetId !== piece.cabinetId) })
    onRemoveCabinet(piece.cabinetId)
    setSelected(null)
    setConfirmRemove(null)
  }
  const confirmPiece = confirmRemove ? (room.pieces.find((piece) => piece.id === confirmRemove) ?? null) : null
  const confirmCabinet = confirmPiece ? byId.get(confirmPiece.cabinetId) : undefined
  const otherSpots = confirmPiece
    ? room.pieces.filter((piece) => piece.cabinetId === confirmPiece.cabinetId && piece.id !== confirmPiece.id).length
    : 0
  const removeDialog = (
    <Dialog open={!!confirmPiece} onOpenChange={(open) => !open && setConfirmRemove(null)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Изтриване на «{confirmCabinet?.name || 'шкаф'}»</DialogTitle>
          <DialogDescription>
            Да го махна само от стаята, или и от списъка с шкафове? Ако го махнеш и от списъка, излиза и от разкроя и от цената.
            {otherSpots > 0 &&
              ` Същият шкаф стои още на ${otherSpots} ${otherSpots === 1 ? 'място' : 'места'} в стаята — при триене от списъка и те изчезват.`}
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => setConfirmRemove(null)}>
            Отказ
          </Button>
          <Button type="button" variant="outline" onClick={() => confirmPiece && removeFromRoom(confirmPiece.id)}>
            Само от стаята
          </Button>
          {onRemoveCabinet && (
            <Button type="button" variant="destructive" onClick={() => confirmPiece && removeEverywhere(confirmPiece.id)}>
              И от списъка
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )

  useEffect(() => {
    studioKey.current = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (target && (target.isContentEditable || ['INPUT', 'SELECT', 'TEXTAREA'].includes(target.tagName))) return
      // Ctrl+Z steps back, Ctrl+Y or Ctrl+Shift+Z steps forward again.
      if (event.ctrlKey || event.metaKey) {
        // By the key's place, not its letter, so it also works with the Bulgarian keyboard on.
        const isZ = event.code === 'KeyZ'
        const isY = event.code === 'KeyY'
        if (isZ || isY) {
          event.preventDefault()
          if (isY || event.shiftKey) onRedo?.()
          else onUndo?.()
          return
        }
      }
      if (!selectedRow) {
        // Delete takes away the picked window, door, socket or switch.
        if (selectedOpening && (event.key === 'Delete' || event.key === 'Backspace')) {
          event.preventDefault()
          removeOpening(selectedOpening)
        }
        return
      }
      const step = event.shiftKey ? 100 : 10
      const { x, y, lift } = selectedRow.piece
      const moves: Record<string, Partial<RoomPiece>> = {
        ArrowLeft: { x: x - step },
        ArrowRight: { x: x + step },
        ArrowUp: { y: y + step },
        ArrowDown: { y: y - step },
        PageUp: { lift: lift + step },
        PageDown: { lift: Math.max(0, lift - step) },
      }
      const move = moves[event.key]
      if (move) {
        event.preventDefault()
        const row = standing.find((item) => item.id === selectedRow.piece.id)
        // Against another cabinet the arrow stops it right beside it.
        const side = row && !isWorktopType(row.typeId) && move.lift == null
        patchPiece(selectedRow.piece.id, side ? slideSpot(row, { x: move.x ?? x, y: move.y ?? y }, row, solidOthers(row.id)) : move)
        return
      }
      if (event.key === 'Delete' || event.key === 'Backspace') {
        event.preventDefault()
        removeSelected()
      }
    }
  })

  const pieceEditor = selectedRow && selectedCabinet && isWorktopType(selectedCabinet.typeId) ? (
    <WorktopEditor
      key={selectedCabinet.id}
      params={selectedCabinet.params}
      eurPerMeter={pricing?.hardware.worktopEurPerM ?? 0}
      onSize={(to) => resizeSelected(selectedRow, to)}
      onColor={(color) => onResizeCabinet?.(selectedCabinet.id, { ...selectedCabinet.params, color }, room.pieces)}
      onPrice={onWorktopPrice}
      onRemove={removeSelected}
    />
  ) : selected && (
    <PieceEditor
      sizes={selectedCabinet && onResizeCabinet ? cabinetSizes(selectedCabinet.typeId, selectedCabinet.params) : null}
      sizeNote={
        selectedCabinet
          ? [
              selectedCabinet.typeId === 'kitchen-base' ? 'Височината е без крачетата.' : '',
              selectedCabinet.typeId === 'bed' ? 'Височината на леглото е в „Редактирай шкафа“.' : '',
              selectedCabinet.quantity > 1 ? `Шкафът е в ${selectedCabinet.quantity} бр.: сменят се всички.` : '',
            ]
              .filter(Boolean)
              .join(' ')
          : ''
      }
      lockHeight={selectedCabinet?.typeId === 'bed'}
      onSize={(to) => selectedRow && resizeSelected(selectedRow, to)}
      row={selectedRow}
      roomWidth={room.width}
      roomDepth={room.depth}
      room={room}
      onPatch={(patch) => patchPiece(selected, patch)}
      onEdit={onEditCabinet}
      onRemove={removeSelected}
    />
  )

  const openingList = openings.some((opening) => opening.id !== '__draft__') && (
    <ul className="mt-3 space-y-2">
      {openings.filter((opening) => opening.id !== '__draft__').map((opening) => (
        <li key={opening.id} className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className={`inline-flex items-center gap-2 text-sm ${opening.id === selectedOpening ? 'font-semibold' : ''}`}
            onClick={() => {
              setSelected(null)
              setSelectedOpening(opening.id)
              setPanel('pick')
            }}
          >
            <span className="inline-block h-4 w-4 rounded border border-neutral-400" style={{ background: openingColor(opening) }} />
            {OPENING_NAME[opening.kind]} · {WALL_NAME[opening.wall]}
          </button>
          <Button type="button" size="sm" variant="ghost" onClick={() => removeOpening(opening.id)}>
            Изтрий
          </Button>
        </li>
      ))}
    </ul>
  )

  const openingEditor = selectedOpening && (
    <OpeningEditor
      opening={openings.find((opening) => opening.id === selectedOpening) ?? null}
      room={room}
      onPatch={(part) => patchOpening(selectedOpening, part)}
      onRemove={() => removeOpening(selectedOpening)}
    />
  )

  // The 3D room's light: the ceiling lamp, and day or night outside the window.
  const lightButtons = (
    <>
    <div className="flex overflow-hidden rounded-md border border-[var(--color-border)]" role="group" aria-label="Светлина">
      <button
        type="button"
        aria-pressed={lampOn}
        className={`flex items-center gap-1 px-2.5 py-1.5 text-sm ${
          lampOn ? 'bg-[var(--color-primary)] text-[var(--color-primary-foreground)]' : 'hover:bg-[var(--color-muted)]'
        }`}
        title="Лампата на тавана в средата на стаята"
        onClick={() => setLampOn((on) => !on)}
      >
        {lampOn ? <Lightbulb className="h-4 w-4" /> : <LightbulbOff className="h-4 w-4" />}
        {lampOn ? 'Лампа: вкл.' : 'Лампа: изкл.'}
      </button>
      <button
        type="button"
        aria-pressed={night}
        className="flex items-center gap-1 border-l border-[var(--color-border)] px-2.5 py-1.5 text-sm hover:bg-[var(--color-muted)]"
        title="Ден или нощ навън: светлината през прозореца"
        onClick={() => setNight((on) => !on)}
      >
        {night ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
        {night ? 'Нощ' : 'Ден'}
      </button>
      <button
        type="button"
        aria-pressed={blindsDown}
        className="flex items-center gap-1 border-l border-[var(--color-border)] px-2.5 py-1.5 text-sm hover:bg-[var(--color-muted)]"
        title="Щорите на всички прозорци: спуснати или вдигнати"
        onClick={() => setBlindsDown((down) => !down)}
      >
        <Blinds className="h-4 w-4" />
        {blindsDown ? 'Щори: долу' : 'Щори: горе'}
      </button>
    </div>
    {/* How hard the 3D works: a slow phone picks light graphics. */}
    <GraphicsQualityButton className="flex w-fit items-center gap-1 rounded-md border border-[var(--color-border)] px-2.5 py-1.5 text-sm whitespace-nowrap hover:bg-[var(--color-muted)]" />
    </>
  )

  if (studio) {
    const showPlan = view !== '3d'
    const show3d = view !== '2d'
    const onWorktop = isWorktopType(selectedCabinet?.typeId ?? '')
    const newCabinet = sketch && !sketch.live ? sketch : null
    const pickedOpening = openings.find((opening) => opening.id === selectedOpening) ?? null
    // What the side panel is about right now. Nothing: the room has the whole screen.
    const shown = newCabinet
      ? 'new'
      : panel === 'colors' && onSwapColor
        ? 'colors'
        : panel && selectedRow
          ? 'piece'
          : panel && pickedOpening
            ? 'opening'
            : panel === 'room'
              ? 'room'
              : null
    const closePanel = () => {
      setPanel(null)
      setSketch(null)
    }
    const openStrip = () => {
      startTool()
      setPen(null)
      setDrawCabinet(false)
      setSketch(null)
      setStripOpen(true)
      // Once the strip has taken its place, so the room fits in what is left.
      window.setTimeout(() => roomStudio?.showRoom(), 150)
    }
    const showDetails = () => {
      // On a phone the panel and the strip of cabinets take turns, so the room stays in sight.
      if (window.innerWidth < 768) setStripOpen(false)
      setPanel(panel ? null : 'pick')
    }
    const donePick = () => {
      setSelected(null)
      setSelectedOpening(null)
      setPen(null)
      setPanel(null)
    }
    const toolHint = newCabinet
      ? 'Избери какъв да е шкафът.'
      : drawCabinet
        ? 'Дръпни правоъгълник по пода: там ще е шкафът.'
        : pen
          ? placedByClick(pen)
            ? `${OPENING_NAME[pen]}: натисни стената. Задръж и дърпай, за да го нагласиш.`
            : pen === 'bump'
              ? 'Издатина: дръпни по стената от къде до къде да е.'
              : `${OPENING_NAME[pen]}: дръпни по стената от единия до другия ъгъл.`
          : ''
    const hint = (text: string, stopLabel: string, onStop: () => void) => (
      <>
        <p className="min-w-0 flex-1 px-2 text-sm">{text}</p>
        <Button type="button" size="sm" onClick={onStop}>
          {stopLabel}
        </Button>
      </>
    )
    return (
      <div
        className="fixed inset-0 z-40 flex flex-col pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] bg-[var(--color-background)] text-[var(--color-foreground)]"
        role="region"
        aria-label="Проектиране"
      >
        <div className="flex min-h-0 flex-1 flex-col md:flex-row">
          <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
          <main
            className={`grid min-h-0 min-w-0 flex-1 gap-1 p-1 ${
              showPlan && show3d ? 'grid-rows-2 md:grid-cols-2 md:grid-rows-1' : 'grid-cols-1'
            }`}
          >
            {showPlan && (
              <div className="relative min-h-0">
                {planBox(true)}
                {show3d && (
                  <button
                    type="button"
                    className="absolute top-2 right-2 z-10 flex items-center gap-1 rounded-md border border-neutral-300 bg-white px-2 py-1.5 text-sm font-medium text-neutral-900 shadow hover:bg-neutral-100"
                    title="Само 3D. Планът се връща от „Изглед“."
                    onClick={() => setView('3d')}
                  >
                    <X className="h-4 w-4" />
                    Скрий плана
                  </button>
                )}
              </div>
            )}
            {show3d && <div className="min-h-0">{photo('h-full', true)}</div>}
          </main>
          {note && (
            <div
              role="status"
              className="absolute inset-x-3 top-16 z-20 mx-auto flex max-w-md items-start gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-card)] px-3 py-2 text-sm shadow-lg"
            >
              <p className="min-w-0 flex-1">{note}</p>
              <button type="button" className="-m-1 rounded p-1 hover:bg-[var(--color-muted)]" aria-label="Скрий съобщението" onClick={() => setNote('')}>
                <X className="h-5 w-5" />
              </button>
            </div>
          )}
          {stripOpen && (
            <CabinetStrip
              items={stripItems}
              cabinets={cabinets}
              finishes={finishes}
              onClose={() => setStripOpen(false)}
              onTap={(item) => putFromStrip(item, null)}
              onDragOver={(item, at) => {
                const point = at && roomPoint(at)
                const spot = point && spotFor(item.cabinet, point)
                setGhost(spot ? { x: spot.x, y: spot.y, w: spot.w, d: spot.d } : null)
              }}
              onDrop={(item, at) => {
                const point = roomPoint(at)
                if (point) putFromStrip(item, point)
              }}
              actions={
                onLayWorktops && (
                  <Button type="button" size="sm" variant="outline" onClick={layWorktops}>
                    Сложи плот
                  </Button>
                )
              }
            />
          )}
          {menu && (
            <>
              {/* A tap on the room puts the menu away and touches nothing. */}
              <div className="absolute inset-0 z-20" aria-hidden onClick={() => setMenu(null)} />
              <section
                key={menu}
                data-sheet
                aria-label={menu === 'add' ? 'Добави' : 'Изглед'}
                className="absolute inset-x-0 bottom-0 z-30 max-h-[70%] overflow-y-auto rounded-t-xl border border-[var(--color-border)] bg-[var(--color-card)] px-3 pb-3 shadow-2xl md:inset-x-auto md:bottom-2 md:left-2 md:w-96 md:rounded-xl"
              >
                <SheetBar className="-mx-3 bg-[var(--color-card)] px-3 pt-1.5 pb-2" lineClassName="md:hidden" onClose={() => setMenu(null)}>
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-semibold">{menu === 'add' ? 'Добави' : 'Изглед'}</h3>
                    <button type="button" className="rounded p-1 hover:bg-[var(--color-muted)]" aria-label="Затвори менюто" onClick={() => setMenu(null)}>
                      <X className="h-5 w-5" />
                    </button>
                  </div>
                </SheetBar>
                {menu === 'add' ? (
                  <>
                    <div className="grid grid-cols-3 gap-2">
                      {onCreateCabinet && <MenuTile icon={LayoutGrid} label="Готови шкафове" onClick={openStrip} />}
                      {onLayWorktops && (
                        <MenuTile
                          icon={Ruler}
                          label="Сложи плот"
                          onClick={() => {
                            setMenu(null)
                            layWorktops()
                          }}
                        />
                      )}
                      {onCreateCabinet && (
                        <MenuTile
                          icon={SquareDashed}
                          label="Начертай шкаф"
                          onClick={() => {
                            startTool()
                            setPen(null)
                            setSketch(null)
                            setDrawCabinet(true)
                          }}
                        />
                      )}
                    </div>
                    <h4 className="mt-3 mb-1.5 text-xs font-medium text-[var(--color-muted-foreground)]">По стените</h4>
                    <div className="grid grid-cols-3 gap-2 [&>button]:h-10 [&>button]:px-1">{penButtons('sm')}</div>
                  </>
                ) : (
                  <div className="space-y-3">
                    <div className="flex overflow-hidden rounded-md border border-[var(--color-border)]" role="group" aria-label="Изглед">
                      {(
                        [
                          ['3d', '3D'],
                          ['2d', 'План'],
                          ['both', 'План + 3D'],
                        ] as const
                      ).map(([id, label]) => (
                        <button
                          key={id}
                          type="button"
                          aria-pressed={view === id}
                          className={`flex-1 px-3 py-2 text-sm ${
                            view === id ? 'bg-[var(--color-primary)] text-[var(--color-primary-foreground)]' : 'hover:bg-[var(--color-muted)]'
                          }`}
                          onClick={() => {
                            setView(id)
                            if (id === '2d') setWalk(false)
                          }}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                    {show3d && <div className="flex flex-wrap gap-2">{lightButtons}</div>}
                    <div className="grid grid-cols-3 gap-2">
                      {show3d && (
                        <MenuTile
                          icon={Footprints}
                          label="Разходка"
                          title="Движи камерата като в игра: W A S D натам, накъдето гледаш, E / Q нагоре и надолу, мишката гледа. На телефон — палецът отляво движи, пръстът отдясно гледа."
                          onClick={() => {
                            startTool()
                            setPen(null)
                            setMoveOn(false)
                            setDrawCabinet(false)
                            setSketch(null)
                            setWalk(true)
                          }}
                        />
                      )}
                      {show3d && (
                        <PhotoShotButton getStudio={() => roomStudio} className={MENU_TILE}>
                          <Camera className="h-5 w-5" />
                          Снимка
                        </PhotoShotButton>
                      )}
                      {show3d && (
                        <MenuTile
                          icon={ZoomIn}
                          label="Дръжка отблизо"
                          title="Приближава камерата до дръжка на шкаф; пак: до следващата"
                          onClick={() => {
                            setMenu(null)
                            roomStudio?.showPull()
                          }}
                        />
                      )}
                      <MenuTile
                        icon={ClipboardCopy}
                        label={copiedRoom ? 'Копирано' : 'Копирай за Claude'}
                        title="Копира стаята, шкафовете и откъде гледаш, за да го пратиш на Claude"
                        onClick={() => void copyRoomForClaude()}
                      />
                    </div>
                  </div>
                )}
              </section>
            </>
          )}
          </div>
          {shown && (
            <aside
              key={shown}
              data-sheet
              className="max-h-[45vh] w-full shrink-0 overflow-y-auto border-t border-[var(--color-border)] bg-[var(--color-card)] px-3 pb-3 md:max-h-none md:w-80 md:border-t-0 md:border-l"
              aria-label="Свойства"
            >
              <SheetBar className="-mx-3 mb-2 bg-[var(--color-card)] px-3 pt-1.5 pb-2" lineClassName="md:hidden" onClose={closePanel}>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="min-w-0 truncate text-base font-semibold">
                    {shown === 'new'
                      ? 'Нов шкаф'
                      : shown === 'piece'
                        ? selectedRow?.name
                        : shown === 'opening'
                          ? OPENING_NAME[pickedOpening?.kind ?? 'window']
                          : 'Стая'}
                  </h3>
                  <button type="button" className="rounded p-1 hover:bg-[var(--color-muted)]" aria-label="Затвори панела" onClick={closePanel}>
                    <X className="h-5 w-5" />
                  </button>
                </div>
              </SheetBar>
              {(shown === 'room' || shown === 'colors') && onSwapColor && (
                <div className="mb-3 flex overflow-hidden rounded-md border border-[var(--color-border)]" role="group" aria-label="Какво се настройва">
                  {(
                    [
                      ['room', 'Стаята'],
                      ['colors', 'Цветове на мебелите'],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={shown === id}
                      className={`flex-1 px-2 py-2 text-sm ${
                        shown === id ? 'bg-[var(--color-primary)] text-[var(--color-primary-foreground)]' : 'hover:bg-[var(--color-muted)]'
                      }`}
                      onClick={() => setPanel(id)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}
              {shown === 'new' && newCabinet ? (
                <NewCabinetPanel
                  key={`${newCabinet.x}:${newCabinet.y}:${newCabinet.w}:${newCabinet.d}`}
                  sketch={newCabinet}
                  room={room}
                  onCreate={createSketched}
                  onCancel={() => setSketch(null)}
                />
              ) : shown === 'colors' && onSwapColor ? (
                <ProjectColors cabinets={cabinets} finishes={finishes} priceEur={projectPriceEur ?? null} onSwap={onSwapColor} />
              ) : shown === 'piece' ? (
                pieceEditor
              ) : shown === 'opening' && pickedOpening ? (
                <OpeningFields opening={pickedOpening} room={room} onPatch={(part) => patchOpening(pickedOpening.id, part)} />
              ) : (
                <>
                  <div className="flex flex-wrap items-end gap-3">{roomFields}</div>
                  {openingList}
                </>
              )}
            </aside>
          )}
        </div>
        {/* The only bar: three groups, or what can be done with the thing that is selected. */}
        <nav
          aria-label="Инструменти"
          className="flex h-14 shrink-0 items-center gap-0.5 border-t border-[var(--color-border)] bg-[var(--color-card)] px-1 md:gap-1 md:px-2"
        >
          {walk ? (
            hint('Разходка из стаята', 'Спри', () => setWalk(false))
          ) : selectedRow ? (
            <>
              <BarButton icon={Check} label="Готово" onClick={donePick} />
              {!onWorktop && (
                <BarButton
                  icon={Move}
                  label="Мести"
                  on={moveOn}
                  title="Докато е пуснато, избраният шкаф се мести с дърпане. Иначе дърпането върти изгледа. Shift + дърпане мести винаги."
                  onClick={() => setMoveOn((on) => !on)}
                />
              )}
              <BarButton icon={Ruler} label="Размери" on={shown === 'piece'} onClick={showDetails} />
              {!onWorktop && (
                <BarButton icon={RotateCw} label="Завърти" onClick={() => patchPiece(selectedRow.piece.id, turnedPlacement(selectedRow))} />
              )}
              <BarButton icon={Trash2} label="Изтрий" onClick={removeSelected} />
            </>
          ) : selectedOpening ? (
            <>
              <BarButton icon={Check} label="Готово" onClick={donePick} />
              <BarButton icon={Ruler} label="Размери" on={shown === 'opening'} onClick={showDetails} />
              <BarButton icon={Trash2} label="Изтрий" onClick={() => removeOpening(selectedOpening)} />
            </>
          ) : toolHint ? (
            hint(toolHint, 'Откажи', () => {
              setPen(null)
              setDrawCabinet(false)
              setSketch(null)
            })
          ) : (
            <>
              <BarButton icon={Plus} label="Добави" on={menu === 'add'} onClick={() => setMenu(menu === 'add' ? null : 'add')} />
              <BarButton icon={Eye} label="Изглед" on={menu === 'view'} onClick={() => setMenu(menu === 'view' ? null : 'view')} />
              <BarButton
                icon={House}
                label="Стая"
                on={shown === 'room' || shown === 'colors'}
                onClick={() => {
                  setMenu(null)
                  setStripOpen(false)
                  setPanel(shown ? null : 'room')
                }}
              />
            </>
          )}
          <div className="ml-auto flex shrink-0 items-center" role="group" aria-label="История">
            <button
              type="button"
              className="flex h-11 min-w-9 items-center justify-center gap-0.5 rounded-md px-1.5 hover:bg-[var(--color-muted)] disabled:opacity-30 disabled:hover:bg-transparent"
              disabled={!onUndo}
              onClick={() => onUndo?.()}
              title="Върни последната промяна (Ctrl+Z)"
              aria-label={`Отмени${undoCount > 0 ? `, ${undoCount} стъпки` : ''}`}
            >
              <Undo2 className="h-5 w-5" />
            </button>
            <button
              type="button"
              className="flex h-11 min-w-9 items-center justify-center rounded-md px-1.5 hover:bg-[var(--color-muted)] disabled:opacity-30 disabled:hover:bg-transparent"
              disabled={!onRedo}
              onClick={() => onRedo?.()}
              title="Пусни пак върнатата промяна (Ctrl+Y)"
              aria-label="Повтори"
            >
              <Redo2 className="h-5 w-5" />
            </button>
          </div>
          {!hasPick && !walk && !toolHint && (
            <button
              type="button"
              className="flex h-11 w-10 shrink-0 items-center justify-center rounded-md border-l border-[var(--color-border)] hover:bg-[var(--color-muted)]"
              aria-label="Затвори проектирането"
              title="Затвори проектирането"
              onClick={() => {
                setStudio(false)
                setMoveOn(false)
                setMenu(null)
                setPanel(null)
              }}
            >
              <X className="h-6 w-6" />
            </button>
          )}
        </nav>
        {removeDialog}
      </div>
    )
  }

  return (
    <section className="rounded-lg border border-[var(--color-border)] bg-[var(--color-card)] p-4">
      <div className="flex flex-wrap items-center gap-3">
        <FoldTitle fold={roomFold}>Стая</FoldTitle>
        <Button type="button" onClick={() => setStudio(true)}>
          Проектиране на цял екран
        </Button>
      </div>
      <div className={roomFold.body}>
      <p className="mt-1 text-sm text-[var(--color-muted-foreground)]">
        Светлият размер. Натисни Прозорец, Врата или Ниша и дръпни по стената от къде до къде да е. Готовия отвор се хваща и се носи на друга стена. Изтрий го с бутона до името. Хвани мебела и го плъзни с мишката или с пръст. Ако частта, която опира в стената, се събира в нишата, бутни го. По-плитък шкаф отпред не пречи на по-дълбокия зад него. Оранжевата стрелка сочи челото — там са вратите. Избери мебела и натисни «Завърти», за да я обърнеш. 3D стаята гледа както този план: дясното е вдясно. Отдолу е чертежът: изглед отгоре и отпред, с вериги, които събират размера.
      </p>

      <div className="mt-3 flex flex-wrap items-end gap-3">{roomFields}</div>

      <div className="mt-3 flex flex-wrap items-end gap-2">
        <div className="min-w-[16rem] flex-1">
          <Label htmlFor="room-cabinet">Мебел от проекта</Label>
          {cabinetPicker}
        </div>
        <Button type="button" onClick={addPiece} disabled={!pick}>
          Сложи в стаята
        </Button>
        {penButtons()}
      </div>
      {note && <p className="mt-2 text-sm text-[var(--color-destructive)]">{note}</p>}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => setShowPhoto((on) => !on)}>
          {showPhoto ? 'Скрий 3D' : 'Покажи 3D'}
        </Button>
        {showPhoto && lightButtons}
        <p className="text-xs text-[var(--color-muted-foreground)]">
          Планът и 3D са едно и също: избереш ли шкаф на едното, светва и на другото.
        </p>
      </div>
      <div className={`mt-2 grid items-start gap-3 ${showPhoto ? 'xl:grid-cols-2' : ''}`}>
        {planBox(false)}
        {showPhoto && photo('h-[min(70vh,640px)]', false)}
      </div>

      {pieceEditor}
      {openingList}
      {openingEditor}
      {removeDialog}
      <div className="mt-6">
        <RoomLink
          room={room}
          cabinets={cabinets}
          finishes={finishes}
          userId={userId}
          pricing={pricing}
          onWorkDaysChange={onWorkDaysChange}
          onApplyChoices={onApplyClientChoices}
          onShowVariant={onShowVariant}
          onVariantsChange={(variants) => onChange({ ...room, variants })}
        />
      </div>

      </div>

      <FoldTitle fold={drawingFold} as="h3" className="mt-6 text-base font-semibold">
        Чертеж
      </FoldTitle>
      <div className={drawingFold.body}>
      <p className="mt-1 text-sm text-[var(--color-muted-foreground)]">
        Размери в мм. Веригата по всяка страна събира светлия размер. Отпред е долната страна на изгледа отгоре.
      </p>

      <div className="mt-3 grid gap-4 xl:grid-cols-2">
        <Drawing title="Изглед отгоре">
          <svg viewBox={planView} className="h-auto w-full bg-white">
            <rect x={PAD_L} y={PAD_T} width={room.width + ROOM_WALL_MM * 2} height={room.depth + ROOM_WALL_MM * 2} fill={room.wallColor} stroke="#1e293b" strokeWidth={2} />
            <rect x={INNER_X} y={INNER_Y} width={room.width} height={room.depth} fill={room.floorColor} stroke="#1e293b" strokeWidth={2} />
            <OpeningMarks room={room} openings={openings} />
            <text x={INNER_X + room.width / 2} y={INNER_Y + room.depth + ROOM_WALL_MM + 64} fill="#1e293b" fontSize={56} textAnchor="middle">
              Отпред
            </text>
            {placed.filter((row) => !row.worktop).map((row) => {
              const sx = INNER_X + row.piece.x
              const sy = INNER_Y + (room.depth - row.piece.y - row.d)
              return (
                <g key={row.piece.id}>
                  <rect x={sx} y={sy} width={row.w} height={row.d} fill="#ffffff" fillOpacity={0.88} stroke="#1e293b" strokeWidth={3} />
                  <text x={sx + row.w / 2} y={sy + row.d / 2} fill="#1e293b" fontSize={fitted(row.name, row.w - 16)} textAnchor="middle" dominantBaseline="middle">
                    {row.name}
                  </text>
                  <FrontMark turn={row.piece.turn} x={sx} y={sy} w={row.w} h={row.d} />
                </g>
              )
            })}
            <WorktopMarks room={room} rows={placed} />
            <DimRun
              x={0}
              y={INNER_Y + room.depth + ROOM_WALL_MM + 150}
              horizontal
              stations={xStations}
              along={(station) => ({ x: INNER_X + station, y: 0 })}
              from={(station) => ({ x: INNER_X + station, y: INNER_Y + room.depth })}
            />
            <DimRun
              x={0}
              y={INNER_Y + room.depth + ROOM_WALL_MM + 280}
              horizontal
              stations={[0, room.width]}
              along={(station) => ({ x: INNER_X + station, y: 0 })}
              from={(station) => ({ x: INNER_X + station, y: INNER_Y + room.depth })}
            />
            <DimRun
              x={PAD_L - 160}
              y={0}
              horizontal={false}
              stations={yStations}
              along={(station) => ({ x: 0, y: INNER_Y + room.depth - station })}
              from={(station) => ({ x: INNER_X, y: INNER_Y + room.depth - station })}
            />
            <DimRun
              x={PAD_L - 340}
              y={0}
              horizontal={false}
              stations={[0, room.depth]}
              along={(station) => ({ x: 0, y: INNER_Y + room.depth - station })}
              from={(station) => ({ x: INNER_X, y: INNER_Y + room.depth - station })}
            />
          </svg>
        </Drawing>

        <Drawing title="Изглед отпред">
          <svg viewBox={`-${planBleed.l} 0 ${elevW + planBleed.l + planBleed.r} ${elevH}`} className="h-auto w-full bg-white">
            <rect x={PAD_L} y={PAD_T} width={ROOM_WALL_MM} height={room.height} fill={room.wallColor} stroke="#1e293b" strokeWidth={2} />
            <rect x={INNER_X + room.width} y={PAD_T} width={ROOM_WALL_MM} height={room.height} fill={room.wallColor} stroke="#1e293b" strokeWidth={2} />
            <rect x={INNER_X} y={PAD_T} width={room.width} height={room.height} fill="#f8fafc" stroke="#1e293b" strokeWidth={2} />
            <rect x={INNER_X} y={PAD_T + room.height - 28} width={room.width} height={28} fill={room.floorColor} stroke="none" />
            {openings
              .filter((opening) => opening.wall === 'front' && opening.id !== '__draft__')
              .map((opening) => (
                <g key={opening.id}>
                  <rect
                    x={INNER_X + opening.along}
                    y={PAD_T + room.height - opening.sill - opening.height}
                    width={opening.span}
                    height={opening.height}
                    fill={openingColor(opening)}
                    stroke="#1e293b"
                    strokeWidth={2}
                  />
                  <OpeningLabel
                    x={INNER_X + opening.along}
                    y={PAD_T + room.height - opening.sill - opening.height}
                    w={opening.span}
                    h={opening.height}
                    label={OPENING_NAME[opening.kind]}
                  />
                </g>
              ))}
            {[...placed]
              .sort((a, b) => b.piece.y - a.piece.y)
              .map((row) => {
                const sx = INNER_X + row.piece.x
                const sy = PAD_T + room.height - row.piece.lift - row.h
                return (
                  <g key={row.piece.id}>
                    <rect x={sx} y={sy} width={row.w} height={row.h} fill="#ffffff" stroke="#1e293b" strokeWidth={3} />
                    <text x={sx + row.w / 2} y={sy + row.h / 2 - 10} fill="#1e293b" fontSize={fitted(row.name, row.w - 16)} textAnchor="middle">
                      {row.name}
                    </text>
                    <text
                      x={sx + row.w / 2}
                      y={sy + row.h / 2 + 58}
                      fill="#1e293b"
                      fontSize={fitted(`${formatMm(row.w)} × ${formatMm(row.h)}`, row.w - 16)}
                      textAnchor="middle"
                    >
                      {formatMm(row.w)} × {formatMm(row.h)}
                    </text>
                    {row.piece.lift > 0 && (
                      <text x={sx + row.w / 2} y={sy + row.h + 52} fill="#1e293b" fontSize={48} textAnchor="middle">
                        от пода {formatMm(row.piece.lift)}
                      </text>
                    )}
                  </g>
                )
              })}
            <DimRun
              x={0}
              y={PAD_T + room.height + 120}
              horizontal
              stations={xStations}
              along={(station) => ({ x: INNER_X + station, y: 0 })}
              from={(station) => ({ x: INNER_X + station, y: PAD_T + room.height })}
            />
            <DimRun
              x={0}
              y={PAD_T + room.height + 260}
              horizontal
              stations={[0, room.width]}
              along={(station) => ({ x: INNER_X + station, y: 0 })}
              from={(station) => ({ x: INNER_X + station, y: PAD_T + room.height })}
            />
            <DimRun
              x={PAD_L - 180}
              y={0}
              horizontal={false}
              stations={[0, room.height]}
              along={(station) => ({ x: 0, y: PAD_T + room.height - station })}
              from={(station) => ({ x: INNER_X, y: PAD_T + room.height - station })}
            />
          </svg>
        </Drawing>
      </div>
      </div>
    </section>
  )
}

function Drawing({ title, children }: { title: string; children: ReactNode }) {
  return (
    <figure className="rounded-md border border-neutral-300 bg-white p-2">
      <figcaption className="mb-1 text-sm font-medium text-neutral-800">{title}</figcaption>
      {children}
    </figure>
  )
}

function SizeField({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  return (
    <div className="w-28">
      <Label>{label}</Label>
      <DraftNumber className="mt-1" inputMode="numeric" value={value} onCommit={onChange} />
    </div>
  )
}

/** The room with a surface photo set, or taken off when the pick is a plain colour. */
function withImage(room: RoomPlan, key: 'wallImage' | 'floorImage' | 'ceilingImage', image: string | undefined): RoomPlan {
  const next = { ...room }
  if (image) next[key] = image
  else delete next[key]
  return next
}

function ColorField({
  label,
  value,
  image,
  swatches,
  allowPhoto = false,
  onChange,
}: {
  label: string
  value: string
  image?: string
  swatches: readonly { name: string; color: string }[]
  /** A photo (wallpaper, tiles, parquet) can be laid over the surface. */
  allowPhoto?: boolean
  onChange: (color: string, image?: string) => void
}) {
  return (
    <div>
      <Label>{label}</Label>
      <div className="mt-1">
        <RoomSwatchPicker
          label={label}
          value={value}
          image={image}
          swatches={swatches}
          allowPhoto={allowPhoto}
          onPick={(look) => onChange(look.color, look.image)}
        />
      </div>
    </div>
  )
}

const STUDIO_VIEW_KEY = 'sketchcut:studio-view'

function savedStudioView(): '2d' | 'both' | '3d' {
  try {
    const saved = localStorage.getItem(STUDIO_VIEW_KEY)
    if (saved === '2d' || saved === 'both') return saved
  } catch {
    // nothing remembered
  }
  return '3d'
}

const MENU_TILE =
  'flex h-16 flex-col items-center justify-center gap-1 rounded-md border border-[var(--color-border)] px-1 text-center text-xs leading-tight font-medium hover:bg-[var(--color-muted)] disabled:opacity-60'

/** One choice in the design view's menus. */
function MenuTile({ icon: Icon, label, title, onClick }: { icon: LucideIcon; label: string; title?: string; onClick: () => void }) {
  return (
    <button type="button" className={MENU_TILE} title={title} onClick={onClick}>
      <Icon className="h-5 w-5" />
      {label}
    </button>
  )
}

/** A button in the design view's bar: the picture above the word, so five of them fit on a phone. */
function BarButton({ icon: Icon, label, on, title, onClick }: { icon: LucideIcon; label: string; on?: boolean; title?: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      title={title}
      className={`flex h-12 max-w-24 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-md text-[11px] font-medium ${
        on ? 'bg-[var(--color-primary)] text-[var(--color-primary-foreground)]' : 'hover:bg-[var(--color-muted)]'
      }`}
      onClick={onClick}
    >
      <Icon className="h-5 w-5" />
      {label}
    </button>
  )
}

/** A worktop on the plan: only a dashed edge, so the cabinets under it stay in sight. */
function WorktopMarks({ room, rows, selectedId }: { room: RoomPlan; rows: Placed[]; selectedId?: string | null }) {
  return rows
    .filter((row) => row.worktop)
    .map((row) => {
      const on = row.piece.id === selectedId
      return (
        <rect
          key={row.piece.id}
          pointerEvents="none"
          x={INNER_X + row.piece.x}
          y={INNER_Y + (room.depth - row.piece.y - row.d)}
          width={row.w}
          height={row.d}
          fill="none"
          stroke={on ? '#c2410c' : '#1e293b'}
          strokeWidth={on ? 10 : 5}
          strokeDasharray="36 20"
        />
      )
    })
}

const FACING = ['към предната стена', 'към лявата стена', 'към задната стена', 'към дясната стена'] as const

/** A rectangle drawn on the plan, in room mm: x from the left wall, y from the front wall. */
type Sketch = { x: number; y: number; w: number; d: number }

/** The back goes to the nearest wall, so the doors face into the room. */
function facingFor(sketch: Sketch, room: { width: number; depth: number }): 0 | 1 | 2 | 3 {
  const gaps: [number, 0 | 1 | 2 | 3][] = [
    [room.depth - (sketch.y + sketch.d), 0],
    [room.width - (sketch.x + sketch.w), 1],
    [sketch.y, 2],
    [sketch.x, 3],
  ]
  gaps.sort((a, b) => a[0] - b[0])
  return gaps[0]![1]
}

function NewCabinetPanel({
  sketch,
  room,
  onCreate,
  onCancel,
}: {
  sketch: Sketch
  room: { width: number; depth: number }
  onCreate: (typeId: string, size: { w: number; d: number; h: number }, turn: 0 | 1 | 2 | 3) => void
  onCancel: () => void
}) {
  const [typeId, setTypeId] = useState(CABINET_TYPES[0]?.id ?? 'kitchen-base')
  const [turn, setTurn] = useState<0 | 1 | 2 | 3>(() => facingFor(sketch, room))
  // Along the doors is the width. A cabinet turned to a side wall has its width across the plan.
  const across = turn % 2 === 1
  const [w, setW] = useState(across ? sketch.d : sketch.w)
  const [d, setD] = useState(across ? sketch.w : sketch.d)
  const heightOf = (id: string) => {
    const value = Number(getCabinetType(id)?.defaultParams.height)
    return Number.isFinite(value) && value > 0 ? value : 720
  }
  const [h, setH] = useState(() => heightOf(typeId))
  const changeTurn = (next: 0 | 1 | 2 | 3) => {
    if (next % 2 !== turn % 2) {
      setW(d)
      setD(w)
    }
    setTurn(next)
  }
  return (
    <div className="mt-3 space-y-3">
      <p className="text-xs text-[var(--color-muted-foreground)]">
        Начерта {formatMm(sketch.w)} × {formatMm(sketch.d)} мм. Избери какъв да е шкафът. Размерите може да ги поправиш.
      </p>
      <div>
        <Label htmlFor="sketch-type">Вид</Label>
        <select
          id="sketch-type"
          className="mt-1 flex h-9 w-full rounded-md border border-[var(--color-input)] bg-[var(--color-background)] px-3 text-sm"
          value={typeId}
          onChange={(event) => {
            setTypeId(event.target.value)
            setH(heightOf(event.target.value))
          }}
        >
          {CABINET_TYPES.map((type) => (
            <option key={type.id} value={type.id}>
              {type.name}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-wrap gap-3">
        <div className="w-24">
          <Label>Ширина</Label>
          <DraftNumber className="mt-1" inputMode="numeric" value={w} onCommit={(n) => setW(Math.max(100, n))} />
        </div>
        <div className="w-24">
          <Label>Дълбочина</Label>
          <DraftNumber className="mt-1" inputMode="numeric" value={d} onCommit={(n) => setD(Math.max(100, n))} />
        </div>
        <div className="w-24">
          <Label>Височина</Label>
          <DraftNumber className="mt-1" inputMode="numeric" value={h} onCommit={(n) => setH(Math.max(100, n))} />
        </div>
      </div>
      <div>
        <Label htmlFor="sketch-facing">Челото сочи</Label>
        <select
          id="sketch-facing"
          className="mt-1 flex h-9 w-full rounded-md border border-[var(--color-input)] bg-[var(--color-background)] px-3 text-sm"
          value={turn}
          onChange={(event) => changeTurn(Number(event.target.value) as 0 | 1 | 2 | 3)}
        >
          {FACING.map((label, index) => (
            <option key={label} value={index}>
              {label}
            </option>
          ))}
        </select>
      </div>
      <div className="flex gap-2">
        <Button type="button" onClick={() => onCreate(typeId, { w, d, h }, turn)}>
          Създай шкафа
        </Button>
        <Button type="button" variant="outline" onClick={onCancel}>
          Отказ
        </Button>
      </div>
    </div>
  )
}

/** Next quarter turn, kept on the same spot on the floor. */
function turnedPlacement(row: Placed): Partial<RoomPiece> {
  const nextTurn = ((row.piece.turn + 1) % 4) as 0 | 1 | 2 | 3
  const nativeW = row.piece.turn % 2 === 1 ? row.d : row.w
  const nativeD = row.piece.turn % 2 === 1 ? row.w : row.d
  const after = pieceSpan(nextTurn, nativeW, nativeD)
  return {
    turn: nextTurn,
    x: row.piece.x + row.w / 2 - after.w / 2,
    y: row.piece.y + row.d / 2 - after.d / 2,
  }
}

function FrontMark({ turn, x, y, w, h }: { turn: 0 | 1 | 2 | 3; x: number; y: number; w: number; h: number }) {
  const edge =
    turn === 0
      ? { x1: x, y1: y + h, x2: x + w, y2: y + h, nx: 0, ny: 1 }
      : turn === 1
        ? { x1: x, y1: y, x2: x, y2: y + h, nx: -1, ny: 0 }
        : turn === 2
          ? { x1: x, y1: y, x2: x + w, y2: y, nx: 0, ny: -1 }
          : { x1: x + w, y1: y, x2: x + w, y2: y + h, nx: 1, ny: 0 }
  const len = Math.hypot(edge.x2 - edge.x1, edge.y2 - edge.y1)
  const midX = (edge.x1 + edge.x2) / 2
  const midY = (edge.y1 + edge.y2) / 2
  const reach = Math.min(240, Math.max(110, Math.min(w, h) * 0.45))
  const head = Math.min(len * 0.7, 380)
  const px = -edge.ny
  const py = edge.nx
  const tipX = midX + edge.nx * reach
  const tipY = midY + edge.ny * reach
  const baseX = midX - edge.nx * reach * 0.2
  const baseY = midY - edge.ny * reach * 0.2
  const half = head / 2
  return (
    <g aria-hidden pointerEvents="none">
      <line
        x1={edge.x1}
        y1={edge.y1}
        x2={edge.x2}
        y2={edge.y2}
        stroke="#c2410c"
        strokeWidth={Math.max(42, Math.min(w, h) * 0.1)}
        strokeLinecap="butt"
      />
      <polygon
        points={`${tipX},${tipY} ${baseX + px * half},${baseY + py * half} ${baseX - px * half},${baseY - py * half}`}
        fill="#c2410c"
      />
      {len > 560 && (
        <text
          x={midX + edge.nx * (reach + 90)}
          y={midY + edge.ny * (reach + 90)}
          fill="#c2410c"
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

/** One size with − and + beside it: 10 mm at a time, or typed. */
function StepSize({ label, value, disabled, onChange }: { label: string; value: number; disabled?: boolean; onChange: (value: number) => void }) {
  const button = 'h-9 w-10 shrink-0 rounded-md border border-[var(--color-input)] text-lg leading-none hover:bg-[var(--color-muted)] disabled:opacity-40'
  return (
    <div>
      <Label>{label}</Label>
      <div className="mt-1 flex items-center gap-1">
        <button type="button" className={button} disabled={disabled} aria-label={`${label}: с 10 мм по-малко`} onClick={() => onChange(value - 10)}>
          −
        </button>
        <DraftNumber className="w-20 text-center" aria-label={label} inputMode="numeric" disabled={disabled} value={value} onCommit={onChange} />
        <button type="button" className={button} disabled={disabled} aria-label={`${label}: с 10 мм повече`} onClick={() => onChange(value + 10)}>
          +
        </button>
      </div>
    </div>
  )
}

/** The worktop: its length comes from the cabinets under it. */
function WorktopEditor({
  params,
  eurPerMeter,
  onSize,
  onColor,
  onPrice,
  onRemove,
}: {
  params: Record<string, unknown>
  eurPerMeter: number
  onSize: (to: Partial<CabinetSizes>) => void
  onColor: (color: string) => void
  onPrice?: (eurPerMeter: number) => void
  onRemove: () => void
}) {
  const top = parseWorktopParams(params)
  return (
    <div className="mt-3 flex flex-wrap items-end gap-3 rounded-md border border-orange-500/60 bg-orange-500/5 p-3">
      <p className="w-full text-sm font-medium">
        Кухненски плот · {formatMm(top.width)} × {formatMm(top.depth)} × {formatMm(top.height)} мм
      </p>
      <p className="w-full text-xs text-[var(--color-muted-foreground)]">Дължината идва от шкафовете отдолу. Местиш ли ги, плотът тръгва с тях.</p>
      <StepSize label="Дълбочина" value={top.depth} onChange={(d) => onSize({ d })} />
      <div className="w-24">
        <Label>Дебелина</Label>
        <DraftNumber className="mt-1" aria-label="Дебелина" inputMode="numeric" value={top.height} onCommit={(h) => onSize({ h })} />
      </div>
      {onPrice && (
        <div className="w-32">
          <Label>Цена (€/метър)</Label>
          <DraftNumber className="mt-1" aria-label="Цена на метър" value={eurPerMeter || ''} onCommit={(n) => onPrice(Math.max(0, n))} />
        </div>
      )}
      <p
        className={`w-full rounded px-2 py-1 text-sm font-medium ${
          eurPerMeter > 0 ? 'bg-[var(--color-muted)]' : 'bg-amber-400/25 text-amber-800 dark:text-amber-200'
        }`}
      >
        {eurPerMeter > 0
          ? `${formatMm(top.width / 1000)} м × ${formatEur(eurPerMeter)} = ${formatEur((top.width / 1000) * eurPerMeter)}`
          : 'Плотът още е без цена и не влиза в сметката. Напиши колко струва метърът.'}
      </p>
      <div className="w-full">
        <Label>Цвят</Label>
        <div className="mt-1 flex flex-wrap gap-2">
          {WORKTOP_COLORS.map((item) => (
            <button
              key={item.color}
              type="button"
              title={item.name}
              aria-label={item.name}
              aria-pressed={top.color === item.color}
              className={`h-9 w-9 rounded-md border-2 ${top.color === item.color ? 'border-orange-500' : 'border-[var(--color-border)]'}`}
              style={{ background: item.color }}
              onClick={() => onColor(item.color)}
            />
          ))}
        </div>
      </div>
      <Button type="button" variant="ghost" onClick={onRemove}>
        Махни плота
      </Button>
    </div>
  )
}

function PieceEditor({
  row,
  sizes,
  sizeNote,
  lockHeight,
  onSize,
  roomWidth,
  roomDepth,
  room,
  onPatch,
  onEdit,
  onRemove,
}: {
  row: Placed | null
  /** The cabinet's own sizes, to change them here. Null: only in its form. */
  sizes: CabinetSizes | null
  sizeNote: string
  lockHeight?: boolean
  onSize: (to: Partial<CabinetSizes>) => void
  roomWidth: number
  roomDepth: number
  /** For the bumps: a bump behind the cabinet counts as the wall. */
  room: RoomPlan
  onPatch: (patch: Partial<RoomPiece>) => void
  onEdit?: (cabinetId: string) => void
  onRemove: () => void
}) {
  const [step, setStep] = useState(50)
  if (!row) return null
  const nudge = (patch: Partial<RoomPiece>) => onPatch(patch)
  const { x, y, lift } = row.piece
  // The back of the cabinet: turn 0 has it toward the back wall, then right, front, left.
  const wallGap = [roomDepth - (y + row.d), roomWidth - (x + row.w), y, x][row.piece.turn] ?? 0
  // A bump behind the back is wall too, when it is nearer than the wall.
  let bumpGap: number | null = null
  let behindWhat = 'издатината'
  for (const b of bumpsAt(room, lift, row.h)) {
    const besideX = x < b.x1 - 1 && x + row.w > b.x0 + 1
    const besideY = y < b.y1 - 1 && y + row.d > b.y0 + 1
    const turn = row.piece.turn
    const g =
      turn === 0 && besideX && b.y0 >= y + row.d - 1
        ? b.y0 - (y + row.d)
        : turn === 1 && besideY && b.x0 >= x + row.w - 1
          ? b.x0 - (x + row.w)
          : turn === 2 && besideX && b.y1 <= y + 1
            ? y - b.y1
            : turn === 3 && besideY && b.x1 <= x + 1
              ? x - b.x1
              : null
    if (g != null && (bumpGap == null || g < bumpGap)) {
      bumpGap = g
      behindWhat = b.radiator ? 'радиатора' : 'издатината'
    }
  }
  const toBump = bumpGap != null && bumpGap < wallGap
  const backGap = Math.round(toBump && bumpGap != null ? bumpGap : wallGap)
  const lim = pieceLimits(room, { x, y }, { w: row.w, d: row.d }, lift, row.h)
  const gapField = (label: string, value: number, commit: (n: number) => void) => (
    <div className="w-28">
      <Label>{label}</Label>
      <DraftNumber className="mt-1" inputMode="numeric" value={Math.round(value)} onCommit={commit} />
    </div>
  )
  const field = (label: string, value: number, key: 'x' | 'y' | 'lift') => (
    <div className="w-28">
      <Label>{label}</Label>
      <DraftNumber className="mt-1" inputMode="numeric" value={value} onCommit={(n) => onPatch({ [key]: n })} />
    </div>
  )
  return (
    <div className="mt-3 flex flex-wrap items-end gap-3 rounded-md border border-orange-500/60 bg-orange-500/5 p-3">
      <div className="flex w-full flex-wrap items-center gap-2">
        <p className="text-sm font-medium">
          {row.name} · {formatMm(row.w)} × {formatMm(row.d)} × {formatMm(row.h)} мм. Челото сочи {FACING[row.piece.turn]}
        </p>
        <p
          className={`w-full rounded px-2 py-1 text-sm font-medium ${
            backGap === 0 ? 'bg-emerald-600/15 text-emerald-700' : 'bg-[var(--color-muted)] text-[var(--color-muted-foreground)]'
          }`}
        >
          {backGap === 0
            ? toBump
              ? `✓ Гърбът е до ${behindWhat}`
              : '✓ Гърбът е до стената'
            : backGap > 0
              ? `Гърбът е на ${formatMm(backGap)} мм от ${toBump ? behindWhat : 'стената'}`
              : `Гърбът е влязъл ${formatMm(-backGap)} мм в нишата`}
        </p>
        {onEdit && (
          <Button type="button" size="sm" onClick={() => onEdit(row.piece.cabinetId)}>
            Редактирай шкафа
          </Button>
        )}
      </div>
      {sizes && (
        <div className="flex w-full flex-wrap gap-3">
          <StepSize label="Ширина" value={sizes.w} onChange={(w) => onSize({ w })} />
          <StepSize label="Височина" value={sizes.h} disabled={lockHeight} onChange={(h) => onSize({ h })} />
          <StepSize label="Дълбочина" value={sizes.d} onChange={(d) => onSize({ d })} />
          {sizeNote && <p className="w-full text-xs text-[var(--color-muted-foreground)]">{sizeNote}</p>}
        </div>
      )}
      {/* Each side from the wall, or from a bump that stands between (a bump is wall too). Type 18
          for a gap the drawers need to open beside it. */}
      {gapField(lim.leftBump ? `От ${lim.leftWhat} вляво` : 'От лявата стена', x - lim.left, (n) => onPatch({ x: lim.left + n }))}
      {gapField(lim.rightBump ? `От ${lim.rightWhat} вдясно` : 'От дясната стена', lim.right - x - row.w, (n) => onPatch({ x: lim.right - row.w - n }))}
      {gapField(lim.frontBump ? `От ${lim.frontWhat} отпред` : 'От предната стена', y - lim.front, (n) => onPatch({ y: lim.front + n }))}
      {gapField(lim.backBump ? `От ${lim.backWhat} отзад` : 'От задната стена', lim.back - y - row.d, (n) => onPatch({ y: lim.back - row.d - n }))}
      {field('От пода', row.piece.lift, 'lift')}
      <div className="w-full">
        <div className="flex flex-wrap items-center gap-2">
          <Label htmlFor={`nudge-${row.piece.id}`}>Мести с</Label>
          <select
            id={`nudge-${row.piece.id}`}
            className="h-8 rounded-md border border-[var(--color-input)] bg-[var(--color-background)] px-2 text-sm"
            value={step}
            onChange={(event) => setStep(Number(event.target.value))}
          >
            {[10, 50, 100, 500].map((value) => (
              <option key={value} value={value}>
                {value} мм
              </option>
            ))}
          </select>
        </div>
        <div className="mt-2 grid grid-cols-3 gap-1" role="group" aria-label="Мести шкафа">
          <Button type="button" size="sm" variant="outline" onClick={() => nudge({ lift: lift + step })}>
            Нагоре
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={() => nudge({ y: y + step })}>
            Назад
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={() => nudge({ lift: Math.max(0, lift - step) })}>
            Надолу
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={() => nudge({ x: x - step })}>
            Наляво
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={() => nudge({ y: y - step })}>
            Напред
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={() => nudge({ x: x + step })}>
            Надясно
          </Button>
        </div>
        <p className="mt-1 text-[11px] text-[var(--color-muted-foreground)]">
          В «Проектиране»: стрелките местят с 10 мм (със Shift — 100), Page Up/Down вдигат и свалят, Delete трие. С пуснато «Мести» хващаш шкаф и го влачиш по плана или по пода в 3D; иначе дърпането само върти изгледа. Esc или клик на празно маха избора.
        </p>
      </div>
      <Button type="button" variant="outline" onClick={() => onPatch(turnedPlacement(row))}>
        Завърти
      </Button>
      <Button type="button" variant="ghost" onClick={onRemove}>
        Изтрий
      </Button>
    </div>
  )
}

function OpeningMarks({
  room,
  openings,
  selectedId,
}: {
  room: { width: number; depth: number }
  openings: RoomOpening[]
  selectedId?: string | null
}) {
  return (
    <>
      {openings.map((opening) => {
        const box = openingRect(room, opening)
        const on = opening.id === selectedId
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
              stroke={on ? '#c2410c' : '#1e293b'}
              strokeWidth={on ? 8 : 3}
            />
            <OpeningLabel x={box.x} y={box.y} w={box.w} h={box.h} label={label} />
          </g>
        )
      })}
    </>
  )
}

function OpeningEditor({
  opening,
  room,
  onPatch,
  onRemove,
}: {
  opening: RoomOpening | null
  room: RoomPlan
  onPatch: (part: Partial<RoomOpening>) => void
  onRemove: () => void
}) {
  if (!opening) return null
  // Measured from a bump when one stands between it and the wall end.
  const lim = wallLimits(room, opening, openingsIn(room))
  const field = (label: string, value: number, key: 'span' | 'height' | 'sill' | 'along' | 'depth') => (
    <div className="w-28">
      <Label>{label}</Label>
      <DraftNumber className="mt-1" inputMode="numeric" value={value} onCommit={(n) => onPatch({ [key]: n })} />
    </div>
  )
  return (
    <div className="mt-3 flex flex-wrap items-end gap-3">
      <p className="w-full text-sm font-medium">
        {OPENING_NAME[opening.kind]} · {WALL_NAME[opening.wall]}
      </p>
      <div className="flex w-full flex-wrap gap-2">
        {(['front', 'back', 'left', 'right'] as RoomWall[]).map((wall) => (
          <Button
            key={wall}
            type="button"
            size="sm"
            variant={opening.wall === wall ? 'default' : 'outline'}
            onClick={() => onPatch({ wall })}
          >
            {WALL_NAME[wall]}
          </Button>
        ))}
      </div>
      <ColorField
        label="Цвят"
        value={openingColor(opening)}
        image={opening.image}
        swatches={swatchesFor(opening.kind)}
        allowPhoto={opening.kind === 'bump'}
        onChange={(color, image) => onPatch({ color, image })}
      />
      {(opening.kind === 'window' || opening.kind === 'door') && (
        <div>
          <Label>{opening.kind === 'window' ? 'Рамка и перваз' : 'Рамка'}</Label>
          <div className="mt-1">
            <WindowFramePicker value={windowFrame(opening)} onPick={(frame) => onPatch({ frame })} />
          </div>
          {opening.kind === 'door' && (
            <>
              <label className="mt-2 flex items-center gap-2 text-sm">
                <input type="checkbox" checked={opening.terrace === true} onChange={(event) => onPatch({ terrace: event.target.checked })} />
                Към тераса (стъклена)
              </label>
              <div className="mt-2 flex items-center gap-1 text-sm">
                <span className="mr-1">Дръжка:</span>
                {(['left', 'right'] as const).map((side) => (
                  <Button
                    key={side}
                    type="button"
                    size="sm"
                    variant={(opening.handle ?? 'right') === side ? 'default' : 'outline'}
                    onClick={() => onPatch({ handle: side })}
                  >
                    {side === 'left' ? 'отляво' : 'отдясно'}
                  </Button>
                ))}
              </div>
            </>
          )}
          {opening.kind === 'window' && (
            <>
              <div className="mt-2 flex items-center gap-1 text-sm">
                <span className="mr-1">Крила:</span>
                {([1, 2] as const).map((n) => (
                  <Button key={n} type="button" size="sm" variant={sashCount(opening) === n ? 'default' : 'outline'} onClick={() => onPatch({ sashes: n })}>
                    {n === 1 ? 'единичен' : 'двоен'}
                  </Button>
                ))}
              </div>
              <div className="mt-2 flex items-center gap-1 text-sm">
                <span className="mr-1">Дръжка:</span>
                {(['left', 'right'] as const).map((side) => (
                  <Button
                    key={side}
                    type="button"
                    size="sm"
                    variant={(opening.handle ?? 'right') === side ? 'default' : 'outline'}
                    onClick={() => onPatch({ handle: side })}
                  >
                    {side === 'left' ? 'отляво' : 'отдясно'}
                  </Button>
                ))}
              </div>
            </>
          )}
          {(opening.kind === 'window' || opening.terrace === true) && (
            <label className="mt-2 flex items-center gap-2 text-sm">
              <input type="checkbox" checked={opening.blinds !== false} onChange={(event) => onPatch({ blinds: event.target.checked })} />
              Щори
            </label>
          )}
        </div>
      )}
      {opening.image && (
        <div className="w-28">
          <Label>Шарката през (мм)</Label>
          <DraftNumber className="mt-1" inputMode="numeric" value={opening.imageSize ?? 1000} onCommit={(n) => onPatch({ imageSize: n })} />
        </div>
      )}
      {!isFixture(opening.kind) && field('Широчина', opening.span, 'span')}
      {!isFixture(opening.kind) && field('Височина', opening.height, 'height')}
      {opening.kind !== 'door' && field('От пода', opening.sill, 'sill')}
      <div className="w-28">
        <Label>{limitStartLabel(opening.wall, lim.startBump)}</Label>
        <DraftNumber className="mt-1" inputMode="numeric" value={opening.along - lim.start} onCommit={(n) => onPatch({ along: lim.start + n })} />
      </div>
      <div className="w-28">
        <Label>{limitEndLabel(opening.wall, lim.endBump)}</Label>
        <DraftNumber
          className="mt-1"
          inputMode="numeric"
          value={lim.end - opening.along - opening.span}
          onCommit={(n) => onPatch({ along: lim.end - opening.span - n })}
        />
      </div>
      {opening.kind === 'niche' && field('Дълбочина', opening.depth, 'depth')}
      {opening.kind === 'bump' && field('Колко излиза', opening.depth, 'depth')}
      <Button type="button" variant="ghost" onClick={onRemove}>
        Изтрий
      </Button>
    </div>
  )
}
