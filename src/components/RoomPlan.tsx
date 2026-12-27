import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { FoldTitle } from '@/components/PhoneFold'
import { usePhoneFold } from '@/lib/phone-fold'
import { AlignEndHorizontal, Blinds, Camera, Check, ClipboardCopy, BrickWall, Columns3, CookingPot, Droplets, Eye, Footprints, House, LayoutGrid, Lightbulb, LightbulbOff, Minus, Moon, Move, Palette, PanelLeft, Plus, Redo2, RotateCw, Ruler, SquareDashed, Sun, Trash2, Undo2, X, ZoomIn, type LucideIcon } from 'lucide-react'
import { GraphicsQualityButton } from '@/components/GraphicsQualityButton'
import { PhotoShotButton } from '@/components/PhotoShot'
import type { RoomSlide, RoomStretch, RoomStudio } from '@/lib/view3d/room-photo'
import { useGraphicsQuality } from '@/lib/view3d/quality'
import { walkJustUnlocked } from '@/lib/view3d/walk'
import { Button } from '@/components/ui/button'
import { SheetBar } from '@/components/ui/sheet-bar'
import { ProjectColors } from '@/components/ProjectColors'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { DraftNumber } from '@/components/DraftNumber'
import { clampKitchenSize, DEFAULT_HARDWARE_SETTINGS, kitchenSizes, type HardwareSettings, type KitchenSizes, type WorktopBilling } from '@/lib/settings'
import { CabinetStrip, type StripItem } from '@/components/CabinetStrip'
import { kitchenPartOf, type KitchenPart } from '@/lib/kitchen-part'
import { EvenDoors } from '@/components/EvenDoors'
import { evenRows, type EvenResult, type EvenRow } from '@/lib/even-doors'
import { cabinetOuterSize, COMBINATION_TYPE, groupOuterSize, groupSolidBlocks, isCombinationType } from '@/lib/cabinets/compose'
import { CABINET_TYPES, formatEur, getCabinetType } from '@/lib/cabinets'
import { cabinetPresets } from '@/lib/cabinets/presets'
import { builtInHoodHole, hoodDrop, KITCHEN_WALL_TYPE_ID, parseKitchenWallParams, wallBottomHole, type KitchenWallParams } from '@/lib/cabinets/kitchen-wall'
import { DEFAULT_ASSEMBLY_TIME_SETTINGS } from '@/lib/assembly-time'
import { cabinetSizes, resizeCabinet, type CabinetSizes } from '@/lib/cabinets/resize'
import { KickEditor, KickRow } from '@/components/KickPicker'
import { SplashStockNote, WholePrice, WorktopPrice, WorktopStockNote } from '@/components/WorktopColors'
import { changeFiller, fillersOf, planFillers } from '@/lib/room-filler'
import { fillerBoard, FILLER_LIMITS_MM, FILLER_WIDTHS_MM, isFillerType, parseFillerParams, type FillerSide } from '@/lib/cabinets/filler'
import { followsCabinets, isKickType, parseKickParams, type KickParams } from '@/lib/cabinets/kick'
import { planKicks } from '@/lib/room-kick'
import { ductHood, firstPipe, layDuct, pipeFromLeft, pipeStart, planDuct, wallPipe, wallsAround, type DuctPlan } from '@/lib/room-duct'
import { isRoomMadeType } from '@/lib/cabinets/dishwasher'
import { ApplianceChoice } from '@/components/ApplianceChoice'
import { appliancePlaces } from '@/lib/cabinets/appliances'
import { FRIDGE_LOOKS, FRIDGE_SIDE_BY_SIDE_MM, FRIDGE_WIDTHS_MM, isFridgeType, parseFridgeParams, type FridgeLook } from '@/lib/cabinets/fridge'
import { DISHWASHER_WIDTHS_MM, dishwasherLegsMm, dishwasherOpening, isDishwasherType, parseDishwasherParams, parseEndLeg } from '@/lib/cabinets/dishwasher'
import { planEndLegs } from '@/lib/end-legs'
import { frontDoorOverhang } from '@/lib/cabinets/types'
import { LedTone } from '@/components/LedTone'
import type { MirrorHalo } from '@/lib/cabinets/mirror'
import { planLed, planLedPower, roomLed } from '@/lib/room-led'
import { hoodDepthOf, hoodSeat, leadingHood, planHoodDepth, planHoodSeat, type HoodSeen } from '@/lib/hood-seat'
import { DEFAULT_WORKTOP_PARAMS, isWorktopType, DEFAULT_WORKTOP_COLOR, parseWorktopParams, splashLength, splashThickness, STRIP_NAMES, stripLengths, worktopCosts, type WorktopParams } from '@/lib/cabinets/worktop'
import { itemFront, itemName, itemSize, SINK_COLORS, sinkBowl, type WorktopHob, type WorktopItem, type WorktopSink } from '@/lib/cabinets/worktop-items'
import { backOnWall } from '@/lib/splash'
import { itemWarnings, movedItem, placeItem } from '@/lib/worktop-place'
import { ColorRow } from '@/components/KitchenColors'
import { PLAIN_BOARD, type ColorStart } from '@/lib/project-colors'
import { columnBox, columnOf, dragSpot, dropBox, isFree, placeResized, seamsOf, seatColumn, slideSpot, settleSpot, sideSize, stretchSide, type Side } from '@/lib/room-place'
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
  FIXTURE_SIZE,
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
  /** A plinth: under the cabinets, not drawn on the plan. */
  kick?: boolean
  /** Its length, depth and what is built into it. */
  top?: WorktopParams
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
  onWorktopBilling,
  onSplashPrice,
  onWaterStripPrice,
  onLedProfilePrice,
  onKitchenSizes,
  onSwapColor,
  onSetFinish,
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
  onCreateCabinet?: (
    input: { typeId: string; params: Record<string, unknown> },
    piece: Omit<RoomPiece, 'cabinetId'>,
    /** The cabinets standing on it, when it is a column. */
    more?: { input: { typeId: string; params: Record<string, unknown> }; piece: Omit<RoomPiece, 'cabinetId'> }[],
  ) => void
  /** Removes a cabinet from the project list (and so from cutting and price). */
  onRemoveCabinet?: (cabinetId: string) => void
  /** A cabinet's new params and where the pieces of the room stand after that, as one step. */
  onResizeCabinet?: (
    cabinetId: string,
    params: Record<string, unknown>,
    pieces: RoomPiece[],
    /** The other cabinets of its column, changed with it. */
    more?: { cabinetId: string; params: Record<string, unknown> }[],
    /** It only follows the step before, so it is undone with it. */
    follows?: boolean,
  ) => void
  /** Lays, moves and takes away worktops. Not its own step when they only follow the cabinets. */
  onLayWorktops?: (plan: WorktopPlan, ownStep: boolean) => void
  /** Saves the worktop's price per metre in the settings. */
  onWorktopPrice?: (eurPerMeter: number) => void
  /** The same for the splashback. */
  onSplashPrice?: (eurPerMeter: number) => void
  /** The same for the water strip. */
  onWaterStripPrice?: (eurPerMeter: number) => void
  /** Saves the price of the channel the LED strip lies in. */
  onLedProfilePrice?: (eurPerMeter: number) => void
  /** Saves how big the ready kitchen cabinets are made and how high they hang. */
  onKitchenSizes?: (sizes: Partial<KitchenSizes>) => void
  /** Puts one board colour in place of another across the whole project. */
  onSwapColor?: (from: string, to: string, start: ColorStart) => void
  /** Saves how a worktop and a splashback are priced: whole or only the part, and his own prices. */
  onWorktopBilling?: (patch: Partial<WorktopBilling>) => void
  /** Gives these cabinets a colour: all of the board parts, only the carcass or only the fronts; or a worktop its own. */
  onSetFinish?: (cabinetIds: string[], part: 'all' | 'carcass' | 'front' | 'worktop' | 'splash', finishId: string) => void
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
  const [panel, setPanel] = useState<'pick' | 'room' | 'colors' | 'sizes' | 'even' | 'led' | null>(null)
  // The buttons are in two groups that open over the room, one at a time.
  const [menu, setMenu] = useState<'add' | 'view' | null>(null)
  // The strip of ready cabinets under the picture, and where the one being dragged would stand.
  const [stripOpen, setStripOpen] = useState(false)
  /** The part of the strip looked at last: it opens on it again. */
  const [stripGroup, setStripGroup] = useState('')
  /** Whose colours are changed: the whole kitchen's, or only the upper or the lower cabinets'. */
  const [colorPart, setColorPart] = useState<'all' | KitchenPart>('all')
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
  const [ledOn, setLedOn] = useState(true)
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
      lighting: { lamp: lampOn, night, blinds: blindsDown, led: ledOn },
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
        kick: isKickType(cabinet.typeId),
        ...(isWorktopType(cabinet.typeId) ? { top: parseWorktopParams(cabinet.params) } : {}),
      })
    }
    return rows
  }, [room.pieces, byId, cabinets])

  useEffect(() => {
    const live = new Set(cabinets.filter((cabinet) => groupOuterSize(cabinet, cabinets)).map((cabinet) => cabinet.id))
    const clamped = room.pieces.flatMap((piece) => {
      if (!live.has(piece.cabinetId)) return []
      const cabinet = byId.get(piece.cabinetId)
      const outer = cabinet ? groupOuterSize(cabinet, cabinets) : null
      if (!cabinet || !outer) return []
      return [clampPiece(room, piece, { w: outer.w, d: outer.d, h: outer.h + outer.feet }, groupSolidBlocks(cabinet, cabinets) ?? undefined)]
    })
    const gone = new Set(room.pieces.filter((piece) => !clamped.some((item) => item.id === piece.id)).map((piece) => piece.id))
    // A cabinet changed in its form: what stands on it goes up or down with it.
    const pieces = seatPieces(withoutPieces(clamped, gone), (piece) => {
      const outer = groupOuterSize(byId.get(piece.cabinetId)!, cabinets)!
      return { w: outer.w, d: outer.d, h: outer.h + outer.feet }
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

  const choices = cabinets.filter((cabinet) => groupOuterSize(cabinet, cabinets) && !followsCabinets(cabinet.typeId) && !isFillerType(cabinet.typeId))

  const standing = useMemo(
    (): StandingCabinet[] =>
      placed.map((row) => {
        const cabinet = byId.get(row.piece.cabinetId)!
        const { id, x, y, lift, turn, cabinetId, on } = row.piece
        return { id, x, y, lift, turn, cabinetId, ...(on ? { on } : {}), w: row.w, d: row.d, h: row.h, typeId: cabinet.typeId, params: cabinet.params }
      }),
    [placed, byId],
  )
  const nameOfCabinet = useCallback((id: string) => `Ш${cabinets.findIndex((cabinet) => cabinet.id === id) + 1}`, [cabinets])
  // The worktops follow their cabinets: moved, resized, added beside or taken away.
  const layRef = useRef(onLayWorktops)
  const legRef = useRef(onResizeCabinet)
  useEffect(() => {
    layRef.current = onLayWorktops
    legRef.current = onResizeCabinet
  }, [onLayWorktops, onResizeCabinet])
  const followed = useRef('')
  const fillersAsked = useRef('')
  const legsAsked = useRef('')
  const hoodAsked = useRef('')
  const depthAsked = useRef('')
  const ledAsked = useRef('')
  const hoodSeen = useRef<HoodSeen>(new Map())
  const kicksAsked = useRef('')
  const ductAsked = useRef('')
  const splashMm = (pricing?.hardware ?? DEFAULT_HARDWARE_SETTINGS).kitchenSplashMm
  useEffect(() => {
    // First the legs beside a dishwasher: the worktop ends at them, so it is laid after that.
    const legs = planEndLegs(room, standing.filter((row) => !followsCabinets(row.typeId)))
    const legsKey = legs ? JSON.stringify([legs.cabinetId, legs.params, [...legs.spots]]) : ''
    if (!legs) legsAsked.current = ''
    if (legs && legRef.current && legsKey !== legsAsked.current) {
      const timer = window.setTimeout(() => {
        legsAsked.current = legsKey
        const pieces = room.pieces.map((piece) => ({ ...piece, ...legs.spots.get(piece.id) }))
        legRef.current?.(legs.cabinetId, legs.params, pieces, [], true)
      }, 200)
      return () => window.clearTimeout(timer)
    }
    // The wall cabinets are as deep as the hood under one of them, so all the doors are level with its front.
    const leader = leadingHood(standing)
    const depths = leader ? planHoodDepth(standing, hoodDepthOf(leader.params)) : null
    const depthKey = depths ? JSON.stringify([depths.changes, [...depths.spots]]) : ''
    if (!depths) depthAsked.current = ''
    if (depths && legRef.current && depthKey !== depthAsked.current) {
      const timer = window.setTimeout(() => {
        depthAsked.current = depthKey
        const [first, ...more] = depths.changes
        legRef.current?.(first!.cabinetId, first!.params, room.pieces.map((piece) => ({ ...piece, ...depths.spots.get(piece.id) })), more, true)
      }, 200)
      return () => window.clearTimeout(timer)
    }
    // A cabinet with a hood always stands on the splashback.
    const hood = planHoodSeat(room, standing, splashMm, hoodSeen.current)
    const hoodKey = hood ? JSON.stringify([hood.cabinetId, hood.params, [...hood.lifts]]) : ''
    if (!hood) hoodAsked.current = ''
    if (hood && legRef.current && hoodKey !== hoodAsked.current) {
      const timer = window.setTimeout(() => {
        hoodAsked.current = hoodKey
        const pieces = room.pieces.map((piece) => (hood.lifts.has(piece.id) ? { ...piece, lift: hood.lifts.get(piece.id)! } : piece))
        legRef.current?.(hood.cabinetId, hood.params, pieces, [], true)
      }, 200)
      return () => window.clearTimeout(timer)
    }
    // The boards between a cabinet and the wall go with their cabinets.
    const fillers = planFillers(room, standing)
    const fillersKey = fillers ? JSON.stringify(fillers) : ''
    if (!fillers) fillersAsked.current = ''
    if (fillers && layRef.current && fillersKey !== fillersAsked.current) {
      const timer = window.setTimeout(() => {
        fillersAsked.current = fillersKey
        layRef.current?.(fillers, false)
      }, 200)
      return () => window.clearTimeout(timer)
    }
    // The plinths go with their cabinets too.
    const kicks = planKicks(room, standing, false, generateId)
    const kicksKey = kicks ? JSON.stringify([kicks.remove, kicks.lay.map((item) => [item.cabinetId, item.params, item.piece.x, item.piece.y])]) : ''
    if (!kicks) kicksAsked.current = ''
    if (kicks && layRef.current && kicksKey !== kicksAsked.current) {
      const timer = window.setTimeout(() => {
        kicksAsked.current = kicksKey
        layRef.current?.(kicks, false)
      }, 200)
      return () => window.clearTimeout(timer)
    }
    // The hood's pipe goes to the hole in the wall, through the cabinets on its way.
    const ducts = planDuct(layDuct(room, standing, nameOfCabinet), cabinets)
    const ductKey = ducts ? JSON.stringify(ducts) : ''
    if (!ducts) ductAsked.current = ''
    if (ducts && legRef.current && ductKey !== ductAsked.current) {
      const timer = window.setTimeout(() => {
        ductAsked.current = ductKey
        const [first, ...more] = ducts
        legRef.current?.(first!.cabinetId, first!.params, room.pieces, more, true)
      }, 200)
      return () => window.clearTimeout(timer)
    }
    // The lights under the wall cabinets always have one power supply for all of them.
    const led = planLedPower(standing)
    const ledKey = led ? JSON.stringify(led) : ''
    if (!led) ledAsked.current = ''
    if (led && legRef.current && ledKey !== ledAsked.current) {
      const timer = window.setTimeout(() => {
        ledAsked.current = ledKey
        const [first, ...more] = led
        legRef.current?.(first!.cabinetId, first!.params, room.pieces, more, true)
      }, 200)
      return () => window.clearTimeout(timer)
    }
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
  }, [room, standing, splashMm, cabinets, nameOfCabinet])
  /** What a cabinet can bump into: everything but the worktops, which move out of the way by themselves. */
  const solidOthers = (without?: string) => {
    const own = without ? columnOf(without, standing) : []
    return standing.filter((row) => !own.includes(row) && !followsCabinets(row.typeId))
  }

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

  // From above a column is one cabinet: only its top one is drawn, under one name.
  const seenFromAbove = placed.flatMap((row): (Placed & { under?: string[] })[] => {
    if (row.worktop || row.kick || placed.some((other) => other.piece.on === row.piece.id)) return []
    const column = columnOf(row.piece.id, standing)
    if (column.length < 2) return [row]
    return [{ ...row, name: `Колона ${formatMm(Math.max(...column.map((piece) => (piece.turn % 2 === 0 ? piece.w : piece.d))))}`, under: column.map((piece) => piece.id) }]
  })

  /** The cabinets of a column go together, whichever of them is moved, lifted or turned. */
  const patchColumn = (column: StandingCabinet[], row: Placed, patch: Partial<RoomPiece>) => {
    const box = columnBox(column)
    const by = (key: 'x' | 'y' | 'lift') => box[key] + (patch[key] ?? row.piece[key]) - row.piece[key]
    const next =
      patch.turn != null && patch.turn !== box.turn
        ? { ...box, ...turnedPlacement({ ...row, piece: { ...row.piece, x: box.x, y: box.y }, w: box.w, d: box.d }) }
        : { ...box, x: by('x'), y: by('y'), lift: by('lift') }
    const native = pieceSpan(box.turn, box.w, box.d)
    const seated = clampPiece(room, { id: box.id, cabinetId: '', x: next.x, y: next.y, lift: next.lift, turn: next.turn }, { ...native, h: box.h }, undefined, box)
    const span = pieceSpan(seated.turn, native.w, native.d)
    const whole = { ...box, ...span, x: seated.x, y: seated.y, lift: seated.lift, turn: seated.turn }
    if (!isFree(whole, whole, solidOthers(row.piece.id))) {
      setNote('Там вече има мебел.')
      return
    }
    setNote('')
    const flip = (seated.turn - box.turn) % 2 !== 0
    const seats = seatColumn(whole, column.map((piece) => (flip ? { ...piece, w: piece.d, d: piece.w } : piece)))
    onChange({ ...room, pieces: withSeats(room.pieces, seats) })
  }

  const patchPiece = (id: string, patch: Partial<RoomPiece>) => {
    const current = placed.find((row) => row.piece.id === id)
    if (!current) return
    const column = columnOf(id, standing)
    if (column.length > 1) {
      patchColumn(column, current, patch)
      return
    }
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
        !followsCabinets(byId.get(row.piece.cabinetId)?.typeId ?? '') &&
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
    if (isKickType(row.typeId)) {
      setNote('Цокълът следва шкафовете над него. Мести шкафовете.')
      return
    }
    if (isFillerType(row.typeId)) {
      setNote('Парчето следва шкафа до него. Мести шкафа.')
      return
    }
    const others = solidOthers(id)
    // The 3D has already kept it clear and beside its neighbour: there it stays.
    const box = columnBox(columnOf(id, standing))
    const want = { x: box.x + x - row.x, y: box.y + y - row.y }
    const spot = step ? dragSpot(room, box, want, box, others) : isFree(want, box, others) ? want : settleSpot(room, want, box, others)
    if (spot) patchPiece(id, { x: row.x + spot.x - box.x, y: row.y + spot.y - box.y })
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

  const kitchen = kitchenSizes(pricing?.hardware ?? DEFAULT_HARDWARE_SETTINGS)
  // The wall cabinets hang over the base ones, the worktop and the splashback; the tall ones end level with them.
  const worktopHeight = standing.find((row) => isWorktopType(row.typeId))?.h ?? DEFAULT_WORKTOP_PARAMS.height
  const wallLift = kitchen.kitchenBaseHeightMm + worktopHeight + kitchen.kitchenSplashMm
  const wallTop = Math.min(room.height, Math.max(1750, wallLift + kitchen.kitchenWallHeightMm))

  /** Where a cabinet from the strip goes: at the finger, or (tapped) beside the last one of its kind. */
  const spotFor = (item: StripItem, point: { x: number; y: number } | null) => {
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
    // Everything of the kitchen that stands on the floor is one row, the tall ones too.
    const inKitchen = (typeId: string, params: Record<string, unknown>) => typeId === 'kitchen-base' || isDishwasherType(typeId) || isFridgeType(typeId) || (typeId === 'box' && Number(params.bottomRaise) > 0)
    const last = [...others]
      .reverse()
      .find((row) => !row.on && (row.typeId === cabinet.typeId || (inKitchen(cabinet.typeId, cabinet.params) && inKitchen(row.typeId, row.params))))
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

  const putFromStrip = (item: StripItem, point: { x: number; y: number } | null) => {
    const spot = spotFor(item, point)
    if (!spot) {
      setNote('Няма място за този шкаф в стаята.')
      return
    }
    const id = generateId()
    const piece = { id, x: Math.round(spot.x), y: Math.round(spot.y), lift: spot.lift, turn: spot.turn }
    if (item.column) {
      const parts = item.column.map((cabinet, index) => {
        const outer = cabinetOuterSize(cabinet.typeId, cabinet.params)
        return { id: index === 0 ? id : generateId(), ...spot, ...pieceSpan(spot.turn, outer.w, outer.d), h: outer.h + outer.feet }
      })
      const box = { ...spot, x: piece.x, y: piece.y, id, h: 0 }
      const [first, ...more] = seatColumn(box, parts).map((seat, index) => ({
        input: { typeId: item.column![index]!.typeId, params: inKitchenColors(item.column![index]!.typeId, item.column![index]!.params, index === 0 ? 'lower' : 'upper') },
        piece: index === 0 ? seat : { ...seat, on: parts[index - 1]!.id },
      }))
      onCreateCabinet?.(first!.input, first!.piece, more)
    } else if (item.waiting) onChange({ ...room, pieces: [...room.pieces, { ...piece, cabinetId: item.cabinet.id }] })
    else onCreateCabinet?.({ typeId: item.cabinet.typeId, params: inKitchenColors(item.cabinet.typeId, item.cabinet.params) }, piece)
    setNote('')
    setSelected(id)
    setSelectedOpening(null)
    // It can be moved right away.
    setMoveOn(true)
    setPen(null)
    setDrawCabinet(false)
  }

  const roomHood = leadingHood(standing)
  const roomHoodDepth = roomHood && hoodDepthOf(roomHood.params)
  const light = roomLed(standing)
  const lightTone = roomLed(standing).tone ?? undefined
  const { kitchenBaseHeightMm: baseHeight, kitchenBaseDepthMm: baseDepth, kitchenWallHeightMm: wallHeight, kitchenWallDepthMm: wallDepth } = kitchen
  const stripItems = useMemo((): StripItem[] => {
    if (!stripOpen) return []
    const sizeText = (item: Pick<StripItem, 'cabinet' | 'column'>) => {
      const size = stripSize(item, cabinets)
      return size ? `${formatMm(size.w)}×${formatMm(size.h)}×${formatMm(size.d)}` : ''
    }
    const own: StripItem[] = []
    const seen = new Set<string>()
    const rows = cabinets
      .map((cabinet, index) => ({
        cabinet,
        index,
        waiting: room.pieces.filter((piece) => piece.cabinetId === cabinet.id).length < cabinet.quantity,
      }))
      .filter(({ cabinet, waiting }) => !followsCabinets(cabinet.typeId) && !isFillerType(cabinet.typeId) && groupOuterSize(cabinet, cabinets) && (waiting || !isCombinationType(cabinet.typeId)))
    // Those not in the room yet come first; the same cabinet twice is one picture.
    for (const { cabinet, index, waiting } of [...rows.filter((row) => row.waiting), ...rows.filter((row) => !row.waiting)]) {
      const like = JSON.stringify([cabinet.typeId, cabinet.params])
      if (!waiting && seen.has(like)) continue
      seen.add(like)
      own.push({ key: cabinet.id, name: `Ш${index + 1} · ${cabinet.name || 'Шкаф'}`, size: sizeText({ cabinet }), group: 'От проекта', cabinet, waiting })
    }
    const ready = cabinetPresets({ base: baseHeight, baseDepth, wallTop, wallHeight, wallDepth, hoodDepth: roomHoodDepth, led: lightTone }).map((preset): StripItem => {
      const cabinet: CabinetInstance = { id: `ready-${preset.id}`, typeId: preset.typeId, name: preset.name, quantity: 1, params: preset.params, partIds: [] }
      if (!preset.above) return { key: cabinet.id, name: preset.name, size: sizeText({ cabinet }), group: preset.group, cabinet }
      const upper: CabinetInstance = { ...cabinet, ...preset.above, id: `${cabinet.id}-above` }
      const joined: CabinetInstance = {
        ...cabinet,
        id: `${cabinet.id}-joined`,
        typeId: COMBINATION_TYPE,
        params: { hostId: cabinet.id, members: [{ cabinetId: cabinet.id, place: 'host' }, { cabinetId: upper.id, place: 'above' }] },
      }
      const column = [cabinet, upper]
      return { key: cabinet.id, name: preset.name, size: sizeText({ cabinet: joined, column }), group: preset.group, cabinet: joined, column }
    })
    return [...ready, ...own]
  }, [stripOpen, cabinets, room.pieces, baseHeight, baseDepth, wallTop, wallHeight, wallDepth, roomHoodDepth, lightTone])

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
    // The other cabinets of its column change with it.
    const changes = new Map([[cabinet.id, result.params]])
    const mates = columnMates(row, to)
    if ('error' in mates) {
      setNote(mates.error)
      return
    }
    for (const mate of mates.changes) changes.set(mate.cabinetId, mate.params)
    const sizeOf = (piece: StandingCabinet) => {
      const item = byId.get(piece.cabinetId)!
      const params = changes.get(item.id)
      const outer = params ? cabinetOuterSize(item.typeId, params) : groupOuterSize(item, cabinets)!
      return { w: outer.w, d: outer.d, h: outer.h + outer.feet }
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
      const size = {
        w: Math.max(...sizes.map((item) => item.w)),
        d: Math.max(...sizes.map((item) => item.d)),
        h: sizes.reduce((sum, item) => sum + item.h, 0),
      }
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
    onResizeCabinet(
      cabinet.id,
      result.params,
      withSeats(room.pieces, boxes.flatMap((item) => seatColumn(item.box, item.column))),
      mates.changes,
    )
  }

  /**
   * What a new size of one cabinet does to the others of its column: the width and the depth change
   * by as much, and the one above gives or takes the height, so the top stays where it was.
   */
  const columnMates = (
    row: Placed,
    to: Partial<CabinetSizes>,
  ): { changes: { cabinetId: string; params: Record<string, unknown> }[] } | { error: string } => {
    const cabinet = byId.get(row.piece.cabinetId)
    const now = cabinet && cabinetSizes(cabinet.typeId, cabinet.params)
    const column = columnOf(row.piece.id, standing)
    const changes: { cabinetId: string; params: Record<string, unknown> }[] = []
    if (!now || column.length < 2) return { changes }
    const at = column.findIndex((piece) => piece.id === row.piece.id)
    for (const [index, piece] of column.entries()) {
      const mate = byId.get(piece.cabinetId)
      const own = mate && cabinetSizes(mate.typeId, mate.params)
      if (!mate || !own || mate.id === cabinet.id) continue
      const next: Partial<CabinetSizes> = {}
      if (to.w != null && to.w !== now.w) next.w = own.w + to.w - now.w
      if (to.d != null && to.d !== now.d) next.d = own.d + to.d - now.d
      if (to.h != null && to.h !== now.h && index === at + 1) next.h = own.h - (to.h - now.h)
      if (Object.keys(next).length === 0) continue
      const result = resizeCabinet(mate.typeId, mate.params, next)
      if ('error' in result) return { error: `${index > at ? 'Горният' : 'Долният'} шкаф от колоната: ${result.error}` }
      changes.push({ cabinetId: mate.id, params: result.params })
    }
    return { changes }
  }

  /** What pulling one side of this cabinet by `by` mm makes of it. */
  const stretched = (row: Placed, side: Side, by: number) => {
    const cabinet = byId.get(row.piece.cabinetId)
    const box = standing.find((item) => item.id === row.piece.id)
    const sizes = cabinet && cabinetSizes(cabinet.typeId, cabinet.params)
    if (!cabinet || !box || !sizes) return null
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
    const to = { [key]: Math.round(sizes[key] + pulled.by) }
    const bad = pulled.by !== 0 && ('error' in resizeCabinet(cabinet.typeId, cabinet.params, to) || 'error' in columnMates(row, to))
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
    if (!cabinet || !onResizeCabinet || followsCabinets(cabinet.typeId) || isFillerType(cabinet.typeId) || !cabinetSizes(cabinet.typeId, cabinet.params)) return []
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

  // ── Hobs and sinks ──────────────────────────────────────────────────────────
  /** The worktop where it lies, with the cabinets under it. */
  const topOf = (row: StandingCabinet | undefined) => {
    if (!row || !isWorktopType(row.typeId)) return null
    const params = parseWorktopParams(row.params)
    return {
      row,
      params,
      seat: { x: row.x, y: row.y, turn: row.turn, length: params.width },
      under: standing.filter((base) => params.over.includes(base.id)),
    }
  }
  type Top = NonNullable<ReturnType<typeof topOf>>
  const setItems = (top: Top, items: WorktopItem[]) => {
    setNote('')
    onResizeCabinet?.(top.row.cabinetId, { ...top.params, items }, room.pieces)
  }
  const putItem = (top: Top, what: WorktopHob | WorktopSink, old?: WorktopItem) => {
    const item = placeItem(top.seat, top.under, top.params.items, what, old?.id ?? generateId(), old?.on)
    if (!item) {
      setNote(`${itemName(what)}: няма място на този плот.`)
      return false
    }
    setItems(top, old ? top.params.items.map((other) => (other.id === old.id ? item : other)) : [...top.params.items, item])
    return true
  }
  /** From the menu: on the picked worktop, else on the first one with room for it. */
  const addItem = (what: WorktopHob | WorktopSink) => {
    const tops = standing.flatMap((row) => topOf(row) ?? []).sort((a, b) => Number(b.row.id === selected) - Number(a.row.id === selected) || b.params.width - a.params.width)
    if (tops.length === 0) {
      setNote('Първо сложи плот. Котлоните и мивката стоят върху него.')
      return
    }
    // Already there: its settings are opened instead of a second one.
    const has = tops.find((top) => top.params.items.some((item) => item.kind === what.kind))
    const top = has ?? tops.find((item) => putItem(item, what))
    if (!top) return
    setSelected(top.row.id)
    setSelectedOpening(null)
    setPanel('pick')
    if (window.innerWidth < 768) setStripOpen(false)
  }
  /** From the menu: a splashback on the wall behind every worktop, as one step. */
  const addSplash = () => {
    const tops = standing.flatMap((row) => topOf(row) ?? [])
    if (tops.length === 0) {
      setNote('Първо сложи плот. Гърбът стъпва върху него.')
      return
    }
    const walled = tops.filter((top) => backOnWall(room, { params: top.params, piece: top.row }))
    if (walled.length === 0) {
      setNote('Плотът не е до стена. Гърбът се лепи на стената зад него.')
      return
    }
    const bare = walled.filter((top) => !top.params.splash)
    setNote('')
    if (bare.length > 0) {
      onLayWorktops?.(
        {
          lay: bare.map(({ row, params }) => ({
            cabinetId: row.cabinetId,
            params: { ...params, splash: true, splashHeight: kitchen.kitchenSplashMm },
            piece: { id: row.id, x: row.x, y: row.y, lift: row.lift, turn: row.turn },
          })),
          remove: [],
        },
        true,
      )
    }
    const show = walled.find((top) => top.row.id === selected) ?? walled[0]!
    setSelected(show.row.id)
    setSelectedOpening(null)
    setPanel('pick')
    if (window.innerWidth < 768) setStripOpen(false)
  }
  const pickedTop = topOf(standing.find((row) => row.id === selected))
  const slideRef = useRef<Pick<RoomSlide, 'limit' | 'done'> | null>(null)
  useEffect(() => {
    if (!pickedTop) {
      slideRef.current = null
      return
    }
    const { row, seat, under, params } = pickedTop
    const rightIsHigh = row.turn === 0 || row.turn === 3
    const pull = (key: string, by: number) => {
      const item = params.items.find((other) => `top:${other.id}` === key)
      const next = item && movedItem(seat, under, params.items, item, item.at + (rightIsHigh ? by : -by), true)
      return item && next ? { item, next } : null
    }
    slideRef.current = {
      limit: (key, by) => {
        const moved = pull(key, by)
        if (!moved) return null
        const { item, next } = moved
        const spot = itemOnPlan(row, params.width, params.depth, next)
        const box = { ...row, x: spot.x, y: spot.y, w: spot.w, d: spot.d, lift: row.lift + row.h, h: 12 }
        return { by: (next.at - item.at) * (rightIsHigh ? 1 : -1), box, text: `${formatMm(next.at)} отляво`, bad: itemWarnings(seat, under, params.items.map((other) => (other.id === next.id ? next : other)), next).length > 0 }
      },
      done: (key, by) => {
        const moved = pull(key, by)
        if (moved) setItems(pickedTop, params.items.map((other) => (other.id === moved.next.id ? moved.next : other)))
      },
    }
  })
  const slideId = pickedTop && pickedTop.params.items.length > 0 && onResizeCabinet ? pickedTop.row.id : null
  const slideTop = pickedTop ? pickedTop.row.lift + pickedTop.row.h : 0
  const slideAxis = pickedTop && pickedTop.row.turn % 2 === 1 ? 'y' : 'x'
  const slide = useMemo(
    (): RoomSlide | null =>
      slideId == null
        ? null
        : {
            id: slideId,
            axis: slideAxis,
            top: slideTop,
            limit: (key, by) => slideRef.current?.limit(key, by) ?? null,
            done: (key, by) => slideRef.current?.done(key, by),
          },
    [slideId, slideAxis, slideTop],
  )

  // ── The kitchen's colours ───────────────────────────────────────────────────
  const isKitchen = (cabinet: CabinetInstance) =>
    cabinet.typeId === 'kitchen-base' ||
    cabinet.typeId === 'kitchen-wall' ||
    isDishwasherType(cabinet.typeId) ||
    (cabinet.typeId === 'box' &&
      (cabinet.params.pullPlace !== undefined ||
        standing.some((row) => row.cabinetId === cabinet.id && columnOf(row.id, standing).some((mate) => mate.typeId === 'kitchen-base'))))
  const kitchenCabinets = cabinets.filter(isKitchen)
  const finishIdOf = (value: unknown) => (typeof value === 'string' ? value : PLAIN_BOARD)
  const lookOf = (list: CabinetInstance[]) => {
    const looks = list.map((cabinet) => {
      const carcass = finishIdOf(cabinet.params.carcassFinishId)
      return { carcass, front: finishIdOf(cabinet.params.frontFinishId) || carcass }
    })
    return (
      looks[0] && {
        carcass: looks[0].carcass,
        front: looks[0].front,
        oneCarcass: looks.every((look) => look.carcass === looks[0]!.carcass),
        oneFront: looks.every((look) => look.front === looks[0]!.front),
        frontsFollow: looks.every((look) => look.front === look.carcass),
      }
    )
  }
  const kitchenParts = {
    all: kitchenCabinets,
    upper: kitchenCabinets.filter((cabinet) => kitchenPartOf(cabinet, standing) === 'upper'),
    lower: kitchenCabinets.filter((cabinet) => kitchenPartOf(cabinet, standing) === 'lower'),
  }
  const twoParts = kitchenParts.upper.length > 0 && kitchenParts.lower.length > 0
  /** A new cabinet of the kitchen comes in the colours of its row, or of the kitchen when it is the first there. */
  const inKitchenColors = (typeId: string, params: Record<string, unknown>, part = kitchenPartOf({ id: '', typeId }, [])): Record<string, unknown> => {
    const own = structuredClone(params)
    const look = lookOf(kitchenParts[part]) ?? lookOf(kitchenCabinets)
    if (!look || own.carcassFinishId || own.frontFinishId) return own
    if (!isKitchen({ id: '', typeId, params: own } as CabinetInstance)) return own
    if (look.oneCarcass && look.carcass) own.carcassFinishId = look.carcass
    if (look.oneFront && look.front !== look.carcass) own.frontFinishId = look.front
    return own
  }
  const kitchenTops = cabinets.filter((cabinet) => isWorktopType(cabinet.typeId))
  const splashTops = kitchenTops.filter((cabinet) => parseWorktopParams(cabinet.params).splash)
  const splashFinishes = splashTops.map((cabinet) => parseWorktopParams(cabinet.params).splashFinishId)
  const topThickness = [...new Set(kitchenTops.map((cabinet) => parseWorktopParams(cabinet.params).height))]
  /** All the worktops of the kitchen, in one step. */
  const setTopsThickness = (height: number) => {
    const [first, ...more] = kitchenTops.map((cabinet) => ({ cabinetId: cabinet.id, params: { ...cabinet.params, height } }))
    if (first) onResizeCabinet?.(first.cabinetId, first.params, room.pieces, more)
  }
  const topFinishes = kitchenTops.map((cabinet) => parseWorktopParams(cabinet.params).finishId)
  const pickedPart = twoParts ? colorPart : 'all'
  const kitchenLook = lookOf(kitchenParts[pickedPart])
  const pickedIds = kitchenParts[pickedPart].map((cabinet) => cabinet.id)
  const partName = pickedPart === 'upper' ? 'Горните: ' : pickedPart === 'lower' ? 'Долните: ' : ''
  // Where a column goes, said when there is one.
  const inColumn = (cabinet: CabinetInstance) => standing.some((row) => row.cabinetId === cabinet.id && columnOf(row.id, standing).length > 1)
  const columnNote = [
    kitchenParts.upper.some(inColumn) ? 'Колона от два шкафа: долният е към долните, а този над него е към горните.' : '',
    kitchenParts.upper.some((cabinet) => cabinet.typeId === 'box' && !inColumn(cabinet)) ? 'Колоната за пералня е един шкаф и е към горните.' : '',
  ].join(' ').trim()
  const kicks = standing.flatMap((row) => {
    const cabinet = isKickType(row.typeId) && cabinets.find((item) => item.id === row.cabinetId)
    return cabinet ? [cabinet] : []
  })
  /** Another plinth, the same for every row. */
  const pickKick = (kickId: string) => {
    const [first, ...more] = kicks.map((cabinet) => ({ cabinetId: cabinet.id, params: { ...cabinet.params, kickId } }))
    if (first) onResizeCabinet?.(first.cabinetId, first.params, room.pieces, more)
  }
  const kitchenColors = onSetFinish && (kitchenLook || kitchenTops.length > 0) && (
    <div className="mb-4 flex flex-col gap-2">
      <h4 className="text-sm font-semibold">Кухня</h4>
      {twoParts && (
        <div className="flex overflow-hidden rounded-md border border-[var(--color-border)]" role="group" aria-label="На кои шкафове">
          {(
            [
              ['all', 'Цялата'],
              ['upper', 'Горни'],
              ['lower', 'Долни'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={pickedPart === id}
              className={`flex-1 px-2 py-2 text-sm ${
                pickedPart === id ? 'bg-[var(--color-primary)] text-[var(--color-primary-foreground)]' : 'hover:bg-[var(--color-muted)]'
              }`}
              onClick={() => setColorPart(id)}
            >
              {label} ({kitchenParts[id].length})
            </button>
          ))}
        </div>
      )}
      {twoParts && pickedPart !== 'all' && columnNote && <p className="text-xs text-[var(--color-muted-foreground)]">{columnNote}</p>}
      {kitchenLook && (
        <>
          <ColorRow
            scope={pickedPart}
            label={partName ? `${partName}всичко` : 'Цялата кухня'}
            value={kitchenLook.carcass}
            mixed={!kitchenLook.oneCarcass || !kitchenLook.oneFront || kitchenLook.front !== kitchenLook.carcass}
            finishes={finishes}
            plain="Обикновена плоча"
            plainColor="#c4a574"
            onPick={(id) => onSetFinish(pickedIds, 'all', id)}
          />
          <ColorRow
            scope={pickedPart}
            label={partName ? `${partName}вратички и чела` : 'Вратички и чела'}
            value={kitchenLook.front}
            mixed={!kitchenLook.oneFront}
            finishes={finishes}
            plain={kitchenLook.front || !kitchenLook.oneFront ? 'Като корпуса' : 'Обикновена плоча'}
            plainColor="#c4a574"
            onPick={(id) => onSetFinish(pickedIds, 'front', id)}
          />
          <ColorRow
            scope={pickedPart}
            label={partName ? `${partName}корпуси` : 'Корпуси'}
            plainNote={kitchenLook.frontsFollow ? 'Вратите още нямат свой цвят и се сменят заедно с корпуса. Избери им цвят и после корпусът се сменя сам.' : undefined}
            value={kitchenLook.carcass}
            mixed={!kitchenLook.oneCarcass}
            finishes={finishes}
            plain="Обикновена плоча"
            plainColor="#c4a574"
            onPick={(id, was) =>
              onSetFinish(
                pickedIds,
                // Fronts that followed a plain carcass keep following it while colours are tried.
                was === PLAIN_BOARD && kitchenLook.frontsFollow ? 'all' : 'carcass',
                id,
              )
            }
          />
        </>
      )}
      {kitchenTops.length > 0 && (
        <ColorRow
          label="Плот"
          value={topFinishes[0]!}
          mixed={topFinishes.some((id) => id !== topFinishes[0])}
          finishes={finishes}
          plain="Дъб"
          plainColor={DEFAULT_WORKTOP_COLOR}
          from="worktops"
          note={
            <>
              {topThickness.length === 1 && (
                <WorktopStockNote
                  finishId={topFinishes[0]!}
                  thickness={topThickness[0]!}
                  onThickness={onResizeCabinet && setTopsThickness}
                />
              )}
              {pricing && onWorktopBilling && <WholePrice word="плот" whole={pricing.hardware.billWholeWorktops} onWhole={(billWholeWorktops) => onWorktopBilling({ billWholeWorktops })} />}
            </>
          }
          onPick={(id) => onSetFinish(kitchenTops.map((cabinet) => cabinet.id), 'worktop', id)}
        />
      )}
      {splashTops.length > 0 && (
        <ColorRow
          label="Гръб"
          value={splashFinishes[0]!}
          mixed={splashFinishes.some((id) => id !== splashFinishes[0])}
          finishes={finishes}
          plain="Като плота"
          plainColor={parseWorktopParams(splashTops[0]!.params).color}
          from="panels"
          note={
            <>
              <SplashStockNote
                finishId={splashFinishes[0] || parseWorktopParams(splashTops[0]!.params).finishId}
                height={parseWorktopParams(splashTops[0]!.params).splashHeight}
                likeWorktop={!splashFinishes[0]}
              />
              {pricing && onWorktopBilling && <WholePrice word="гръб" whole={pricing.hardware.billWholeSplashes} onWhole={(billWholeSplashes) => onWorktopBilling({ billWholeSplashes })} />}
            </>
          }
          onPick={(id) => onSetFinish(splashTops.map((cabinet) => cabinet.id), 'splash', id)}
        />
      )}
      {kicks.length > 0 && onResizeCabinet && <KickRow kickId={parseKickParams(kicks[0]!.params).kickId} high={parseKickParams(kicks[0]!.params).height} onPick={pickKick} />}
    </div>
  )

  /** A wall cabinet that hangs lower than the splashback's top. */
  const splashNote = (top: Top) => {
    const base = top.row.lift + top.row.h
    const along = top.row.turn % 2 === 0 ? 'x' : 'y'
    const len = along === 'x' ? 'w' : 'd'
    const over = standing.filter(
      (row) => row.typeId === 'kitchen-wall' && row.turn === top.row.turn && row.lift > base - 1 && row[along] < top.row[along] + top.row[len] - 1 && row[along] + row[len] > top.row[along] + 1,
    )
    const clear = Math.min(...over.map((row) => row.lift - hoodDrop(row.typeId, row.params) - base))
    if (!Number.isFinite(clear) || Math.abs(clear - top.params.splashHeight) < 1) return ''
    return clear < top.params.splashHeight
      ? `Гърбът влиза зад горния шкаф: до него има ${formatMm(clear)} мм.`
      : `До горния шкаф има ${formatMm(clear)} мм, гърбът не стига.`
  }

  /**
   * Another hood, or none. The cabinet's top stays where it is and its bottom goes up by as much as the
   * hood comes down, so the lowest back edge stays on the splashback.
   */
  const setHood = (cabinet: CabinetInstance, patch: Partial<KitchenWallParams>) => {
    const params = { ...cabinet.params, ...patch }
    const was = hoodDrop(cabinet.typeId, cabinet.params) > 0
    const under = hoodDrop(cabinet.typeId, params) > 0
    const by = hoodDrop(cabinet.typeId, params) - hoodDrop(cabinet.typeId, cabinet.params)
    const now = cabinetSizes(cabinet.typeId, cabinet.params)
    if (!now) return
    const result = by === 0 ? { params } : resizeCabinet(cabinet.typeId, params, { h: now.h - by })
    if ('error' in result) {
      setNote(result.error)
      return
    }
    // A new hood takes the depth the cabinets already have. Without one they go back to the usual depth.
    const led = standing.some((row) => row.cabinetId !== cabinet.id && hoodDrop(row.typeId, row.params) > 0)
    const deep = was === under || led ? null : under ? null : kitchen.kitchenWallDepthMm + frontDoorOverhang(parseKitchenWallParams(params).thickness)
    layDepths(
      { cabinetId: cabinet.id, params: result.params },
      room.pieces.map((piece) => (piece.cabinetId === cabinet.id ? { ...piece, lift: Math.max(0, piece.lift + by) } : piece)),
      deep,
    )
  }

  /** One wall cabinet changed, and all of them made for a hood this deep, as one step. */
  const layDepths = (own: { cabinetId: string; params: Record<string, unknown> }, pieces: RoomPiece[], deep: number | null) => {
    const plan = deep == null ? null : planHoodDepth(standing.map((row) => (row.cabinetId === own.cabinetId ? { ...row, params: own.params } : row)), deep)
    const changes = new Map([[own.cabinetId, own.params], ...(plan?.changes ?? []).map((item) => [item.cabinetId, item.params] as const)])
    setNote('')
    onResizeCabinet?.(
      own.cabinetId,
      changes.get(own.cabinetId)!,
      pieces.map((piece) => ({ ...piece, ...plan?.spots.get(piece.id) })),
      [...changes].flatMap(([cabinetId, params]) => (cabinetId === own.cabinetId ? [] : [{ cabinetId, params }])),
    )
  }

  /** The size new cabinets are made with. With a hood in the room the wall cabinets there get their depth at once. */
  const setKitchenSize = (key: keyof KitchenSizes, mm: number) => {
    onKitchenSizes?.({ [key]: mm })
    const led = roomHood && byId.get(roomHood.cabinetId)
    if (key === 'kitchenWallDepthMm' && led) layDepths({ cabinetId: led.id, params: led.params }, room.pieces, mm + frontDoorOverhang(18))
  }

  /** The other wall cabinets that are not as deep as this one: the hood decides how deep they all are. */
  const otherDepths = (cabinet: CabinetInstance) => {
    const deep = cabinetSizes(cabinet.typeId, cabinet.params)?.d
    const ids = new Set(standing.filter((row) => row.typeId === KITCHEN_WALL_TYPE_ID && row.cabinetId !== cabinet.id && columnOf(row.id, standing).length === 1).map((row) => row.cabinetId))
    return [...ids].map((id) => byId.get(id)!).filter((other) => cabinetSizes(other.typeId, other.params)?.d !== deep)
  }
  const evenDepths = (cabinet: CabinetInstance) => {
    const deep = cabinetSizes(cabinet.typeId, cabinet.params)?.d
    const changes = new Map<string, Record<string, unknown>>()
    for (const other of otherDepths(cabinet)) {
      const result = resizeCabinet(other.typeId, other.params, { d: deep })
      if ('error' in result) {
        setNote(`${other.name || 'Шкаф'}: ${result.error}`)
        return
      }
      changes.set(other.id, result.params)
    }
    // The back stays at the wall: the front comes out or goes in.
    const pieces = room.pieces.map((piece) => {
      const params = changes.get(piece.cabinetId)
      const was = placed.find((row) => row.piece.id === piece.id)
      if (!params || !was) return piece
      const by = cabinetOuterSize(KITCHEN_WALL_TYPE_ID, params).d - (piece.turn % 2 === 0 ? was.d : was.w)
      return piece.turn === 0 ? { ...piece, y: piece.y - by } : piece.turn === 1 ? { ...piece, x: piece.x - by } : piece
    })
    const [first, ...more] = [...changes].map(([cabinetId, params]) => ({ cabinetId, params }))
    setNote('')
    if (first) onResizeCabinet?.(first.cabinetId, first.params, pieces, more)
  }

  const layWorktops = () => {
    if (!standing.some((row) => row.typeId === 'kitchen-base' || isDishwasherType(row.typeId))) {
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

  /** From the menu: a plinth under every row of base cabinets that has none. */
  const layKicks = () => {
    const plan = planKicks(room, standing, true, generateId)
    const has = standing.find((row) => isKickType(row.typeId))
    if (!plan && !has) {
      setNote('Първо сложи долни кухненски шкафове на крачета. Цокълът е пред крачетата им.')
      return
    }
    setNote('')
    if (plan) onLayWorktops?.(plan, true)
    const fresh = plan?.lay.find((item) => !item.cabinetId)?.piece.id ?? has?.id ?? plan?.lay[0]?.piece.id
    if (!fresh) return
    setSelected(fresh)
    setSelectedOpening(null)
    setPanel('pick')
    if (window.innerWidth < 768) setStripOpen(false)
  }
  /** From the menu: a water strip along the wall on every worktop that has none. The sides are changed in its panel. */
  const addStrip = () => {
    const tops = standing.flatMap((row) => topOf(row) ?? [])
    if (tops.length === 0) {
      setNote('Първо сложи плот. Водобранът е върху него.')
      return
    }
    const bare = tops.filter(({ params }) => !params.stripBack && !params.stripLeft && !params.stripRight)
    setNote('')
    if (bare.length > 0) {
      onLayWorktops?.(
        {
          lay: bare.map(({ row, params }) => ({
            cabinetId: row.cabinetId,
            params: { ...params, stripBack: true },
            piece: { id: row.id, x: row.x, y: row.y, lift: row.lift, turn: row.turn },
          })),
          remove: [],
        },
        true,
      )
    }
    const show = tops.find((top) => top.row.id === selected) ?? tops[0]!
    setSelected(show.row.id)
    setSelectedOpening(null)
    setPanel('pick')
    // Its buttons are low in the worktop's panel: straight to them.
    window.setTimeout(() => document.getElementById('water-strip')?.scrollIntoView({ block: 'center' }), 150)
    if (window.innerWidth < 768) setStripOpen(false)
  }

  /** From the menu: the choice of a board to the wall, for the picked cabinet or for the one nearest to a side wall. */
  const showFiller = () => {
    const fits = (row: StandingCabinet) => row.typeId !== 'bed' && !isRoomMadeType(row.typeId) && !isCombinationType(row.typeId)
    const toWall = (row: StandingCabinet) => (row.turn % 2 === 0 ? Math.min(row.x, room.width - row.x - row.w) : Math.min(row.y, room.depth - row.y - row.d))
    // An oven's door is the one that meets the skirting, so its column goes first.
    const rank = (row: StandingCabinet) => toWall(row) - (columnOf(row.id, standing).some((mate) => mate.params.appliances) ? 100 : 0)
    const row = standing.find((item) => item.id === selected && fits(item)) ?? standing.filter((item) => item.lift < 1 && fits(item)).sort((a, b) => rank(a) - rank(b))[0]
    if (!row) {
      setNote('Първо сложи шкаф. Парчето е между него и стената.')
      return
    }
    setNote('')
    setSelected(row.id)
    setSelectedOpening(null)
    setPanel('pick')
    if (window.innerWidth < 768) setStripOpen(false)
    window.setTimeout(() => document.getElementById('wall-filler')?.scrollIntoView({ block: 'center' }), 150)
  }

  // ── The hood's pipe in the wall ─────────────────────────────────────────────
  const duct = layDuct(room, standing, nameOfCabinet)
  const vent = wallPipe(room)
  /** Puts the pipe's middle here: `left` from the left end of its wall as one looks at it, `up` from the floor. */
  const setPipe = (to: { wall?: RoomWall; left?: number; up?: number } | null) => {
    const rest = openings.filter((opening) => opening.kind !== 'vent')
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
    let along = old.along
    if (wall !== old.wall) {
      // On a side wall the pipe starts level with the middle of the hood.
      const hood = ductHood(standing)
      if (hood) along = pipeStart(hood, wall) - size.span / 2
    }
    if (to.left != null) along = pipeFromLeft(room, { ...old, wall }, to.left) - size.span / 2
    const next = clampOpening(room, { ...old, wall, along, ...(to.up != null ? { sill: to.up - size.height / 2 } : {}) })
    onChange({ ...room, openings: [...rest, next] })
  }

  // ── The same doors on the wall cabinets ─────────────────────────────────────
  const openEven = () => openKitchen('even')
  const openKitchen = (what: 'even' | 'led') => {
    setSelected(null)
    setSelectedOpening(null)
    setMoveOn(false)
    setMenu(null)
    // On a phone the panel takes the strip's place, so the row stays in sight.
    if (window.innerWidth < 768) setStripOpen(false)
    setNote('')
    setPanel(what)
  }
  /** The light under all the wall cabinets, as one step. */
  const layLed = (tone: MirrorHalo | null) => {
    const [first, ...more] = planLed(standing, tone)
    if (first) onResizeCabinet?.(first.cabinetId, first.params, room.pieces, more)
  }
  const layRow = (row: EvenRow, laid: EvenResult) => {
    const changes = new Map<string, Record<string, unknown>>()
    for (const part of laid.parts) {
      const cabinet = byId.get(part.cabinetId)
      if (!cabinet || changes.has(cabinet.id) || cabinetSizes(cabinet.typeId, cabinet.params)?.w === part.width) continue
      const result = resizeCabinet(cabinet.typeId, cabinet.params, { w: part.width })
      if ('error' in result) {
        setNote(`${cabinet.name || 'Шкаф'}: ${result.error}`)
        return
      }
      changes.set(cabinet.id, result.params)
    }
    const spots = new Map(laid.parts.map((part) => [part.pieceId, part.at]))
    const pieces = room.pieces.map((piece) => (spots.has(piece.id) ? { ...piece, [row.axis]: spots.get(piece.id)! } : piece))
    setNote('')
    const [first, ...more] = [...changes].map(([cabinetId, params]) => ({ cabinetId, params }))
    if (first) onResizeCabinet?.(first.cabinetId, first.params, pieces, more)
    else onChange({ ...room, pieces })
  }

  const addPiece = () => {
    const cabinet = byId.get(pick)
    const outer = cabinet ? groupOuterSize(cabinet, cabinets) : null
    if (!cabinet || !outer) return
    const lift = defaultLift(cabinet.typeId, outer.h + outer.feet, room.height, wallLift + hoodDrop(cabinet.typeId, cabinet.params))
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
      { id, x: sketch.x, y: sketch.y, lift: defaultLift(typeId, size.h, room.height, wallLift), turn },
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
    const row = under.find((item) => !item.worktop && !item.kick) ?? under[0]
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
    placed.filter((row) => !row.worktop && !row.kick).map((row) => ({ a: row.piece.x, b: row.piece.x + row.w })),
    room.width,
  )
  const yStations = chainStations(
    placed.filter((row) => !row.worktop && !row.kick).map((row) => ({ a: row.piece.y, b: row.piece.y + row.d })),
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
        ['vent', 'Тръба'],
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
  const picked = standing.find((row) => row.id === selected && !followsCabinets(row.typeId))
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
        {seenFromAbove.map((row) => {
          const sx = INNER_X + row.piece.x
          const sy = INNER_Y + (room.depth - row.piece.y - row.d)
          const on = row.piece.id === selected || (selected != null && row.under?.includes(selected))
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
      slide={studio && !walk ? slide : null}
      moveOn={moveOn}
      lighting={{ lamp: lampOn, night, blinds: blindsDown, led: ledOn }}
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
    if (selectedCabinet && (followsCabinets(selectedCabinet.typeId) || isFillerType(selectedCabinet.typeId))) removeEverywhere(selected)
    else setConfirmRemove(selected)
  }
  const removeFromRoom = (pieceId: string) => {
    onChange({ ...room, pieces: withoutPieces(room.pieces, new Set([pieceId])) })
    setSelected((current) => (current === pieceId ? null : current))
    setConfirmRemove(null)
  }
  const removeEverywhere = (pieceId: string) => {
    const piece = room.pieces.find((item) => item.id === pieceId)
    if (!piece || !onRemoveCabinet) return
    // Every place this cabinet stands goes with it.
    onChange({ ...room, pieces: withoutPieces(room.pieces, new Set(room.pieces.filter((item) => item.cabinetId === piece.cabinetId).map((item) => item.id))) })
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
        const side = row && !followsCabinets(row.typeId) && move.lift == null
        patchPiece(selectedRow.piece.id, side ? slideSpot(row, { x: move.x ?? x, y: move.y ?? y }, row, solidOthers(row.id)) : move)
        return
      }
      if (event.key === 'Delete' || event.key === 'Backspace') {
        event.preventDefault()
        removeSelected()
      }
    }
  })

  const washer = selectedCabinet && isDishwasherType(selectedCabinet.typeId) ? selectedCabinet.params : null
  const ownSizes = selectedCabinet && onResizeCabinet ? cabinetSizes(selectedCabinet.typeId, selectedCabinet.params) : null
  const selectedSizes = ownSizes && washer ? { ...ownSizes, w: dishwasherOpening(washer) } : ownSizes
  const pickedStanding = selected ? standing.find((row) => row.id === selected) : undefined
  const pickedHood = pickedStanding ? (hoodSeat(pickedStanding, standing, splashMm)?.over ?? null) : null
  // In a column the places may be in the cabinet above or below the one that was clicked.
  const applianceHosts = (pickedStanding ? columnOf(pickedStanding.id, standing) : []).filter((row) =>
    appliancePlaces(row.typeId, row.params).some((place) => place.kinds.length > 0 || place.wanted),
  )
  const setFiller = (pieceId: string, side: FillerSide, width: number) => {
    const plan = changeFiller(room, standing, pieceId, side, width, generateId)
    if (typeof plan === 'string') {
      setNote(plan)
      return
    }
    setNote('')
    // The picked board is gone: its cabinet is picked instead.
    if (selected && plan.remove.includes(selectedCabinet?.id ?? '')) setSelected(pieceId)
    onLayWorktops?.(plan, true)
  }
  const pickedKick = selectedCabinet && isKickType(selectedCabinet.typeId) ? parseKickParams(selectedCabinet.params) : null
  const pickedFiller = selectedCabinet && isFillerType(selectedCabinet.typeId) ? parseFillerParams(selectedCabinet.params) : null
  const fillers = pickedStanding ? fillersOf(standing, pickedStanding.id) : {}
  const canFill = !!selectedCabinet && !!onLayWorktops && selectedCabinet.typeId !== 'bed' && !isRoomMadeType(selectedCabinet.typeId) && !isCombinationType(selectedCabinet.typeId)
  const patchKick = (patch: Partial<KickParams>) => selectedCabinet && onResizeCabinet?.(selectedCabinet.id, { ...selectedCabinet.params, ...patch }, room.pieces)
  const pieceEditor = selectedRow && selectedCabinet && pickedKick ? (
    <KickEditor
      params={pickedKick}
      minutes={pricing?.assemblyTime.installKickMinutes ?? DEFAULT_ASSEMBLY_TIME_SETTINGS.installKickMinutes}
      hardware={pricing?.hardware ?? DEFAULT_HARDWARE_SETTINGS}
      cabinets={cabinets}
      onPatch={patchKick}
      onPick={pickKick}
      onWhole={onWorktopBilling && ((billWholeKicks) => onWorktopBilling({ billWholeKicks }))}
    />
  ) : selectedRow && selectedCabinet && pickedFiller ? (
    <div className="mt-3 flex flex-col gap-3 rounded-md border border-orange-500/60 bg-orange-500/5 p-3">
      <p className="text-sm font-medium">
        Парче до стената · {formatMm(fillerBoard(pickedFiller).width)} × {formatMm(fillerBoard(pickedFiller).height)} мм
      </p>
      <FillerWidth label="Отстояние" width={pickedFiller.width} onWidth={(mm) => setFiller(pickedFiller.by, pickedFiller.side, mm)} />
      <p className="text-xs text-[var(--color-muted-foreground)]">Следва шкафа до него и е в цвета на вратите му.</p>
    </div>
  ) : selectedRow && selectedCabinet && isWorktopType(selectedCabinet.typeId) ? (
    <WorktopEditor
      key={selectedCabinet.id}
      params={selectedCabinet.params}
      hardware={pricing?.hardware ?? DEFAULT_HARDWARE_SETTINGS}
      cabinets={cabinets}
      onBilling={onWorktopBilling}
      onSize={(to) => resizeSelected(selectedRow, to)}
      finishes={finishes}
      onColor={onSetFinish && ((id) => onSetFinish([selectedCabinet.id], 'worktop', id))}
      onSplashPrice={onSplashPrice}
      onStripPrice={onWaterStripPrice}
      sinkMinutes={pricing?.assemblyTime.installSinkMinutes ?? DEFAULT_ASSEMBLY_TIME_SETTINGS.installSinkMinutes}
      hobMinutes={pricing?.assemblyTime.installHobMinutes ?? DEFAULT_ASSEMBLY_TIME_SETTINGS.installHobMinutes}
      splashNote={pickedTop ? splashNote(pickedTop) : ''}
      onSplashColor={onSetFinish && ((id) => onSetFinish([selectedCabinet.id], 'splash', id))}
      onSplash={(patch) => {
        if (!pickedTop) return
        setNote('')
        onResizeCabinet?.(selectedCabinet.id, { ...pickedTop.params, ...patch }, room.pieces)
      }}
      splashHeight={kitchen.kitchenSplashMm}
      canSplash={!!pickedTop && backOnWall(room, { params: pickedTop.params, piece: pickedTop.row })}
      warnings={(item) => (pickedTop ? itemWarnings(pickedTop.seat, pickedTop.under, pickedTop.params.items, item) : [])}
      onItem={(what, old) => pickedTop && putItem(pickedTop, what, old)}
      onItemPlace={(item, at) => {
        const next = pickedTop && movedItem(pickedTop.seat, pickedTop.under, pickedTop.params.items, item, at)
        if (next) setItems(pickedTop, pickedTop.params.items.map((other) => (other.id === next.id ? next : other)))
      }}
      onItemPatch={(next) => pickedTop && setItems(pickedTop, pickedTop.params.items.map((other) => (other.id === next.id ? next : other)))}
      onItemRemove={(id) => pickedTop && setItems(pickedTop, pickedTop.params.items.filter((other) => other.id !== id))}
      onPrice={onWorktopPrice}
      onRemove={removeSelected}
    />
  ) : selected && (
    <>
    {washer && selectedCabinet && selectedRow && onResizeCabinet && (
      <DishwasherEditor
        params={washer}
        onWidth={(w) => resizeSelected(selectedRow, { w: w + dishwasherLegsMm(washer) })}
        onPatch={(patch) => onResizeCabinet(selectedCabinet.id, { ...washer, ...patch }, room.pieces)}
      />
    )}
    {selectedCabinet && selectedRow && onResizeCabinet && isFridgeType(selectedCabinet.typeId) && (
      <FridgeEditor
        params={selectedCabinet.params}
        onWidth={(w) => resizeSelected(selectedRow, { w })}
        onPatch={(patch) => onResizeCabinet(selectedCabinet.id, { ...selectedCabinet.params, ...patch }, room.pieces)}
      />
    )}
    {applianceHosts.length > 0 && onResizeCabinet && (
      <div className="mt-3 flex flex-col gap-2 rounded-md border border-orange-500/60 bg-orange-500/5 p-3">
        <Label>Уреди</Label>
        {applianceHosts.map((host) => (
          <ApplianceChoice
            key={host.cabinetId}
            typeId={host.typeId}
            params={host.params}
            onChange={(appliances) => onResizeCabinet(host.cabinetId, { ...host.params, appliances }, room.pieces)}
          />
        ))}
        <p className="text-xs text-[var(--color-muted-foreground)]">Купува ги клиентът и не са в цената. Смята се само слагането.</p>
      </div>
    )}
    {canFill && selectedRow && (
      <div id="wall-filler" className="mt-3 rounded-md border border-orange-500/60 bg-orange-500/5 p-3">
        <p className="text-sm font-medium">Парче до стената</p>
        <div className="mt-2 flex flex-col gap-3">
          {(['left', 'right'] as const).map((side) => (
            <FillerWidth
              key={side}
              label={side === 'left' ? 'Отляво' : 'Отдясно'}
              width={fillers[side] ? parseFillerParams(fillers[side].params).width : 0}
              onWidth={(mm) => setFiller(selectedRow.piece.id, side, mm)}
            />
          ))}
          <p className="text-xs text-[var(--color-muted-foreground)]">
            Държи шкафа настрани от стената, за да не се удрят вратите в нея или в перваза. Наравно е с вратите и е в техния цвят. Шкафовете по стената се отместват сами.
          </p>
        </div>
      </div>
    )}
    {selectedCabinet?.typeId === KITCHEN_WALL_TYPE_ID && selectedRow && onResizeCabinet && (
      <HoodEditor
        params={selectedCabinet.params}
        overWorktop={pickedHood}
        otherDepths={otherDepths(selectedCabinet).length}
        hoodDepth={hoodDepthOf(selectedCabinet.params)}
        onHoodDepth={(mm) => layDepths({ cabinetId: selectedCabinet.id, params: selectedCabinet.params }, room.pieces, mm)}
        minutes={pricing?.assemblyTime.installHoodMinutes ?? DEFAULT_ASSEMBLY_TIME_SETTINGS.installHoodMinutes}
        onPatch={(patch) => setHood(selectedCabinet, patch)}
        onEvenDepths={() => evenDepths(selectedCabinet)}
        pipe={
          <DuctEditor
            room={room}
            vent={vent}
            plan={duct}
            turn={selectedRow.piece.turn}
            own={ductHood(standing)?.cabinetId === selectedCabinet.id}
            nameOf={nameOfCabinet}
            onPipe={setPipe}
          />
        }
      />
    )}
    <PieceEditor
      sizes={selectedSizes}
      sizeNote={
        selectedCabinet
          ? [
              selectedCabinet.typeId === 'kitchen-base' ? 'Височината е без крачетата.' : '',
              roomHood && selectedCabinet.typeId === KITCHEN_WALL_TYPE_ID && hoodDrop(selectedCabinet.typeId, selectedCabinet.params) === 0 ? 'Дълбочината върви по абсорбатора.' : '',
              washer ? 'Ширината е мястото за машината, без крака. Височината е от пода до плота.' : '',
              selectedCabinet.params.bottlePullout === true ? 'Ширината е за механизма: винаги 160 мм.' : '',
              selectedCabinet.params.bottlePullout === true && pricing && !(pricing.hardware.bottlePulloutEur > 0) ? 'Механизмът още е без цена и не влиза в сметката. Напиши я в Настройки.' : '',
              selectedCabinet.typeId === 'bed' ? 'Височината на леглото е в „Редактирай шкафа“.' : '',
              selectedRow && columnOf(selectedRow.piece.id, standing).length > 1 ? 'Колона: ширината и дълбочината се сменят и на двата шкафа.' : '',
              selectedCabinet.quantity > 1 ? `Шкафът е в ${selectedCabinet.quantity} бр.: сменят се всички.` : '',
            ]
              .filter(Boolean)
              .join(' ')
          : ''
      }
      lockHeight={selectedCabinet?.typeId === 'bed'}
      lockWidth={selectedCabinet?.params.bottlePullout === true}
      onSize={(to) => selectedRow && resizeSelected(selectedRow, washer && to.w != null ? { ...to, w: to.w + dishwasherLegsMm(washer) } : to)}
      row={selectedRow}
      roomWidth={room.width}
      roomDepth={room.depth}
      room={room}
      onPatch={(patch) => patchPiece(selected, patch)}
      onEdit={washer || (selectedCabinet && isFridgeType(selectedCabinet.typeId)) ? undefined : onEditCabinet}
      onRemove={removeSelected}
    />
    </>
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
    <div className="flex w-fit max-w-full flex-wrap overflow-hidden rounded-md border border-[var(--color-border)]" role="group" aria-label="Светлина">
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
      {light.lit > 0 && (
      <button
        type="button"
        aria-pressed={ledOn}
        className={`flex items-center gap-1 border-l border-[var(--color-border)] px-2.5 py-1.5 text-sm ${
          ledOn ? 'bg-[var(--color-primary)] text-[var(--color-primary-foreground)]' : 'hover:bg-[var(--color-muted)]'
        }`}
        title="Лед осветлението под горните шкафове"
        onClick={() => setLedOn((on) => !on)}
      >
        {ledOn ? <Lightbulb className="h-4 w-4" /> : <LightbulbOff className="h-4 w-4" />}
        {ledOn ? 'Лед: вкл.' : 'Лед: изкл.'}
      </button>
      )}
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
    const onWorktop = followsCabinets(selectedCabinet?.typeId ?? '') || isFillerType(selectedCabinet?.typeId ?? '')
    const newCabinet = sketch && !sketch.live ? sketch : null
    const pickedOpening = openings.find((opening) => opening.id === selectedOpening) ?? null
    // What the side panel is about right now. Nothing: the room has the whole screen.
    const shown = newCabinet
      ? 'new'
      : panel === 'colors' && onSwapColor
        ? 'colors'
        : panel === 'sizes' && onKitchenSizes
        ? 'sizes'
        : panel && selectedRow
          ? 'piece'
          : panel && pickedOpening
            ? 'opening'
            : panel === 'room' || ((panel === 'even' || panel === 'led') && onResizeCabinet)
              ? panel
              : null
    const roomTab = shown === 'room' || shown === 'colors' || shown === 'sizes'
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
              group={stripGroup}
              onGroup={setStripGroup}
              cabinets={cabinets}
              finishes={finishes}
              onClose={() => setStripOpen(false)}
              onTap={(item) => putFromStrip(item, null)}
              onDragOver={(item, at) => {
                const point = at && roomPoint(at)
                const spot = point && spotFor(item, point)
                setGhost(spot ? { x: spot.x, y: spot.y, w: spot.w, d: spot.d } : null)
              }}
              onDrop={(item, at) => {
                const point = roomPoint(at)
                if (point) putFromStrip(item, point)
              }}
              actions={
                stripGroup === 'Горни' && onResizeCabinet ? (
                  <Button type="button" size="sm" variant="outline" onClick={openEven}>
                    Еднакви врати
                  </Button>
                ) : (
                  onLayWorktops && (
                    <Button type="button" size="sm" variant="outline" onClick={layWorktops}>
                      Сложи плот
                    </Button>
                  )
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
                      {onLayWorktops && (
                        <>
                          <MenuTile
                            icon={BrickWall}
                            label="Гръб"
                            title="Гръб на кухнята: плоскост на стената над плота"
                            onClick={() => {
                              setMenu(null)
                              addSplash()
                            }}
                          />
                          <MenuTile
                            icon={AlignEndHorizontal}
                            label="Цокъл"
                            title="Цокъл пред крачетата на долните шкафове"
                            onClick={() => {
                              setMenu(null)
                              layKicks()
                            }}
                          />
                          <MenuTile
                            icon={PanelLeft}
                            label="Парче до стената"
                            title="Отстояние от стената, за да не се удрят вратите в перваза"
                            onClick={() => {
                              setMenu(null)
                              showFiller()
                            }}
                          />
                          <MenuTile
                            icon={Minus}
                            label="Водобран"
                            title="Водобран на плота, до стената"
                            onClick={() => {
                              setMenu(null)
                              addStrip()
                            }}
                          />
                          <MenuTile
                            icon={Droplets}
                            label="Мивка"
                            onClick={() => {
                              setMenu(null)
                              addItem({ kind: 'sink', drainer: 'none', color: SINK_COLORS[0].color })
                            }}
                          />
                          <MenuTile
                            icon={CookingPot}
                            label="Котлони"
                            onClick={() => {
                              setMenu(null)
                              addItem({ kind: 'hob', burners: 4 })
                            }}
                          />
                        </>
                      )}
                      {onResizeCabinet && (
                        <MenuTile
                          icon={Columns3}
                          label="Еднакви врати"
                          title="Преоразмерява горните шкафове, за да станат вратите им еднакви"
                          onClick={openEven}
                        />
                      )}
                      {onResizeCabinet && (
                        <MenuTile icon={Lightbulb} label="Лед осветление" title="Лента под горните шкафове, в задния край" onClick={() => openKitchen('led')} />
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
                      {onSwapColor && (
                        <MenuTile
                          icon={Palette}
                          label="Цветове"
                          onClick={() => {
                            setMenu(null)
                            setStripOpen(false)
                            setPanel('colors')
                          }}
                        />
                      )}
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
                          : shown === 'even'
                            ? 'Еднакви врати на горните'
                            : shown === 'led'
                            ? 'Лед осветление'
                            : 'Стая'}
                  </h3>
                  <button type="button" className="rounded p-1 hover:bg-[var(--color-muted)]" aria-label="Затвори панела" onClick={closePanel}>
                    <X className="h-5 w-5" />
                  </button>
                </div>
              </SheetBar>
              {roomTab && (onSwapColor || onKitchenSizes) && (
                <div className="mb-3 flex overflow-hidden rounded-md border border-[var(--color-border)]" role="group" aria-label="Какво се настройва">
                  {(
                    [
                      ['room', 'Стаята', true],
                      ['sizes', 'Размери на кухнята', !!onKitchenSizes],
                      ['colors', 'Цветове на мебелите', !!onSwapColor],
                    ] as const
                  ).filter(([, , on]) => on).map(([id, label]) => (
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
              ) : shown === 'sizes' && onKitchenSizes ? (
                <div className="space-y-3">
                  {KITCHEN_FIELDS.map(({ key, label }) => (
                    <label key={key} className="flex items-center justify-between gap-3 text-sm">
                      {label}
                      <DraftNumber
                        id={key}
                        className="h-9 w-24 text-center"
                        inputMode="numeric"
                        value={key === 'kitchenWallDepthMm' && roomHoodDepth ? roomHoodDepth - frontDoorOverhang(18) : kitchen[key]}
                        onCommit={(mm) => setKitchenSize(key, clampKitchenSize(key, mm))}
                      />
                    </label>
                  ))}
                  <p className="text-xs text-[var(--color-muted-foreground)]">
                    В мм. Долните са с крачетата, без плота. Горните са без вратите. Гърбът е от плота до горните. С тези размери идват новите готови шкафове, сложените не се пипат.
                  </p>
                  {roomHood && (
                    <p className="text-xs text-[var(--color-muted-foreground)]">
                      Има абсорбатор под шкаф: „Горни, дълбочина“ сменя всички горни в стаята, а вратите остават наравно с уреда.
                    </p>
                  )}
                </div>
              ) : shown === 'colors' && onSwapColor ? (
                <>
                {kitchenColors}
                {kitchenColors && <h4 className="mb-2 text-sm font-semibold">Целият проект</h4>}
                <ProjectColors cabinets={cabinets} finishes={finishes} priceEur={projectPriceEur ?? null} onSwap={onSwapColor} />
                </>
              ) : shown === 'led' ? (
                <div className="space-y-3">
                  <p className="text-sm">Лайсна с лед лента и капачка под горните шкафове, в задния край до стената.</p>
                  <LedTone tone={light.tone} onPick={layLed} />
                  {light.lit > 0 && (
                    <Button type="button" size="sm" variant="outline" aria-pressed={ledOn} onClick={() => setLedOn((on) => !on)}>
                      {ledOn ? <Lightbulb className="mr-1 h-4 w-4" /> : <LightbulbOff className="mr-1 h-4 w-4" />}
                      {ledOn ? 'Изключи леда' : 'Включи леда'}
                    </Button>
                  )}
                  {light.places === 0 ? (
                    <p className="text-sm text-[var(--color-muted-foreground)]">Първо сложи горен шкаф. Под абсорбатор лента не се слага.</p>
                  ) : light.lit > 0 ? (
                    <p className="rounded bg-[var(--color-muted)] px-2 py-1 text-sm">
                      {formatMm(light.metres)} м лайсна и лента под {light.lit === 1 ? '1 шкаф' : `${light.lit} шкафа`}, 1 захранване и 1 ключ
                      {pricing &&
                        `: ${formatEur(light.metres * (pricing.hardware.ledStripEurPerM + pricing.hardware.ledProfileEurPerM) + pricing.hardware.ledDriverEur + pricing.hardware.ledSwitchEur)} и ${light.lit * pricing.assemblyTime.installLedMinutes} мин работа`}
                    </p>
                  ) : null}
                  {light.lit > 0 && pricing && onLedProfilePrice && (
                    <div>
                      <Label>Цена на лайсната с капачката (€/метър)</Label>
                      <DraftNumber className="mt-1 w-32" aria-label="Цена на лайсната на метър" value={pricing.hardware.ledProfileEurPerM || ''} onCommit={(n) => onLedProfilePrice(Math.max(0, n))} />
                      {!(pricing.hardware.ledProfileEurPerM > 0) && (
                        <p className="mt-2 rounded bg-amber-400/25 px-2 py-1 text-sm text-amber-800 dark:text-amber-200">Лайсната още е без цена и не влиза в сметката.</p>
                      )}
                    </div>
                  )}
                  {light.places > 0 && (
                    <p className="text-xs text-[var(--color-muted-foreground)]">
                      Важи за всички горни шкафове наведнъж. За само един: „Редактирай шкафа“ → „Лед осветление“. Най-добре се вижда нощем със загасена лампа („Изглед“).
                    </p>
                  )}
                </div>
              ) : shown === 'even' ? (
                <EvenDoors rows={evenRows(room, standing)} nameOf={(id) => `Ш${cabinets.findIndex((cabinet) => cabinet.id === id) + 1}`} onLay={layRow} />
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
                on={roomTab}
                onClick={() => {
                  setMenu(null)
                  setStripOpen(false)
                  setPanel(roomTab ? null : 'room')
                }}
              />
              <BarButton
                icon={copiedRoom ? Check : ClipboardCopy}
                label={copiedRoom ? 'Копирано' : 'За Claude'}
                title="Копирай за Claude: стаята, шкафовете и откъде гледаш. После го постави в чата и напиши какво искаш."
                onClick={() => void copyRoomForClaude()}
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
            {seenFromAbove.map((row) => {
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

/** A hob or sink on the plan, in room mm; `part` is a piece of it, measured from its left front corner. */
function itemOnPlan(
  top: { x: number; y: number; turn: number },
  length: number,
  depth: number,
  item: WorktopItem,
  part?: { x: number; z: number; w: number; d: number },
): { x: number; y: number; w: number; d: number } {
  const size = itemSize(item)
  const own = part ?? { x: 0, z: 0, ...size }
  const x = item.at - size.w / 2 + own.x
  const z = itemFront(item, depth) + own.z
  if (top.turn === 0) return { x: top.x + x, y: top.y + z, w: own.w, d: own.d }
  if (top.turn === 2) return { x: top.x + length - x - own.w, y: top.y + depth - z - own.d, w: own.w, d: own.d }
  if (top.turn === 1) return { x: top.x + z, y: top.y + length - x - own.w, w: own.d, d: own.w }
  return { x: top.x + depth - z - own.d, y: top.y + x, w: own.d, d: own.w }
}

/** A worktop on the plan: only a dashed edge, so the cabinets under it stay in sight. */
function WorktopMarks({ room, rows, selectedId }: { room: RoomPlan; rows: Placed[]; selectedId?: string | null }) {
  return rows
    .filter((row) => row.worktop)
    .map((row) => {
      const on = row.piece.id === selectedId
      const top = row.top ?? parseWorktopParams({})
      const mark = (key: string, spot: { x: number; y: number; w: number; d: number }, round = 0) => (
        <rect
          key={key}
          pointerEvents="none"
          x={INNER_X + spot.x}
          y={INNER_Y + (room.depth - spot.y - spot.d)}
          width={spot.w}
          height={spot.d}
          rx={round}
          fill="none"
          stroke="#1e293b"
          strokeWidth={4}
        />
      )
      return [
        ...top.items.flatMap((item) => {
          const at = (part?: { x: number; z: number; w: number; d: number }) => itemOnPlan(row.piece, top.width, top.depth, item, part)
          const size = itemSize(item)
          const inner =
            item.kind === 'sink'
              ? [mark(`${item.id}-bowl`, at(sinkBowl(item)), 30)]
              : (item.burners === 4 ? [0.27, 0.73] : [0.5]).flatMap((x) =>
                  [0.35, 0.75].map((z) => mark(`${item.id}-${x}-${z}`, at({ x: size.w * x - 90, z: size.d * z - 90, w: 180, d: 180 }), 90)),
                )
          return [mark(item.id, at(), 10), ...inner]
        }),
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
        />,
      ]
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
const KITCHEN_FIELDS: { key: keyof KitchenSizes; label: string }[] = [
  { key: 'kitchenBaseHeightMm', label: 'Долни, височина' },
  { key: 'kitchenBaseDepthMm', label: 'Долни, дълбочина' },
  { key: 'kitchenWallHeightMm', label: 'Горни, височина' },
  { key: 'kitchenWallDepthMm', label: 'Горни, дълбочина' },
  { key: 'kitchenSplashMm', label: 'Гръб, височина' },
]

/** The pieces without these. What stood on one of them comes down to the floor. */
function withoutPieces(pieces: RoomPiece[], gone: ReadonlySet<string>): RoomPiece[] {
  if (gone.size === 0) return pieces
  return pieces.flatMap((piece) => {
    if (gone.has(piece.id)) return []
    if (!piece.on || !gone.has(piece.on)) return [piece]
    const down: RoomPiece = { ...piece, lift: 0 }
    delete down.on
    return [down]
  })
}

function withSeats(pieces: RoomPiece[], seats: { id: string; x: number; y: number; lift: number; turn: RoomPiece['turn'] }[]): RoomPiece[] {
  const byPiece = new Map(seats.map((seat) => [seat.id, seat]))
  return pieces.map((piece) => {
    const seat = byPiece.get(piece.id)
    return seat ? { ...piece, x: Math.round(seat.x), y: Math.round(seat.y), lift: Math.round(seat.lift), turn: seat.turn } : piece
  })
}

/** Every column put together again on its lowest cabinet. */
function seatPieces(pieces: RoomPiece[], sizeOf: (piece: RoomPiece) => { w: number; d: number; h: number }): RoomPiece[] {
  if (!pieces.some((piece) => piece.on)) return pieces
  const rows = pieces.map((piece) => {
    const size = sizeOf(piece)
    return { ...piece, ...pieceSpan(piece.turn, size.w, size.d), h: size.h }
  })
  const seats = rows.flatMap((row) => {
    if (row.on && rows.some((other) => other.id === row.on)) return []
    const column = columnOf(row.id, rows)
    if (column.length < 2) return []
    // Turned by hand on its own (an older save): the sizes follow the lowest one's turn.
    return seatColumn(row, column.map((item) => (item.turn % 2 === row.turn % 2 ? item : { ...item, w: item.d, d: item.w })))
  })
  return withSeats(pieces, seats)
}

/** How big a ready cabinet (or a whole column) stands in the room. */
function stripSize(item: Pick<StripItem, 'cabinet' | 'column'>, cabinets: CabinetInstance[]): { w: number; d: number; h: number } | null {
  if (item.column) {
    const sizes = item.column.map((cabinet) => cabinetOuterSize(cabinet.typeId, cabinet.params))
    return {
      w: Math.max(...sizes.map((size) => size.w)),
      d: Math.max(...sizes.map((size) => size.d)),
      h: sizes.reduce((sum, size) => sum + size.h + size.feet, 0),
    }
  }
  const outer = groupOuterSize(item.cabinet, cabinets)
  return outer && { w: outer.w, d: outer.d, h: outer.h + outer.feet }
}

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
  hardware,
  cabinets,
  onBilling,
  onSize,
  finishes,
  onColor,
  splashHeight,
  splashNote,
  canSplash,
  onSplash,
  onSplashColor,
  onSplashPrice,
  onStripPrice,
  sinkMinutes,
  hobMinutes,
  warnings,
  onItem,
  onItemPlace,
  onItemPatch,
  onItemRemove,
  onPrice,
  onRemove,
}: {
  params: Record<string, unknown>
  hardware: HardwareSettings
  /** The project: another worktop may come out of the same whole one. */
  cabinets: CabinetInstance[]
  onBilling?: (patch: Partial<WorktopBilling>) => void
  onSize: (to: Partial<CabinetSizes>) => void
  finishes: BoardFinish[]
  onColor?: (finishId: string) => void
  /** The kitchen's usual height of the splashback. */
  splashHeight: number
  splashNote: string
  /** The worktop is by a wall. */
  canSplash: boolean
  onSplash: (patch: Partial<WorktopParams>) => void
  onSplashColor?: (finishId: string) => void
  onSplashPrice?: (eurPerMeter: number) => void
  onStripPrice?: (eurPerMeter: number) => void
  sinkMinutes: number
  hobMinutes: number
  warnings: (item: WorktopItem) => string[]
  /** A new hob or sink, or another kind in place of the old one. */
  onItem: (what: WorktopHob | WorktopSink, old?: WorktopItem) => void
  /** Its middle from the left end of the worktop. */
  onItemPlace: (item: WorktopItem, at: number) => void
  onItemPatch: (item: WorktopItem) => void
  onItemRemove: (id: string) => void
  onPrice?: (eurPerMeter: number) => void
  onRemove: () => void
}) {
  const top = parseWorktopParams(params)
  const costs = worktopCosts(top, hardware, cabinets)
  const stripMm = Object.values(stripLengths(top)).reduce((sum, mm) => sum + mm, 0)
  const ownPrice = onBilling && ((key: string, eur: number) => {
    const worktopPricesEur = { ...hardware.worktopPricesEur }
    if (eur > 0) worktopPricesEur[key] = eur
    else delete worktopPricesEur[key]
    onBilling({ worktopPricesEur })
  })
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
      <WorktopPrice
        word="плот"
        cost={costs.top}
        deep={top.depth}
        length={top.width}
        eurPerMeter={hardware.worktopEurPerM}
        onWhole={onBilling && ((billWholeWorktops) => onBilling({ billWholeWorktops }))}
        onPrice={ownPrice}
        onMeterPrice={onPrice}
      />
      {onColor && (
        <ColorRow
          label="Цвят на плота"
          value={top.finishId}
          finishes={finishes}
          plain="Дъб"
          plainColor={DEFAULT_WORKTOP_COLOR}
          from="worktops"
          note={<WorktopStockNote finishId={top.finishId} thickness={top.height} onThickness={(h) => onSize({ h })} />}
          onPick={onColor}
        />
      )}
      {top.splash ? (
        <div className="w-full space-y-2 rounded-md border border-[var(--color-border)] p-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-medium">
              Гръб · {formatMm(splashLength(top))} × {formatMm(top.splashHeight)} × {formatMm(splashThickness(top))} мм
            </p>
            <Button type="button" size="sm" variant="ghost" aria-label="Махни гърба" onClick={() => onSplash({ splash: false })}>
              Махни
            </Button>
          </div>
          <StepSize label="Височина на гърба" value={top.splashHeight} onChange={(mm) => onSplash({ splashHeight: Math.max(50, Math.min(2000, mm)) })} />
          {costs.splash && (
            <WorktopPrice
              word="гръб"
              cost={costs.splash}
              deep={top.splashHeight}
              length={splashLength(top)}
              eurPerMeter={hardware.splashEurPerM}
              onWhole={onBilling && ((billWholeSplashes) => onBilling({ billWholeSplashes }))}
              onPrice={ownPrice}
              onMeterPrice={onSplashPrice}
            />
          )}
          {splashNote && <p className="rounded bg-amber-400/25 px-2 py-1 text-sm text-amber-800 dark:text-amber-200">{splashNote}</p>}
          {onSplashColor && (
            <ColorRow
              label="Цвят на гърба"
              value={top.splashFinishId}
              finishes={finishes}
              plain="Като плота"
              plainColor={top.color}
              from="panels"
              note={<SplashStockNote finishId={top.splashFinishId || top.finishId} height={top.splashHeight} likeWorktop={!top.splashFinishId} />}
              onPick={onSplashColor}
            />
          )}
          {top.splashCuts.length > 0 && (
            <p className="text-xs text-[var(--color-muted-foreground)]">
              {top.splashCuts.length === 1 ? 'Има 1 изрез' : `Има ${top.splashCuts.length} изреза`} за прозорец, контакт или ключ на стената.
            </p>
          )}
        </div>
      ) : (
        canSplash && (
          <Button type="button" size="sm" variant="outline" onClick={() => onSplash({ splash: true, splashHeight })}>
            Сложи гръб
          </Button>
        )
      )}
      <div id="water-strip" className="w-full space-y-2 rounded-md border border-[var(--color-border)] p-2">
        <p className="text-sm font-medium">Водобран{stripMm > 0 ? ` · ${formatMm(stripMm)} мм` : ''}</p>
        <div className="flex flex-wrap gap-1" role="group" aria-label="Водобран">
          {(['stripBack', 'stripLeft', 'stripRight'] as const).map((side) => (
            <Button key={side} type="button" size="sm" variant={top[side] ? 'default' : 'outline'} aria-pressed={top[side]} onClick={() => onSplash({ [side]: !top[side] })}>
              {STRIP_NAMES[side][0]!.toUpperCase() + STRIP_NAMES[side].slice(1)}
            </Button>
          ))}
        </div>
        {stripMm > 0 && onStripPrice && (
          <div>
            <Label>Цена на водобрана (€/метър)</Label>
            <DraftNumber className="mt-1 w-32" aria-label="Цена на водобрана на метър" value={hardware.waterStripEurPerM || ''} onCommit={(n) => onStripPrice(Math.max(0, n))} />
            {!(hardware.waterStripEurPerM > 0) && (
              <p className="mt-2 rounded bg-amber-400/25 px-2 py-1 text-sm text-amber-800 dark:text-amber-200">Водобранът още е без цена и не влиза в сметката.</p>
            )}
          </div>
        )}
      </div>
      {top.items.map((item) => {
        const wrong = warnings(item)
        const size = itemSize(item)
        return (
          <div key={item.id} className="w-full space-y-2 rounded-md border border-[var(--color-border)] p-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-medium">
                {item.kind === 'hob' ? 'Котлони' : 'Мивка'} · {formatMm(size.w)} × {formatMm(size.d)} мм
                <span className="block text-xs font-normal text-[var(--color-muted-foreground)]">Слагането е {formatMm(item.kind === 'hob' ? hobMinutes : sinkMinutes)} мин, {item.kind === 'hob' ? 'самите котлони не са' : 'самата мивка не е'} в цената.</span>
              </p>
              <Button type="button" size="sm" variant="ghost" aria-label={item.kind === 'hob' ? 'Махни котлоните' : 'Махни мивката'} onClick={() => onItemRemove(item.id)}>
                Махни
              </Button>
            </div>
            {item.kind === 'hob' ? (
              <div className="flex gap-1" role="group" aria-label="Брой котлони">
                {([2, 4] as const).map((burners) => (
                  <Button key={burners} type="button" size="sm" variant={item.burners === burners ? 'default' : 'outline'} aria-pressed={item.burners === burners} onClick={() => item.burners !== burners && onItem({ kind: 'hob', burners }, item)}>
                    {burners} котлона
                  </Button>
                ))}
              </div>
            ) : (
              <>
                <div>
                  <Label>Място за чиниите</Label>
                  <div className="mt-1 flex flex-wrap gap-1" role="group" aria-label="Място за чиниите">
                    {(
                      [
                        ['left', 'Отляво'],
                        ['none', 'Без'],
                        ['right', 'Отдясно'],
                      ] as const
                    ).map(([drainer, label]) => (
                      <Button key={drainer} type="button" size="sm" variant={item.drainer === drainer ? 'default' : 'outline'} aria-pressed={item.drainer === drainer} onClick={() => item.drainer !== drainer && onItem({ kind: 'sink', drainer, color: item.color }, item)}>
                        {label}
                      </Button>
                    ))}
                  </div>
                </div>
                <div>
                  <Label>Цвят на мивката</Label>
                  <div className="mt-1 flex flex-wrap gap-2">
                    {SINK_COLORS.map(({ name, color }) => (
                      <button
                        key={color}
                        type="button"
                        title={name}
                        aria-label={name}
                        aria-pressed={item.color === color}
                        className="h-9 w-9 rounded-md"
                        style={{ background: color, boxShadow: item.color === color ? '0 0 0 2px var(--color-card), 0 0 0 4px #f97316' : '0 0 0 1px var(--color-border)' }}
                        onClick={() => onItemPatch({ ...item, color })}
                      />
                    ))}
                  </div>
                </div>
              </>
            )}
            <StepSize label="Средата от левия край" value={item.at} onChange={(at) => onItemPlace(item, at)} />
            {wrong.length > 0 && <p className="rounded bg-amber-400/25 px-2 py-1 text-sm text-amber-800 dark:text-amber-200">{wrong.join(' ')}</p>}
          </div>
        )
      })}
      {top.items.length > 0 && <p className="w-full text-xs text-[var(--color-muted-foreground)]">В 3D ги хващаш и ги влачиш по плота. Те не са в цената.</p>}
      <div className="flex w-full flex-wrap gap-2">
        {!top.items.some((item) => item.kind === 'sink') && (
          <Button type="button" size="sm" variant="outline" onClick={() => onItem({ kind: 'sink', drainer: 'none', color: SINK_COLORS[0].color })}>
            Сложи мивка
          </Button>
        )}
        {!top.items.some((item) => item.kind === 'hob') && (
          <Button type="button" size="sm" variant="outline" onClick={() => onItem({ kind: 'hob', burners: 4 })}>
            Сложи котлони
          </Button>
        )}
      </div>
      <Button type="button" variant="ghost" onClick={onRemove}>
        Махни плота
      </Button>
    </div>
  )
}

/** How far a cabinet is from the wall: the width of the board between the two. */
function FillerWidth({ label, width, onWidth }: { label: string; width: number; onWidth: (mm: number) => void }) {
  return (
    <div>
      <Label>{label}</Label>
      <div className="mt-1 flex flex-wrap items-center gap-1">
        {[0, ...FILLER_WIDTHS_MM].map((mm) => (
          <Button key={mm} type="button" size="sm" variant={width === mm ? 'default' : 'outline'} aria-pressed={width === mm} onClick={() => width !== mm && onWidth(mm)}>
            {mm === 0 ? 'Без' : mm}
          </Button>
        ))}
        <DraftNumber
          className="h-9 w-20"
          inputMode="numeric"
          aria-label={`${label}, друга широчина в мм`}
          placeholder="друга"
          value={width || ''}
          onCommit={(mm) => mm !== width && onWidth(mm <= 0 ? 0 : Math.round(Math.min(FILLER_LIMITS_MM.max, Math.max(FILLER_LIMITS_MM.min, mm))))}
        />
      </div>
    </div>
  )
}

/** A fridge standing on its own: its width, colour and the side its doors are hinged on. */
function FridgeEditor({ params, onWidth, onPatch }: { params: Record<string, unknown>; onWidth: (mm: number) => void; onPatch: (patch: Record<string, unknown>) => void }) {
  const p = parseFridgeParams(params)
  const choice = (label: string, options: { key: string; text: string; on: boolean; pick: () => void }[]) => (
    <div>
      <Label>{label}</Label>
      <div className="mt-1 flex flex-wrap gap-1">
        {options.map((option) => (
          <Button key={option.key} type="button" size="sm" variant={option.on ? 'default' : 'outline'} aria-pressed={option.on} onClick={() => !option.on && option.pick()}>
            {option.text}
          </Button>
        ))}
      </div>
    </div>
  )
  return (
    <div className="mt-3 flex flex-wrap items-end gap-3 rounded-md border border-orange-500/60 bg-orange-500/5 p-3">
      {choice('Широчина', FRIDGE_WIDTHS_MM.map((mm) => ({ key: String(mm), text: String(mm), on: p.width === mm, pick: () => onWidth(mm) })))}
      {choice('Цвят', (Object.keys(FRIDGE_LOOKS) as FridgeLook[]).map((look) => ({ key: look, text: FRIDGE_LOOKS[look], on: p.look === look, pick: () => onPatch({ look }) })))}
      {p.width < FRIDGE_SIDE_BY_SIDE_MM &&
        choice('Панти', [
          { key: 'left', text: 'Отляво', on: p.hinge === 'left', pick: () => onPatch({ hinge: 'left' }) },
          { key: 'right', text: 'Отдясно', on: p.hinge === 'right', pick: () => onPatch({ hinge: 'right' }) },
        ])}
      <p className="w-full text-xs text-[var(--color-muted-foreground)]">Хладилникът го купува клиентът и не е в цената. Смята се само слагането.</p>
    </div>
  )
}

/** What a dishwasher has and other cabinets do not: built in or standing, its width, the leg at the end. */
function DishwasherEditor({
  params,
  onWidth,
  onPatch,
}: {
  params: Record<string, unknown>
  /** The clear place for the machine. */
  onWidth: (mm: number) => void
  onPatch: (patch: Record<string, unknown>) => void
}) {
  const p = parseDishwasherParams(params)
  const opening = dishwasherOpening(params)
  const choice = (on: boolean) => (on ? 'default' : 'outline')
  return (
    <div className="mt-3 flex flex-wrap items-end gap-3 rounded-md border border-orange-500/60 bg-orange-500/5 p-3">
      <div>
        <Label>Миялна машина</Label>
        <div className="mt-1 flex gap-1">
          <Button type="button" size="sm" variant={choice(!p.builtIn)} aria-pressed={!p.builtIn} onClick={() => p.builtIn && onPatch({ builtIn: false })}>
            Невградена
          </Button>
          <Button type="button" size="sm" variant={choice(p.builtIn)} aria-pressed={p.builtIn} onClick={() => !p.builtIn && onPatch({ builtIn: true })}>
            За вграждане
          </Button>
        </div>
      </div>
      <div>
        <Label>Размер на машината</Label>
        <div className="mt-1 flex gap-1">
          {DISHWASHER_WIDTHS_MM.map((mm) => (
            <Button key={mm} type="button" size="sm" variant={choice(opening === mm)} aria-pressed={opening === mm} onClick={() => opening !== mm && onWidth(mm)}>
              {mm}
            </Button>
          ))}
        </div>
      </div>
      <div>
        <Label htmlFor="end-leg">Крак в края</Label>
        <select
          id="end-leg"
          className="mt-1 block h-9 rounded-md border border-[var(--color-input)] bg-[var(--color-background)] px-2 text-sm"
          value={p.leg}
          onChange={(event) => onPatch({ leg: parseEndLeg(event.target.value) })}
        >
          <option value="auto">Сам, където е празно</option>
          <option value="left">Отляво</option>
          <option value="right">Отдясно</option>
          <option value="both">От двете страни</option>
          <option value="none">Без крак</option>
        </select>
      </div>
      <p className="w-full text-xs text-[var(--color-muted-foreground)]">
        {p.builtIn ? 'Прави се само челото, то се хваща на вратата на машината.' : 'Стои между шкафовете, без корпус и без чело.'}
        {p.legLeft || p.legRight ? ` ${p.legLeft && p.legRight ? 'Краката са' : 'Кракът е'} ${formatMm(p.depth)} × ${formatMm(p.height)} мм.` : ''}
      </p>
    </div>
  )
}

/** Hoods are made to hang at least this far over an electric and over a gas hob. */
const HOOD_OVER_HOB_MM = { electric: 650, gas: 750 }

/** Puts a cooker hood under a wall cabinet: the opening in its bottom and shelves, and the time to fit it. */
function HoodEditor({
  params,
  overWorktop,
  otherDepths,
  hoodDepth,
  onHoodDepth,
  minutes,
  onPatch,
  onEvenDepths,
  pipe,
}: {
  params: Record<string, unknown>
  /** From the worktop to the hood. Null: there is no worktop under it. */
  overWorktop: number | null
  /** How many of the other wall cabinets are not as deep. */
  otherDepths: number
  /** From the wall to the doors' faces: the depth of a hood under the cabinet. */
  hoodDepth: number
  onHoodDepth: (mm: number) => void
  minutes: number
  onPatch: (patch: Partial<KitchenWallParams>) => void
  onEvenDepths: () => void
  /** Where its pipe goes into the wall. */
  pipe: ReactNode
}) {
  const p = parseKitchenWallParams(params)
  const under = p.hasHood && p.hoodShape === 'round'
  const builtIn = p.hasHood && p.hoodShape === 'rect'
  const hole = wallBottomHole(p, p.width - p.thickness * 2, p.depth)
  const choice = (on: boolean) => (on ? 'default' : 'outline')
  return (
    <div className="mt-3 flex flex-wrap items-end gap-3 rounded-md border border-orange-500/60 bg-orange-500/5 p-3">
      <div>
        <Label>Абсорбатор</Label>
        <div className="mt-1 flex gap-1" role="group" aria-label="Абсорбатор">
          <Button type="button" size="sm" variant={choice(!p.hasHood)} aria-pressed={!p.hasHood} onClick={() => p.hasHood && onPatch({ hasHood: false })}>
            Без
          </Button>
          <Button type="button" size="sm" variant={choice(under)} aria-pressed={under} onClick={() => !under && onPatch({ hasHood: true, hoodShape: 'round' })}>
            Под шкафа
          </Button>
          <Button type="button" size="sm" variant={choice(builtIn)} aria-pressed={builtIn} onClick={() => !builtIn && onPatch({ hasHood: true, hoodShape: 'rect', ...builtInHoodHole(p) })}>
            За вграждане
          </Button>
        </div>
      </div>
      {p.hasHood && (
        <>
          <div>
            <Label>Мотори</Label>
            <div className="mt-1 flex gap-1" role="group" aria-label="Мотори на абсорбатора">
              {([1, 2] as const).map((n) => (
                <Button key={n} type="button" size="sm" variant={choice(p.hoodMotors === n)} aria-pressed={p.hoodMotors === n} onClick={() => p.hoodMotors !== n && onPatch({ hoodMotors: n })}>
                  {n === 1 ? 'Единичен' : 'Двоен'}
                </Button>
              ))}
            </div>
          </div>
          <div>
            <Label>Тръба</Label>
            <div className="mt-1 flex gap-1" role="group" aria-label="Тръба на абсорбатора">
              {[120, 150].map((mm) => (
                <Button key={mm} type="button" size="sm" variant={choice(p.hoodDiameter === mm)} aria-pressed={p.hoodDiameter === mm} onClick={() => p.hoodDiameter !== mm && onPatch({ hoodDiameter: mm })}>
                  Ø{mm}
                </Button>
              ))}
            </div>
          </div>
          {builtIn ? (
            <>
              <StepSize label="Изрез, ширина" value={p.hoodRectW} onChange={(mm) => mm > 0 && onPatch({ hoodRectW: mm })} />
              <StepSize label="Изрез, дълбочина" value={p.hoodRectD} onChange={(mm) => mm > 0 && onPatch({ hoodRectD: mm })} />
            </>
          ) : (
            <>
              <StepSize label="Дълбочина на уреда" value={hoodDepth} onChange={(mm) => mm >= 200 && mm <= 700 && onHoodDepth(mm)} />
              <StepSize label="Височина на уреда" value={p.hoodHeight} onChange={(mm) => mm >= 20 && mm <= 500 && onPatch({ hoodHeight: mm })} />
              <p className="w-full text-xs text-[var(--color-muted-foreground)]">Дълбочината на всички горни шкафове върви по уреда: вратите са наравно с предницата му.</p>
            </>
          )}
          {builtIn && otherDepths > 0 && (
            <Button type="button" size="sm" variant="outline" onClick={onEvenDepths}>
              Всички горни дълбоки {formatMm(p.depth)}
            </Button>
          )}
          <p className="w-full text-xs text-[var(--color-muted-foreground)]">
            {p.hoodShape === 'rect'
              ? `Отвор ${formatMm(p.hoodRectW)} × ${formatMm(p.hoodRectD)} мм в дъното${p.shelfCount > 0 && !p.duct ? ` и Ø${formatMm(p.hoodDiameter)} мм в рафтовете` : ''}`
              : `Отвор Ø${formatMm(p.hoodDiameter)} мм в дъното${p.shelfCount > 0 && !p.duct ? ' и в рафтовете' : ''}`}
            . Слагането е {formatMm(minutes)} мин, самият абсорбатор не е в цената.
          </p>
          {pipe}
          {!hole && (
            <p className="w-full text-xs font-medium text-amber-600">Отворът не се събира в дъното. Намали го или увеличи шкафа.</p>
          )}
          {overWorktop != null && overWorktop < HOOD_OVER_HOB_MM.gas && (
            <p className="w-full text-xs font-medium text-amber-600">
              От плота до абсорбатора има {formatMm(overWorktop)} мм. {builtIn ? 'Шкафът' : 'Уредът'} винаги стъпва на гърба: за повече направи гърба по-висок. Повечето абсорбатори искат поне {HOOD_OVER_HOB_MM.electric} мм над ток и {HOOD_OVER_HOB_MM.gas} мм над газ: виж в упътването.
            </p>
          )}
        </>
      )}
    </div>
  )
}

/** The hole in the wall for the hood's pipe, and how the pipe gets to it. */
function DuctEditor({
  room,
  vent,
  plan,
  turn,
  own,
  nameOf,
  onPipe,
}: {
  room: RoomPlan
  vent: RoomOpening | undefined
  plan: DuctPlan | null
  turn: RoomPiece['turn']
  /** The pipe is this hood's: another one in the room has none. */
  own: boolean
  nameOf: (cabinetId: string) => string
  onPipe: (to: { wall?: RoomWall; left?: number; up?: number } | null) => void
}) {
  if (!own) return null
  if (!vent) {
    return (
      <Button type="button" size="sm" variant="outline" onClick={() => onPipe({})}>
        Избери къде е тръбата на стената
      </Button>
    )
  }
  const { behind, left, right } = wallsAround(turn)
  return (
    <div className="w-full space-y-2 rounded-md border border-[var(--color-border)] p-2">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-medium">Тръба на стената</p>
        <Button type="button" size="sm" variant="ghost" aria-label="Махни тръбата" onClick={() => onPipe(null)}>
          Махни
        </Button>
      </div>
      <div className="flex flex-wrap gap-1" role="group" aria-label="Стена на тръбата">
        {(
          [
            [left, 'Лявата стена'],
            [behind, 'Зад шкафа'],
            [right, 'Дясната стена'],
          ] as const
        ).map(([wall, label]) => (
          <Button key={wall} type="button" size="sm" variant={vent.wall === wall ? 'default' : 'outline'} aria-pressed={vent.wall === wall} onClick={() => vent.wall !== wall && onPipe({ wall })}>
            {label}
          </Button>
        ))}
      </div>
      <div className="flex flex-wrap gap-3">
        <StepSize label="От левия край на стената" value={Math.round(pipeFromLeft(room, vent))} onChange={(mm) => onPipe({ left: mm })} />
        <StepSize label="От пода" value={Math.round(vent.sill + vent.height / 2)} onChange={(mm) => onPipe({ up: mm })} />
      </div>
      <p className="text-xs text-[var(--color-muted-foreground)]">Мери се до средата на тръбата, гледано с лице към стената.</p>
      {plan?.problem ? (
        <p className="rounded bg-amber-400/25 px-2 py-1 text-sm text-amber-800 dark:text-amber-200">{plan.problem}</p>
      ) : (
        <p className="text-sm">
          {plan && plan.through.length > 0 ? `Въздуховодът минава през ${plan.through.map(nameOf).join(', ')}.` : 'Въздуховодът стига до тръбата.'} Дупките са в бележките на шкафовете.
        </p>
      )}
      {plan?.warnings.map((text) => (
        <p key={text} className="rounded bg-amber-400/25 px-2 py-1 text-sm text-amber-800 dark:text-amber-200">
          {text}
        </p>
      ))}
    </div>
  )
}

function PieceEditor({
  row,
  sizes,
  sizeNote,
  lockHeight,
  lockWidth,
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
  lockWidth?: boolean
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
          <StepSize label="Ширина" value={sizes.w} disabled={lockWidth} onChange={(w) => onSize({ w })} />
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
