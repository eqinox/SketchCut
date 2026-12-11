import type { InteriorLayout } from './zones'

/** One opening inside the cabinet, with the name it is called by in the 3D picture. */
export interface CompartmentTag {
  /** The layout zone the opening is in. */
  zoneIndex: number
  label: string
  /** Centre of the opening: from the inner left side, and up from the inner floor, mm. */
  x: number
  y: number
}

/**
 * Names for the openings, so they can be pointed at: the sides between dividers keep their
 * number (Страна 1, Страна 2), the parts between fixed shelves their name (Горна част), and
 * shelves on pins split them further, numbered top to bottom (Страна 1.1, 1.2 or Отделение 1, 2).
 * Nothing when the cabinet is still one opening.
 */
export function compartmentTags(layout: InteriorLayout): CompartmentTag[] {
  const tags: CompartmentTag[] = []
  layout.zones.forEach((zone, zoneIndex) => {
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
      tags.push({ zoneIndex, label, x: (zone.x0 + zone.x1) / 2, y: zone.y0 + (space.a + space.b) / 2 })
    })
  })
  if (tags.length <= 1) return []
  // Two openings must never answer to the same name: number the repeats 1, 2, 3.
  const seen = new Map<string, number>()
  for (const tag of tags) seen.set(tag.label, (seen.get(tag.label) ?? 0) + 1)
  const counter = new Map<string, number>()
  return tags.map((tag) => {
    if ((seen.get(tag.label) ?? 0) < 2) return tag
    const n = (counter.get(tag.label) ?? 0) + 1
    counter.set(tag.label, n)
    return { ...tag, label: `${tag.label}.${n}` }
  })
}

/** Shorter on a small screen: „Страна 1 · Горна част“ → „Страна 1 горе“. */
function shortName(label: string): string {
  if (label === 'Шкаф') return ''
  return label
    .replace(/ · Горна част$/, ' горе')
    .replace(/ · Долна част$/, ' долу')
    .replace(/ · Средна част$/, ' среда')
    .replace(/^Горна част$/, 'Горе')
    .replace(/^Долна част$/, 'Долу')
    .replace(/^Средна част$/, 'Среда')
}
