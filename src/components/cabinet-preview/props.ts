import type { BoardFinish } from '@/lib/board-finishes'
import type { PullSku } from '@/lib/cabinets/pulls'

/** main = the front picture only. extras = the small drawings under it. */
export type PreviewPart = 'all' | 'main' | 'extras'

export interface CabinetPreviewProps {
  typeId?: string
  params: Record<string, unknown>
  className?: string
  /** Extension lines and arrows. Off by default — sizes sit next to the panels. */
  showDimLines?: boolean
  /** Inner openings between partitions and shelves — count depends on the layout. */
  showOpeningDims?: boolean
  /** Draw doors, drawer fronts and drawer faces on the 3D view. */
  showFronts?: boolean
  /** Line drawing, coloured drawing, or a model you can turn. */
  drawStyle?: 'line' | 'color' | 'model'
  /** Hidden, shut, or stood beside the cabinet so the inside shows. */
  doorView?: 'hidden' | 'closed' | 'open'
  carcassColor?: string
  frontColor?: string
  carcassImage?: string
  frontImage?: string
  /** Not used for now: the back is always white inside and bare fibreboard behind. */
  backColor?: string
  backImage?: string
  /** Drop this cabinet's own doors. A door across two cabinets is drawn outside. */
  hideDoors?: boolean
  /** The group drawing shows this height, so the cabinet does not write it again. */
  suppressOuterHeight?: boolean
  /** The group drawing shows this width, so the cabinet does not write it again. */
  suppressOuterWidth?: boolean
  /** A cabinet stands on this top, so depth and width cannot stay there. */
  coveredTop?: boolean
  /** The box above another one. Its legs would sit in the lower cabinet. */
  hideFeet?: boolean
  /** A click in the 3D view chose a handle for one door or drawer. */
  onPullChange?: (key: string, sku: PullSku) => void
  /**
   * Capture hinged doors the way the 3D view does, without starting a second
   * picture. The room photograph uses this so a click can open the door.
   */
  captureSolids?: boolean
  part?: PreviewPart
  /** Workshop boards. A clicked piece takes its colour and photo from one of these. */
  finishes?: BoardFinish[]
}

/** What the drawing of one type is told: the cabinet and what of it to show. */
export type ViewProps = {
  params: Record<string, unknown>
  className?: string
  showDimLines: boolean
  showOpeningDims: boolean
  showFronts: boolean
  openDoors: boolean
  hideFeet: boolean
  /** Of the doors and the drawer fronts. Without it they are plain wood. */
  frontColor?: string
  /** Of the hardboard, on the inside. */
  backColor: string
}
