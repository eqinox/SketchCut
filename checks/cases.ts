// First: it listens to the drawing, so it has to be there before anything loads the drawing.
import './inspect'
import { CABINET_TYPES } from '@/lib/cabinets'
import { cabinetPresets } from '@/lib/cabinets/presets'
import { cabinetError, cabinetZones, evenDrawerFronts, zoneDrawerFronts } from '@/lib/cabinets/resize'
import { mergeKneePartitions, parseVanityParams, vanityOpening } from '@/lib/cabinets/vanity'
import { EMPTY_ZONE_FITTINGS } from '@/lib/cabinets/zones'

export type Case = { name: string; typeId: string; params: Record<string, unknown> }

/** The same numbers every time, so a mistake found once is found again. */
function dice(seed: number) {
  let at = seed >>> 0
  const next = () => {
    at = (at + 0x6d2b79f5) >>> 0
    let t = at
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  return {
    chance: (p: number) => next() < p,
    pick: <T,>(list: readonly T[]) => list[Math.floor(next() * list.length)]!,
    whole: (from: number, to: number) => from + Math.floor(next() * (to - from + 1)),
  }
}

/** The knee opening of a vanity stands on dividers, which the dialog adds by itself. */
function withKnee(typeId: string, params: Record<string, unknown>) {
  if (typeId !== 'vanity') return params
  const vanity = parseVanityParams(params)
  const opening = vanityOpening(vanity)
  return opening && !opening.error ? { ...params, partitions: mergeKneePartitions(vanity.partitions, opening.dividers), doorSpan: 'zones' } : params
}

/** The column left open for the legs. No shelf goes there: the rail at its back would be in the way. */
function kneeColumn(typeId: string, params: Record<string, unknown>): number | null {
  if (typeId !== 'vanity') return null
  const vanity = parseVanityParams(params)
  const opening = vanityOpening(vanity)
  if (!opening || opening.error) return null
  return opening.x0 < 1 ? 0 : 1
}

/** Every ready cabinet, as it is dragged into the room. */
export function presetCases(): Case[] {
  const kitchens = [
    { base: 820, baseDepth: 560, wallTop: 2300, wallHeight: 900, wallDepth: 330 },
    { base: 870, baseDepth: 510, wallTop: 2150, wallHeight: 600, wallDepth: 300 },
  ]
  return kitchens.flatMap((heights, i) =>
    cabinetPresets(heights).flatMap((preset) =>
      [{ typeId: preset.typeId, params: preset.params }, ...(preset.above ? [preset.above] : [])].flatMap((one) =>
        CABINET_TYPES.some((type) => type.id === one.typeId) ? [{ name: `${preset.name} (${i + 1})`, typeId: one.typeId, params: withKnee(one.typeId, one.params) }] : [],
      ),
    ),
  )
}

/** Beds: every size, with and without a headboard and a lift mechanism. */
export function bedCases(): Case[] {
  return [900, 1200, 1600, 1800].flatMap((mattressWidth) =>
    [300, 400].flatMap((sideHeight) =>
      [false, true].flatMap((headboard) =>
        [false, true].map((liftMechanism) => ({
          name: `Легло ${mattressWidth}, страница ${sideHeight}${headboard ? ', с табла' : ''}${liftMechanism ? ', с механизъм' : ''}`,
          typeId: 'bed',
          params: { mattressLength: 2000, mattressWidth, sideHeight, headboard, liftMechanism },
        })),
      ),
    ),
  )
}

const SIZES: Record<string, { w: [number, number]; h: [number, number]; d: [number, number] }> = {
  'kitchen-base': { w: [300, 1200], h: [350, 900], d: [350, 600] },
  'kitchen-wall': { w: [300, 1200], h: [350, 1000], d: [250, 400] },
  nightstand: { w: [350, 1200], h: [350, 1000], d: [300, 500] },
  vanity: { w: [1000, 1700], h: [700, 850], d: [380, 550] },
  section: { w: [300, 1800], h: [500, 2500], d: [250, 650] },
  box: { w: [300, 1200], h: [350, 2300], d: [250, 650] },
  wardrobe: { w: [1200, 2700], h: [1800, 2600], d: [500, 700] },
}

/** Cabinets of one type with every option thrown together. Only those the dialog would accept. */
export function randomCases(typeId: string, count: number, seed = 1): Case[] {
  const type = CABINET_TYPES.find((one) => one.id === typeId)!
  const size = SIZES[typeId]!
  const out: Case[] = []
  for (let i = 0; out.length < count && i < count * 12; i++) {
    const r = dice(seed * 100003 + i)
    let params: Record<string, unknown> = {
      ...structuredClone(type.defaultParams),
      width: r.whole(...size.w),
      height: r.whole(...size.h),
      depth: r.whole(...size.d),
      hasBack: r.chance(0.75),
      depthMode: r.pick(['with-door', 'without-door', 'no-doors']),
      shelfCount: r.whole(0, 3),
      shelfFrontInset: r.pick([0, 20, 50, 100]),
    }
    if (typeId === 'kitchen-base') Object.assign(params, { topStyle: r.pick(['rails', 'panel', 'fascia', 'none']), legHeight: r.pick([0, 100, 150]), doorTopGap: r.pick([3, 5, 20]) })
    if (typeId === 'kitchen-wall' && r.chance(0.35)) Object.assign(params, { hasHood: true, hoodShape: r.pick(['round', 'rect']), hoodDiameter: 120 })
    if (typeId === 'nightstand' || typeId === 'vanity' || typeId === 'box') Object.assign(params, { useLegs: r.chance(0.4), legHeight: r.pick([60, 100, 150]), plinthHeight: r.pick([60, 100]), plinthCount: r.pick([1, 2]) })
    if (typeId !== 'kitchen-base' && typeId !== 'kitchen-wall' && typeId !== 'vanity') params.topStyle = r.pick(['panel', 'panel', 'panel', 'none', 'fascia'])
    const sliding = typeId === 'wardrobe' || (typeId === 'section' && Number(params.width) >= 1200 && r.chance(0.4))
    if (sliding) Object.assign(params, { doorStyle: 'sliding', doorCount: 2, slidingDoorCount: Number(params.width) > 2000 ? r.pick([2, 3]) : 2 })
    Object.assign(params, { innerDrawerFronts: r.chance(0.35), innerDoors: !sliding && r.chance(0.2) })
    // The upper track of sliding doors hangs on the top: there is always one.
    if (sliding) params.topStyle = 'panel'
    // Shelves level with the edge of the sides leave no room for a front or a rail between them.
    if ((params.innerDrawerFronts || params.innerDoors || params.topStyle === 'fascia') && params.shelfFrontInset === 0) params.shelfFrontInset = 20
    if (typeId === 'section' || typeId === 'wardrobe') Object.assign(params, { plinthHeight: r.pick([60, 100]), plinthCount: r.pick([1, 2]) })
    if (typeId === 'box' && r.chance(0.6)) Object.assign(params, { useLegs: false, noBase: true, bottomOver: r.chance(0.4), topOver: r.chance(0.4), bottomRaise: r.pick([0, 0, 100, 860]), hangers: r.chance(0.3) })
    if (typeId === 'vanity') Object.assign(params, { knee: r.pick(['none', 'middle', 'left', 'right']), kneeWidth: r.whole(400, 700), legSide: r.pick(['none', 'none', 'left', 'right']) })
    if (r.chance(0.35)) {
      params.partitions = Array.from({ length: Number(params.width) > 900 ? r.whole(1, 2) : 1 }, (_, at) =>
        at === 0 ? { from: 'left', fromFace: 'right', toFace: 'left', offsetMm: r.whole(130, Math.round(Number(params.width) / 2)), fromPartition: null } : { from: 'middle', fromFace: 'right', toFace: 'left', offsetMm: 0, fromPartition: null, gapIndex: 1 },
      )
    }
    /** A shelf is measured between any two faces: over the board, under it. */
    const anyFaces = () => ({ fromFace: r.pick(['top', 'bottom']), toFace: r.pick(['top', 'bottom']) })
    const columns = ((params.partitions as unknown[] | undefined)?.length ?? 0) + 1
    if (r.chance(0.35)) {
      params.fixedShelves = [{ from: r.pick(['bottom', 'top']), ...anyFaces(), offsetMm: r.whole(140, Math.max(150, Math.round(Number(params.height) / 2.5))), columnIndex: r.chance(0.3) ? 0 : null }]
      // A page that ends at the shelf, or stands on it.
      if (columns === 1 && r.chance(0.3)) {
        const place = { from: 'middle', fromFace: 'right', toFace: 'left', offsetMm: 0, fromPartition: null, gapIndex: 0 }
        params.partitions = [{ ...place, ...(r.chance(0.5) ? { stopsAtShelf: 0 } : { startsAtShelf: 0 }) }]
      }
      const shelf = (params.fixedShelves as Record<string, unknown>[])[0]!
      // One shelf over two sides: the page between them ends under it. Or a shelf in one side only.
      if (columns > 1 && r.chance(0.5)) Object.assign(shelf, r.chance(0.7) ? { spanPaths: ['1', '2'], columnIndex: 0 } : { bayPath: '1', columnIndex: 0 })
      // A second one, measured from the first.
      const page = (params.partitions as Record<string, unknown>[] | undefined)?.find((one) => one.stopsAtShelf != null || one.startsAtShelf != null)
      if (r.chance(page ? 0.7 : 0.35)) {
        ;(params.fixedShelves as unknown[]).push({ ...shelf, from: r.pick(['bottom', 'top']), ...anyFaces(), offsetMm: r.whole(100, 260), fromShelf: 0 })
        // The page was there before it, after it, or nobody knows (saved before the order was kept).
        if (page) Object.assign(page, r.pick([{ afterShelves: 1 }, { afterShelves: 2 }, {}]))
      }
    } else if (columns > 1 && r.chance(0.25)) {
      // A side divided once more: 1.1 and 1.2, with one shelf over both or in one of them.
      const pages = params.partitions as Record<string, unknown>[]
      params.partitions = [...pages, { from: 'middle', fromFace: 'right', toFace: 'left', offsetMm: 0, fromPartition: null, gapIndex: 0, splitsPath: '1' }]
      const shelf = { from: r.pick(['bottom', 'top']), ...anyFaces(), offsetMm: r.whole(140, Math.max(150, Math.round(Number(params.height) / 2.5))), columnIndex: 0 }
      if (r.chance(0.6)) params.fixedShelves = [{ ...shelf, ...(r.chance(0.6) ? { spanPaths: ['1.1', '1.2'] } : { bayPath: '1.1' }) }]
    }
    try {
      params = withKnee(typeId, params)
      const zones = cabinetZones(typeId, params)
      const knee = kneeColumn(typeId, params)
      const shelves = params.fixedShelves as { columnIndex: number | null; spanPaths?: string[] }[] | undefined
      if (knee != null && shelves?.some((shelf) => shelf.columnIndex == null || shelf.columnIndex === knee || shelf.spanPaths?.includes(String(knee + 1)))) continue
      const split = (params.partitions as { splitsPath?: string }[] | undefined)?.some((page) => page.splitsPath)
      if (knee === 0 && split) continue
      // With the first side divided in two, the opening for the legs is one further.
      const legs = knee != null && split ? knee + 1 : knee
      if (zones.length > 1) {
        const zoned: Record<string, unknown> = {}
        for (const id of zones) {
          // The legs go here: at most a drawer under the top.
          if (legs != null && (id === `c${legs}` || id.startsWith(`c${legs}-`))) {
            zoned[id] = { ...EMPTY_ZONE_FITTINGS, ...(r.chance(0.3) && !id.endsWith('-bottom') ? { drawerFrontHeights: [120] } : {}) }
            continue
          }
          const what = r.pick(['doors', 'drawers', 'drawers', 'shelves', 'rail'])
          zoned[id] = {
            ...EMPTY_ZONE_FITTINGS,
            ...(what === 'doors' && !sliding ? { doorCount: r.whole(1, 2), shelfCount: r.whole(0, 2) } : {}),
            ...(what === 'drawers' ? { drawerFrontHeights: zoneDrawerFronts(typeId, params, id, r.whole(1, 3)) } : {}),
            ...(what === 'shelves' ? { shelfCount: r.whole(1, 3) } : {}),
            ...(what === 'rail' ? { hasClothesRail: true } : {}),
          }
        }
        params = { ...params, doorSpan: 'zones', shelfCount: 0, zones: zoned }
        // Doors over the whole cabinet, with only shelves and rails behind them.
        if (!sliding && knee == null && r.chance(0.3)) {
          for (const id of zones) zoned[id] = { ...EMPTY_ZONE_FITTINGS, ...(r.chance(0.7) ? { shelfCount: r.whole(1, 3) } : { hasClothesRail: true }) }
          params = { ...params, doorSpan: 'full', doorCount: r.whole(1, 2), innerDoors: false }
        }
      } else if (r.chance(0.4)) {
        if (!sliding) params.doorCount = 0
        params.drawerFrontHeights = evenDrawerFronts(typeId, params, r.whole(1, 4))
      } else if (!sliding) params.doorCount = r.whole(0, 2)
      // A door in the place of the lowest drawer, under the others.
      if (!sliding) {
        const under = (stack: Record<string, unknown>) => {
          const fronts = stack.drawerFrontHeights as number[]
          return fronts.length > 1 && r.chance(0.5) ? { ...stack, drawerFrontHeights: fronts.slice(0, -1), doorCount: r.whole(1, 2) } : stack
        }
        if (zones.length <= 1) params = under(params)
        else if (params.doorSpan === 'zones') params = { ...params, zones: Object.fromEntries(Object.entries(params.zones as Record<string, Record<string, unknown>>).map(([id, zone]) => [id, under(zone)])) }
      }
      if (cabinetError(typeId, params)) continue
    } catch {
      continue
    }
    out.push({ name: `${type.name} №${i}`, typeId, params })
  }
  return out
}

/** Cabinets divided in every way: full pages, shelves in one side or in all, pages that end under a shelf or stand on it. */
export function dividedCases(count: number, seed = 1): Case[] {
  const out: Case[] = []
  const place = { from: 'left', fromFace: 'right', toFace: 'left', fromPartition: null, gapIndex: 0 }
  const measure = { fromFace: 'top', toFace: 'bottom', fromShelf: null }
  for (let i = 0; out.length < count && i < count * 20; i++) {
    const r = dice(seed * 70001 + i)
    const typeId = r.pick(['wardrobe', 'wardrobe', 'section', 'box', 'nightstand', 'kitchen-base', 'kitchen-wall'])
    const size = SIZES[typeId]!
    const width = r.whole(Math.max(900, size.w[0]), size.w[1])
    const height = r.whole(Math.round((size.h[0] + size.h[1]) / 2), size.h[1])
    const sides = r.whole(1, width > 1500 ? 3 : 2)
    const pages: Record<string, unknown>[] = Array.from({ length: sides - 1 }, (_, at) => ({ ...place, offsetMm: Math.round((width * (at + 1)) / sides) + r.whole(-60, 60) }))
    const shelves: Record<string, unknown>[] = []
    const shelf = (columnIndex: number | null) => {
      shelves.push({ ...measure, from: 'bottom', offsetMm: r.whole(Math.round(height * 0.25), Math.round(height * 0.7)), columnIndex })
      return shelves.length - 1
    }
    const whole = r.chance(0.3)
    if (whole) shelf(null)
    for (let c = 0; c < sides; c++) {
      const own = whole ? 0 : r.chance(0.6) ? shelf(c) : null
      if (own == null) {
        // Divided once more from the bottom to the top.
        if (sides < 3 && c === 0 && r.chance(0.4)) pages.push({ ...place, from: 'middle', offsetMm: 0, ...(sides > 1 ? { splitsPath: '1' } : {}) })
        continue
      }
      // Pages in this side only, under the shelf or on it.
      const from = Math.round((width * c) / sides)
      const parts = r.whole(1, 3)
      const end = r.pick([{ stopsAtShelf: own }, { startsAtShelf: own }])
      if (sides * parts > 5) continue
      for (let p = 1; p < parts; p++) pages.push({ ...place, offsetMm: from + Math.round((width * p) / sides / parts) + 20, ...end, afterShelves: 9 })
    }
    for (const page of pages) if (page.afterShelves) page.afterShelves = shelves.length
    const type = CABINET_TYPES.find((one) => one.id === typeId)!
    const params: Record<string, unknown> = {
      ...structuredClone(type.defaultParams), width, height, depth: r.whole(...size.d), shelfCount: 0, partitions: pages, fixedShelves: shelves, doorCount: typeId === 'wardrobe' ? 2 : 0,
      ...(typeId.startsWith('kitchen') ? {} : { topStyle: 'panel' }),
    }
    try {
      if (pages.length === 0 || cabinetError(typeId, params)) continue
      const zones: Record<string, unknown> = {}
      for (const id of cabinetZones(typeId, params)) zones[id] = { ...EMPTY_ZONE_FITTINGS, ...(r.chance(0.3) ? { shelfCount: 1 } : {}) }
      params.zones = zones
      params.doorSpan = 'full'
      if (cabinetError(typeId, params)) continue
    } catch {
      continue
    }
    out.push({ name: `${type.name} №${i}`, typeId, params })
  }
  return out
}
