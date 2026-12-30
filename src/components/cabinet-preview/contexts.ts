import { createContext, useContext } from 'react'
import type { PreviewPart } from '@/components/cabinet-preview/props'
import type { DrawFrame } from '@/lib/cabinets/compose'
import type { DoorHinges } from '@/lib/cabinets/door-hinges'
import type { MirrorSpec } from '@/lib/cabinets/mirror'

/** How the cabinet is drawn: said once at the top, heard by every piece of the picture. */
export type Picture = {
  /** Sizes and shelf pins. The coloured picture has none. */
  marks: boolean
  /** The drawing is not looked at, only its pieces go to the 3D picture. */
  model: boolean
  /** The pieces go to a 3D picture someone else keeps (the room), so there is no frame round this one. */
  solidsOnly: boolean
  part: PreviewPart
  hideDoors: boolean
  /** The group drawing writes these sizes once, for each cabinet and for the whole. */
  outerHeight: boolean
  outerWidth: boolean
  /** Another cabinet sits on this top, so the sizes that were there move down. */
  coveredTop: boolean
}

export const PictureContext = createContext<Picture>({
  marks: true,
  model: false,
  solidsOnly: false,
  part: 'all',
  hideDoors: false,
  outerHeight: true,
  outerWidth: true,
  coveredTop: false,
})

export function usePicture(): Picture {
  return useContext(PictureContext)
}

/** What is chosen for this cabinet's doors, drawers and appliances. */
export type Fittings = {
  doorMirror: MirrorSpec | null
  /** The hinge side chosen per door (by door key); doors not in it keep the usual side. */
  doorHinges: DoorHinges
  /** The hinges of doors over a joined cabinet: the inner drawers beside them stand on fillers too. */
  spanHingeLines: number[]
  fillerColor: string
  appliances: { typeId: string; params: Record<string, unknown> } | null
}

export const FittingsContext = createContext<Fittings>({
  doorMirror: null,
  doorHinges: {},
  spanHingeLines: [],
  fillerColor: '#c4a574',
  appliances: null,
})

export function useFittings(): Fittings {
  return useContext(FittingsContext)
}

/** The picture is one piece of a larger drawing, so it has no card of its own. */
export const GroupedPreviewContext = createContext(false)

/** The larger drawing wants to know where on its sheet this cabinet stands. */
export const DrawFrameContext = createContext<((frame: DrawFrame) => void) | null>(null)
