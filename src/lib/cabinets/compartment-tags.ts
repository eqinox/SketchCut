import { fixedShelfBoards, type InteriorLayout } from './zones'

/** One opening or one page inside the cabinet, with the name it is called by in the picture. */
export interface InsideName {
  key: string
  label: string
  /** From the inner left side, and up from the inner floor, mm. */
  x0: number
  x1: number
  y0: number
  y1: number
}

/** Two of them must never answer to the same name: number the repeats 1, 2, 3. */
function withoutRepeats(names: InsideName[]): InsideName[] {
  const seen = new Map<string, number>()
  for (const { label } of names) seen.set(label, (seen.get(label) ?? 0) + 1)
  const counter = new Map<string, number>()
  return names.map((name) => {
    if ((seen.get(name.label) ?? 0) < 2) return name
    const n = (counter.get(name.label) ?? 0) + 1
    counter.set(name.label, n)
    return { ...name, label: `${name.label}.${n}` }
  })
}

/**
 * The openings between the pages and the fixed shelves, called as in the lists of the dialog
 * (Страна 1, Страна 1.1, Горе). Nothing when the cabinet is still one opening.
 */
export function openingNames(layout: InteriorLayout): InsideName[] {
  if (layout.zones.length <= 1) return []
  return withoutRepeats(
    layout.zones.map(({ id, label, x0, x1, y0, y1 }) => ({ key: id, label: shortName(label) || 'Отделение', x0, x1, y0, y1 })),
  )
}

/** The pages, by their number in „Разделителна страница“. One that comes in pieces is named on the longest. */
export function pageNames(layout: InteriorLayout, innerH: number): InsideName[] {
  const longest = new Map<number, InsideName>()
  const add = (specIndex: number, at: Pick<InsideName, 'x0' | 'x1' | 'y0' | 'y1'>) => {
    const other = longest.get(specIndex)
    if (other && other.y1 - other.y0 >= at.y1 - at.y0) return
    longest.set(specIndex, { key: `page-${specIndex}`, label: `Страница ${specIndex + 1}`, ...at })
  }
  for (const page of layout.partitions) {
    if (page.riseMm == null) add(page.specIndex, { x0: page.xLeft, x1: page.xRight, y0: 0, y1: innerH })
  }
  for (const page of layout.partialPartitions) {
    const y0 = page.y0 ?? 0
    add(page.specIndex, { x0: page.xLeft, x1: page.xRight, y0, y1: y0 + page.height })
  }
  return [...longest.values()]
}

/** The fixed shelves, by their number in „Фиксиран рафт“. One in pieces is named on the widest. */
export function shelfNames(layout: InteriorLayout): InsideName[] {
  return layout.shelves.flatMap((shelf) => {
    const boards = fixedShelfBoards(shelf, layout.columns)
    if (boards.length === 0) return []
    const { x0, x1 } = boards.reduce((widest, board) => (board.x1 - board.x0 > widest.x1 - widest.x0 + 0.5 ? board : widest))
    return [{ key: `shelf-${shelf.specIndex}`, label: `Рафт ${shelf.specIndex + 1}`, x0, x1, y0: shelf.yBottom, y1: shelf.yTop }]
  })
}

/**
 * The openings as they are with the shelves on pins, so that each place can be pointed at in 3D:
 * the shelves split an opening further, numbered top to bottom (Страна 1.1, 1.2 or Отделение 1, 2).
 */
export function compartmentTags(layout: InteriorLayout): InsideName[] {
  const tags: InsideName[] = []
  for (const zone of layout.zones) {
    const height = zone.y1 - zone.y0
    const shelves = [...zone.movable].sort((a, b) => a.yBottom - b.yBottom)
    const spaces: { a: number; b: number }[] = []
    let floor = 0
    for (const shelf of shelves) {
      if (shelf.yBottom > floor + 0.5) spaces.push({ a: floor, b: shelf.yBottom })
      floor = Math.max(floor, shelf.yTop)
    }
    if (height > floor + 0.5) spaces.push({ a: floor, b: height })
    // Top to bottom, the way they are read.
    spaces.sort((p, q) => q.a - p.a)
    const name = shortName(zone.label)
    spaces.forEach((space, i) => {
      let label: string
      if (spaces.length === 1) label = name || 'Отделение'
      else if (!name) label = `Отделение ${i + 1}`
      else if (/^Страна [\d.]+$/.test(name)) label = `${name}.${i + 1}`
      else label = `${name} · ${i + 1}`
      tags.push({ key: `${zone.id}-${i}`, label, x0: zone.x0, x1: zone.x1, y0: zone.y0 + space.a, y1: zone.y0 + space.b })
    })
  }
  return tags.length <= 1 ? [] : withoutRepeats(tags)
}

/** Shorter on a small screen: „Страна 1 · Горна част“ → „Страна 1 горе“. */
export function shortName(label: string): string {
  if (label === 'Шкаф') return ''
  return label
    .replace(/ · Горна част$/, ' горе')
    .replace(/ · Долна част$/, ' долу')
    .replace(/ · Средна част$/, ' среда')
    .replace(/^Горна част$/, 'Горе')
    .replace(/^Долна част$/, 'Долу')
    .replace(/^Средна част$/, 'Среда')
}
