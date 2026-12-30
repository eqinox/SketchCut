import type { CabinetFrame } from '@/components/cabinet-preview/logic/openings'
import { compartmentTags, openingNames, pageNames, shelfNames, type InsideName } from '@/lib/cabinets/compartment-tags'
import { nameTagSize, type DimNumber } from '@/lib/cabinets/dim-numbers'
import type { InsideNames } from '@/lib/cabinets/draw-3d'

type Names = { openings: InsideName[]; pages: InsideName[]; shelves: InsideName[] }

/** What is written by name in this cabinet: its openings, its pages and its fixed shelves. */
export function insideNames({ layout, innerFloorY, innerTopY }: CabinetFrame, show: InsideNames): Names {
  const openings = show.openings === 'names' ? openingNames : show.openings === 'spaces' ? compartmentTags : () => []
  return { openings: openings(layout), pages: show.pages ? pageNames(layout, innerFloorY - innerTopY) : [], shelves: show.shelves ? shelfNames(layout) : [] }
}

export type PlacedName = DimNumber & { key: string; within: NonNullable<DimNumber['within']>; round: boolean }

/** Where the names go on the paper. `most` is the largest letter. */
export function placeNames(frame: CabinetFrame, { openings, pages, shelves }: Names, most: number): PlacedName[] {
  const { cam, T, innerFloorY, pageZ } = frame
  const onPaper = ({ x0, x1, y0, y1 }: InsideName) => {
    const a = cam.proj(T + x0, innerFloorY - y1, pageZ)
    const b = cam.proj(T + x1, innerFloorY - y0, pageZ)
    return { x0: a.x, y0: a.y, x1: b.x, y1: b.y }
  }
  return [
    ...openings.map((name): PlacedName => {
      const within = onPaper(name)
      const [w, h] = [within.x1 - within.x0, within.y1 - within.y0]
      const flat = letterFor(name.label, w, h, most)
      const upright = letterFor(name.label, h, w, most)
      // Along the opening only when it is too narrow for a name that can be read.
      const turned = flat < upright * 0.8
      return {
        key: name.key, label: name.label, x: (within.x0 + within.x1) / 2, y: (within.y0 + within.y1) / 2,
        fontSize: turned ? upright : flat, rotate: turned ? -90 : 0, run: turned ? h : w, within, round: true,
      }
    }),
    // On the page itself, along it.
    ...pages.map((name): PlacedName => {
      const at = onPaper(name)
      const fontSize = letterFor(name.label, at.y1 - at.y0, Infinity, most * 0.8)
      const x = (at.x0 + at.x1) / 2
      const half = nameTagSize(name.label, fontSize).h / 2
      return {
        key: name.key, label: name.label, x, y: (at.y0 + at.y1) / 2, fontSize, rotate: -90, run: at.y1 - at.y0,
        within: { ...at, x0: x - half, x1: x + half }, round: false,
      }
    }),
    // On the shelf itself, along it. When a number is there it may stand right over or under the shelf.
    ...shelves.map((name): PlacedName => {
      const at = onPaper(name)
      const fontSize = letterFor(name.label, at.x1 - at.x0, Infinity, most * 0.8)
      const y = (at.y0 + at.y1) / 2
      const reach = nameTagSize(name.label, fontSize).h * 1.1
      return {
        key: name.key, label: name.label, x: (at.x0 + at.x1) / 2, y, fontSize, rotate: 0, run: at.x1 - at.x0,
        within: { ...at, y0: y - reach, y1: y + reach }, round: false,
      }
    }),
  ]
}

/** The largest letters with which the name and its frame fit. */
function letterFor(label: string, along: number, across: number, most: number): number {
  const one = nameTagSize(label, 1)
  return Math.min(most, (along * 0.94) / one.w, (across * 0.8) / one.h)
}
