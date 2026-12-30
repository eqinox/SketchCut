import { useRef, useState } from 'react'
import type { Box } from '@/components/room-plan/logic/plan-geometry'
import type { KitchenPart } from '@/lib/kitchen-part'
import { usePhoneFold } from '@/lib/phone-fold'
import type { RoomOpeningKind } from '@/lib/room-openings'
import { useGraphicsQuality } from '@/lib/view3d/quality'
import type { RoomStudio } from '@/lib/view3d/room-photo'

const STUDIO_VIEW_KEY = 'sketchcut:studio-view'
export type StudioView = '2d' | 'both' | '3d'
/** What the side panel shows. `pick` is about what is selected, so it goes away with the selection. */
export type StudioPanel = 'pick' | 'room' | 'colors' | 'sizes' | 'even' | 'led'

function savedStudioView(): StudioView {
  try {
    const saved = localStorage.getItem(STUDIO_VIEW_KEY)
    if (saved === '2d' || saved === 'both') return saved
  } catch {
    // nothing remembered
  }
  return '3d'
}

/** What is picked, which tool is on, what is open and how the room is looked at. */
export function useStudioState() {
  const [pen, setPen] = useState<RoomOpeningKind | null>(null)
  const [selected, setSelected] = useState<string | null>(null)
  const [selectedOpening, setSelectedOpening] = useState<string | null>(null)
  /** The project's cabinet chosen in the list over the plan. */
  const [pick, setPick] = useState('')
  const [note, setNote] = useState('')
  // Plan and 3D side by side, like PRO100. The 3D starts hidden: it keeps the computer busy while it is on.
  const [showPhoto, setShowPhoto] = useState(false)
  // Full-screen design mode: the same room and cabinets, laid out like a drawing program.
  const [studio, setStudio] = useState(false)
  /** Room piece waiting for the «only the room, or the list too» answer. */
  const [confirmRemove, setConfirmRemove] = useState<string | null>(null)
  // The design view starts with the 3D alone; the plan beside it is there when asked for, and stays so.
  const [view, setViewNow] = useState<StudioView>(savedStudioView)
  const setView = (next: StudioView) => {
    setViewNow(next)
    try {
      localStorage.setItem(STUDIO_VIEW_KEY, next)
    } catch {
      // not remembered, still used now
    }
  }
  // The design view keeps the whole screen for the room: the side panel shows only when asked for.
  const [panel, setPanel] = useState<StudioPanel | null>(null)
  // The buttons are in two groups that open over the room, one at a time.
  const [menu, setMenu] = useState<'add' | 'view' | null>(null)
  // The strip of ready cabinets under the picture, and where the one being dragged would stand.
  const [stripOpen, setStripOpen] = useState(false)
  /** The part of the strip looked at last: it opens on it again. */
  const [stripGroup, setStripGroup] = useState('')
  /** Whose colours are changed: the whole kitchen's, or only the upper or the lower cabinets'. */
  const [colorPart, setColorPart] = useState<'all' | KitchenPart>('all')
  const [ghost, setGhost] = useState<Box | null>(null)
  const [ghostText, setGhostText] = useState('')
  // «Начертай шкаф»: a rectangle dragged on the plan, in room mm. `live` while the button is held.
  const [drawCabinet, setDrawCabinet] = useState(false)
  const [sketch, setSketch] = useState<(Box & { live: boolean }) | null>(null)
  // «Мести»: in the design view a drag moves a cabinet only while this is on, so looking round
  // a selected cabinet never shifts it by accident. Off when the view opens.
  const [moveOn, setMoveOn] = useState(false)
  // The 3D room's light: the ceiling lamp, day or night outside the window, the blinds.
  const [lampOn, setLampOn] = useState(true)
  const [ledOn, setLedOn] = useState(true)
  const [night, setNight] = useState(false)
  const [blindsDown, setBlindsDown] = useState(true)
  // «Разходка»: walk round the 3D room as in a game (W A S D and the mouse, a thumb stick on a phone).
  const [walk, setWalk] = useState(false)
  // A new quality builds the 3D room again from the start.
  const graphics = useGraphicsQuality()
  // The 3D room on screen, for its „Снимка“ button.
  const [roomStudio, setRoomStudio] = useState<RoomStudio | null>(null)
  // On a phone the room and the drawing fold to their titles.
  const roomFold = usePhoneFold('room')
  const drawingFold = usePhoneFold('drawing')
  const planRef = useRef<HTMLDivElement | null>(null)
  const svgRef = useRef<SVGSVGElement | null>(null)

  /** Which line of which piece's settings is open. */
  const [openPart, setOpenPart] = useState<{ piece: string; part: string } | null>(null)

  const pickPiece = (id: string | null) => {
    setSelected(id)
    setSelectedOpening(null)
  }
  const pickOpening = (id: string) => {
    setSelected(null)
    setSelectedOpening(id)
  }
  const dropPick = () => pickPiece(null)
  /** On a phone the panel and the strip of cabinets take turns, so the room stays in sight. */
  const makeWay = () => {
    if (window.innerWidth < 768) setStripOpen(false)
  }
  /** Picks this piece and opens its panel; `at`: and this part of it. */
  const showPiece = (id: string, at?: string) => {
    pickPiece(id)
    setPanel('pick')
    makeWay()
    if (!at) return
    setOpenPart({ piece: id, part: at })
    window.setTimeout(() => document.getElementById(at)?.scrollIntoView({ block: 'center' }), 150)
  }
  /** No tool for openings and no cabinet being drawn. */
  const dropTools = () => {
    setPen(null)
    setDrawCabinet(false)
    setSketch(null)
  }
  /** A tool from the design view's menu starts on a clear picture. */
  const startTool = () => {
    setMenu(null)
    setPanel(null)
    setStripOpen(false)
    setWalk(false)
    dropPick()
    setNote('')
  }

  return {
    pen, setPen, selected, setSelected, selectedOpening, setSelectedOpening, pick, setPick, note, setNote,
    showPhoto, setShowPhoto, studio, setStudio, confirmRemove, setConfirmRemove, view, setView, panel, setPanel,
    menu, setMenu, stripOpen, setStripOpen, stripGroup, setStripGroup, colorPart, setColorPart,
    ghost, setGhost, ghostText, setGhostText, drawCabinet, setDrawCabinet, sketch, setSketch, moveOn, setMoveOn,
    lampOn, setLampOn, ledOn, setLedOn, night, setNight, blindsDown, setBlindsDown, walk, setWalk,
    graphics, roomStudio, setRoomStudio, roomFold, drawingFold, planRef, svgRef,
    openPart, setOpenPart, pickPiece, pickOpening, dropPick, makeWay, showPiece, dropTools, startTool,
  }
}
export type StudioState = ReturnType<typeof useStudioState>
