import { useContext } from 'react'
import { usePicture } from '@/components/cabinet-preview/contexts'
import { insideNames, placeNames } from '@/components/cabinet-preview/logic/name-places'
import type { CabinetFrame } from '@/components/cabinet-preview/logic/openings'
import { CaptureOnly } from '@/components/cabinet-preview/parts/capture'
import { InsideNamesContext, NameTag } from '@/lib/cabinets/draw-3d'

/** How far behind the front edge the names of the openings stand in 3D, mm. */
const NAME_BEHIND_MM = 60
/** The names of the pages stand lower than the ones beside them, or looked at from the side they cover each other. */
const PAGE_NAME_UP = 0.2

/** The names of the openings, of the pages and of the shelves, over everything else on the drawing. */
export function InsideNames({ frame, fontSize }: { frame: CabinetFrame; fontSize: number }) {
  const { model } = usePicture()
  const names = insideNames(frame, useContext(InsideNamesContext))
  const placed = placeNames(frame, names, fontSize)
  if (!model) return placed.map(({ key, ...tag }) => <NameTag key={key} {...tag} />)
  const { T, innerFloorY, pageZ } = frame
  return [...names.openings, ...names.pages, ...names.shelves].map(({ key, label, x0, x1, y0, y1 }, i) => {
    const { round, rotate } = placed[i]!
    const x = T + (x0 + x1) / 2
    const upright = rotate !== 0
    const y = innerFloorY - (y0 + (y1 - y0) * (round || !upright ? 0.5 : PAGE_NAME_UP))
    const z = round ? pageZ + NAME_BEHIND_MM : pageZ
    return <CaptureOnly key={key} solid={{ kind: 'dim', tag: round ? 'opening' : 'page', turned: upright, label, x0: x, y0: y, z0: z, x1: x, y1: y, z1: z }} />
  })
}
