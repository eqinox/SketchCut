import { expect, test } from 'vitest'
import { dividedCases } from './cases'
import { draw, inspectCabinet, namesOn } from './inspect'
import { CABINET_TYPES, generateCabinet } from '@/lib/cabinets'
import { cabinetError } from '@/lib/cabinets/resize'
import { fixedShelfBoards } from '@/lib/cabinets/zones'
import { DEFAULT_ASSEMBLY_TIME_SETTINGS } from '@/lib/assembly-time'
import { DEFAULT_HARDWARE_SETTINGS } from '@/lib/settings'
import { cabinetParams } from '@/components/cabinet-dialog/logic/build-params'
import { type CabinetFields, fieldSetters, initialFields } from '@/components/cabinet-dialog/logic/fields'
import { fixedShelfActions } from '@/components/cabinet-dialog/logic/fixed-shelf-actions'
import {
  measuredFrom, openingsWithout, placesOfShelf, pressShelfPlace, shelfOrigins, type ShelfPlace, shelfPlaceFull, shelfPlaces,
} from '@/components/cabinet-dialog/logic/fixed-shelf-places'
import type { FormBase } from '@/components/cabinet-dialog/logic/form-base'
import { cabinetMeasures } from '@/components/cabinet-dialog/logic/measures'

// One fixed shelf over several sides beside each other, put in as the owner does it: he presses 1.1, then
// 1.2, then „Сложи рафта“. The pages between them stay only below it.

const settings = { hardware: DEFAULT_HARDWARE_SETTINGS, assemblyTime: DEFAULT_ASSEMBLY_TIME_SETTINGS }

/** The dialog without a screen. */
function dialog(typeId: string, params: Record<string, unknown>) {
  let fields: CabinetFields = initialFields({ id: 'x', typeId, name: '', quantity: 1, params: structuredClone(params), partIds: [] })
  const set = fieldSetters((next) => void (fields = typeof next === 'function' ? next(fields) : next))
  const form = () => {
    const built = cabinetParams(fields)
    const measures = cabinetMeasures({ ...fields, params: built, settings })
    const base = { ...fields, ...set, ...measures, params: built, settings, setPendingAdd: () => {} } as unknown as FormBase
    return { ...base, ...fixedShelfActions(base) }
  }
  return {
    form,
    set,
    get places() { return shelfPlaces(form().layout, form().innerH) },
    get params() { return form().params as unknown as Record<string, unknown> },
  }
}
type Dialog = ReturnType<typeof dialog>

const press = (places: ShelfPlace[], ...labels: string[]) =>
  labels.reduce<ShelfPlace[]>((picked, label) => pressShelfPlace(picked, places.find((place) => place.label === label)!), [])

/** Of the owner: 2400 wide, two shelves 400 from the top, and two pages that end under the left one. */
const wardrobe = () => {
  const shelf = { from: 'top', offsetMm: 400, fromFace: 'bottom', toFace: 'top', fromShelf: null }
  const page = { fromFace: 'right', toFace: 'left', fromPartition: null, gapIndex: 0, stopsAtShelf: null, startsAtShelf: null }
  return dialog('wardrobe', {
    ...CABINET_TYPES.find((type) => type.id === 'wardrobe')!.defaultParams,
    width: 2400, height: 2530, depth: 600, plinthCount: 1, plinthHeight: 100, slidingDoorCount: 2,
    fixedShelves: [{ ...shelf, columnIndex: 0 }, { ...shelf, columnIndex: 1 }],
    partitions: [
      { ...page, from: 'middle', offsetMm: 0 },
      { ...page, from: 'left', offsetMm: 379, stopsAtShelf: 0, afterShelves: 2 },
      { ...page, from: 'left', offsetMm: 776, stopsAtShelf: 0, afterShelves: 2 },
    ],
    doorSpan: 'full',
    zones: {},
  })
}

test('1.1 и 1.2 заедно: един рафт, а страницата между тях остава само под него', () => {
  const d = wardrobe()
  expect(d.places.map((place) => place.label)).toEqual([
    'Страна 1', 'Страна 2', 'Страна 1.1', 'Страна 1.2', 'Страна 1.3', 'Страна 2 горе', 'Страна 2 долу', 'На целия шкаф',
  ])
  d.form().addFixedShelf(press(d.places, 'Страна 1.1', 'Страна 1.2'))
  d.set.setFixedShelves((rows) => rows.map((row, i) => (i === 2 ? { ...row, offsetMm: '600' } : row)))
  const { layout } = d.form()
  expect(layout.error).toBeNull()
  expect(layout.partialPartitions.map((page) => [page.xLeft, page.height])).toEqual([[379, 600], [776, 1976]])
  const cut = generateCabinet('wardrobe', d.params).panels.map((panel) => `${panel.width}x${panel.height}`)
  const before = generateCabinet('wardrobe', wardrobe().params).panels.map((panel) => `${panel.width}x${panel.height}`)
  const added = cut.filter((size) => !before.includes(size))
  expect(added.length).toBe(2)
  for (const mm of ['776', '600']) expect(added.some((size) => size.split('x').includes(mm))).toBe(true)
  expect(inspectCabinet('wardrobe', d.params)).toEqual([])
  // The openings now: 1.1 and 1.2 under it, one over it.
  expect(d.places.map((place) => place.label)).toContain('Страна 1 долу')
  // Moving it, he chooses between the sides as they were before it.
  const { innerH } = d.form()
  expect(shelfPlaces(openingsWithout(d.form().layout, 2), innerH).map((place) => place.label)).toEqual(wardrobe().places.map((place) => place.label))
})

/** The fourth shelf of the owner: in 1.1, 300 under the shelf that is over 1.1 and 1.2. */
test('рафт в 1.1 се мери от общия рафт над нея', () => {
  const d = wardrobe()
  d.form().addFixedShelf(press(d.places, 'Страна 1.1', 'Страна 1.2'), true)
  d.form().addFixedShelf(press(d.places, 'Страна 1.1'))
  const origins = () => {
    const { layout, fixedShelves, innerH } = d.form()
    return shelfOrigins(layout, fixedShelves, 3, placesOfShelf(fixedShelves[3]!, shelfPlaces(openingsWithout(layout, 3), innerH)), innerH)
  }
  expect(origins()).toMatchObject({ over: 2, under: undefined, others: [], y0: 0 })
  const top = () => d.form().layout.shelves.find((one) => one.specIndex === 3)!.yTop
  const over = d.form().layout.shelves.find((one) => one.specIndex === 2)!.yBottom
  const stood = top()
  const down = { from: 'top' as const, fromShelf: 2, fromFace: 'bottom' as const, toFace: 'top' as const }
  // Measured from another place it stays where it is.
  d.set.setFixedShelves((rows) => rows.map((row, i) => (i === 3 ? { ...row, ...down, offsetMm: measuredFrom(d.form().layout, row, 3, origins(), down) } : row)))
  expect(top()).toBeCloseTo(stood, 1)
  for (const fromShelf of [2, null]) {
    d.set.setFixedShelves((rows) => rows.map((row, i) => (i === 3 ? { ...row, ...down, fromShelf, offsetMm: '300' } : row)))
    expect(d.form().layout.error).toBeNull()
    expect(top()).toBeCloseTo(over - 300, 1)
    expect(inspectCabinet('wardrobe', d.params)).toEqual([])
  }
  // From the shelf far above it cannot be there. The one over it is still offered, and his number stays.
  d.set.setFixedShelves((rows) => rows.map((row, i) => (i === 3 ? { ...row, ...down, fromShelf: 0, offsetMm: '300' } : row)))
  expect(d.form().layout.error).not.toBeNull()
  expect(origins()).toMatchObject({ over: 2, others: [0] })
  expect(measuredFrom(d.form().layout, d.form().fixedShelves[3]!, 3, origins(), down)).toBe('300')
})

/** The owner's wardrobe: four shelves and a rail over the common one. */
function fullWardrobe() {
  const d = wardrobe()
  d.form().addFixedShelf(press(d.places, 'Страна 1.1', 'Страна 1.2'), true)
  d.form().addFixedShelf(press(d.places, 'Страна 1.1'))
  d.set.setFixedShelves((rows) => rows.map((row, i) => (i === 3 ? { ...row, from: 'top', fromShelf: 2, fromFace: 'bottom', toFace: 'top', offsetMm: '300' } : row)))
  const { params } = d
  const over = d.form().layout.zones.find((zone) => zone.label === 'Страна 1 долу')!
  const zones = { ...(params.zones as object), [over.id]: { shelfCount: 0, movableShelves: [], doorCount: 0, drawerFrontHeights: [], cutFromOneBoard: false, clothesRails: [{ from: 'top', offsetMm: 48 }], hasClothesRail: true } }
  return { ...params, zones }
}

/** A 379 stood in the air, away from its line. */
test('всеки размер стои до чертата си', { timeout: 60_000 }, () => {
  const full = fullWardrobe()
  for (const dimFontScale of [0.6, 1, 1.6]) {
    const one = { ...full, dimFontScale }
    expect(inspectCabinet('wardrobe', one)).toEqual([])
    expect(namesOn('wardrobe', one).mistakes).toEqual([])
  }
})

test('при равни страни размерът се пише там, където има по-малко цифри', () => {
  const at = (typeId: string, params: Record<string, unknown>, label: string, y?: [number, number]) =>
    draw(typeId, params, false).sizes.filter((size) => size.label === label && Math.abs(size.y0 - size.y1) < 0.5 && (!y || (size.y0 > y[0] && size.y0 < y[1]))).map((size) => Math.round(size.x0))
  // 1.1 has the 300 and the 979: its 379 is in 1.2. The other one is of 1.3. The 1173 is in side 2.
  expect(at('wardrobe', fullWardrobe(), '379').sort((a, b) => a - b)).toEqual([18 + 397, 18 + 794])
  expect(at('wardrobe', fullWardrobe(), '1173')).toEqual([18 + 1191])
  // Two equal sides with a shelf in one of them, in the left and then in the right.
  const page = { from: 'middle', offsetMm: 0, fromFace: 'right', toFace: 'left', fromPartition: null, gapIndex: 0, stopsAtShelf: null, startsAtShelf: null }
  const shelf = { from: 'bottom', offsetMm: 250, fromFace: 'top', toFace: 'bottom', fromShelf: null }
  for (const { id, defaultParams } of CABINET_TYPES) {
    if (!['kitchen-base', 'kitchen-wall', 'section', 'nightstand', 'box', 'wardrobe'].includes(id)) continue
    for (const topStyle of id === 'kitchen-base' ? ['rails', 'fascia', 'panel', 'none'] : [defaultParams.topStyle]) {
      const middles = [0, 1].map((columnIndex) => {
        const params = { ...defaultParams, topStyle, width: 1036, partitions: [page], fixedShelves: [{ ...shelf, columnIndex }], zones: {}, drawerFrontHeights: [] }
        return draw(id, params, false).sizes.filter((size) => size.label === '491' && Math.abs(size.y0 - size.y1) < 0.5).map((size) => Math.round((size.x0 + size.x1) / 2))
      })
      expect(middles.map((xs) => xs.map((x) => (x > 518 ? 'отдясно' : 'отляво'))), `${id} ${String(topStyle)}`).toEqual([['отдясно'], ['отляво']])
    }
  }
})

/** The upright sizes inside, without the outer height. */
const heightsOf = (typeId: string, params: Record<string, unknown>) =>
  draw(typeId, params, false).sizes.filter((size) => Math.abs(size.x0 - size.x1) < 0.5 && Math.abs(size.y0 - size.y1) > 0.5 && size.x0 > 0)

test('под фиксиран рафт пише колко остава, от лоста надолу не пише', () => {
  const labels = heightsOf('wardrobe', fullWardrobe()).map((size) => size.label)
  expect(labels).toContain('661')
  // The 979 is under and over the common shelf, the 1976 in 1.3 and in 2: each is written once.
  for (const once of ['979', '1976', '300', '48']) expect(labels.filter((label) => label === once), once).toHaveLength(1)
  expect(labels).not.toContain('909')
  // 1.1 has the 300 and the 661, so the 979 is over the common shelf.
  const sizes = heightsOf('wardrobe', fullWardrobe())
  const lowest = (label: string) => Math.max(...sizes.filter((size) => size.label === label).flatMap((size) => [size.y0, size.y1]))
  expect(lowest('979')).toBeLessThan(Math.min(lowest('300'), lowest('661')))
})

test('под всеки фиксиран рафт се вижда колко остава', { timeout: 60_000 }, () => {
  let seen = 0
  const wrong = dividedCases(Number(process.env.CABINETS) || 60, Number(process.env.SEED) || 1).flatMap((one) => {
    const { layout } = dialog(one.typeId, one.params).form()
    const told = heightsOf(one.typeId, one.params).map((size) => Math.abs(size.y1 - size.y0))
    return layout.zones.flatMap((zone) => {
      if (zone.movable.length > 0 || !layout.shelves.some((shelf) => Math.abs(shelf.yBottom - zone.y1) < 0.5)) return []
      seen++
      // Measured to the upper face of the shelf, or from under the board below, it is a thickness longer.
      return told.some((mm) => mm > zone.innerH - 0.6 && mm < zone.innerH + 37) ? [] : [`${one.name}: под рафта на ${zone.label} не пише ${zone.innerH}`]
    })
  })
  expect(seen).toBeGreaterThan(20)
  expect(wrong.slice(0, 5)).toEqual([])
})

test('рафт, който се държи на страницата, не остава във въздуха', () => {
  const d = wardrobe()
  const { error } = d.form().newFixedShelf(press(d.places, 'Страна 1.3', 'Страна 2 долу'))
  expect(error).toContain('рафт 1')
})

test('натискането: съседната се добавя, далечната сменя, втори път маха', () => {
  const { places } = wardrobe()
  const names = (...labels: string[]) => press(places, ...labels).map((place) => place.label)
  expect(names('Страна 1.2', 'Страна 1.1')).toEqual(['Страна 1.1', 'Страна 1.2'])
  expect(names('Страна 1.1', 'Страна 1.2', 'Страна 1.3')).toEqual(['Страна 1.1', 'Страна 1.2', 'Страна 1.3'])
  expect(names('Страна 1.1', 'Страна 1.3')).toEqual(['Страна 1.3'])
  expect(names('Страна 1.1', 'Страна 1.2', 'Страна 1.1')).toEqual(['Страна 1.2'])
  expect(names('Страна 1.1', 'Страна 1.2', 'Страна 1.3', 'Страна 1.2')).toEqual(['Страна 1.1', 'Страна 1.2', 'Страна 1.3'])
  expect(names('Страна 1', 'Страна 2')).toEqual(['Страна 1', 'Страна 2'])
  expect(names('Страна 1', 'На целия шкаф')).toEqual(['На целия шкаф'])
})

/** Every two and three sides beside each other. */
function joinable(places: ShelfPlace[]): ShelfPlace[][] {
  const two = places.flatMap((a) => places.map((b) => pressShelfPlace([a], b)).filter((picked) => picked.length === 2 && picked[0] === a))
  const three = two.flatMap((pair) => places.map((c) => pressShelfPlace(pair, c)).filter((picked) => picked.length === 3 && picked[2] !== pair[1]))
  return [...two, ...three]
}

/** What is wrong after a shelf is put in these places. */
function mistakesOf(d: Dialog, picked: ShelfPlace[], middle: boolean): string[] {
  const index = d.form().fixedShelves.length
  const inside = d.form().layout.zones.reduce((sum, zone) => sum + zone.shelfCount + zone.drawerFrontHeights.length + zone.rails.length, 0)
  d.form().addFixedShelf(picked, middle)
  const { layout, innerH } = d.form()
  if (layout.error) return [layout.error]
  const wrong: string[] = []
  const shelf = layout.shelves.find((one) => one.specIndex === index)!
  const boards = fixedShelfBoards(shelf, layout.columns)
  const last = picked[picked.length - 1]!
  if (Math.abs(boards[0]!.x0 - picked[0]!.x0) > 1 || Math.abs(boards[boards.length - 1]!.x1 - last.x1) > 1) wrong.push('рафтът не е от край до край на избраните страни')
  if (picked.some((place) => shelf.yBottom < place.y0 || shelf.yTop > place.y1)) wrong.push('рафтът е извън избраните страни')
  for (const place of picked.slice(0, -1)) {
    const page = [...layout.partitions.map((one) => ({ ...one, y0: 0, y1: one.riseMm ?? innerH })), ...layout.partialPartitions.map((one) => ({ ...one, y0: one.y0 ?? 0, y1: (one.y0 ?? 0) + one.height }))]
      .filter((one) => Math.abs(one.xLeft - place.x1) < 1 && one.y0 < shelf.yTop && one.y1 > shelf.yBottom + 0.5)
    if (page.length > 0) wrong.push(`страницата след ${place.label} минава през рафта`)
  }
  const now = placesOfShelf(d.form().fixedShelves[index]!, shelfPlaces(openingsWithout(layout, index), innerH)).map((place) => place.path)
  if (now.join() !== picked.map((place) => place.path).join()) wrong.push(`избрани са ${picked.map((place) => place.path).join(' и ')}, а после пише ${now.join(' и ')}`)
  const left = layout.zones.reduce((sum, zone) => sum + zone.shelfCount + zone.drawerFrontHeights.length + zone.rails.length, 0)
  if (left !== inside) wrong.push(`в шкафа имаше ${inside} неща, а останаха ${left}`)
  if (!cabinetError(d.form().typeId, d.params)) wrong.push(...inspectCabinet(d.form().typeId, d.params))
  return wrong
}

test('рафт през всеки две и три съседни страни', { timeout: 120_000 }, () => {
  const cases = dividedCases(Number(process.env.CABINETS) || 90, Number(process.env.SEED) || 1)
  let tried = 0
  const wrong = cases.flatMap((one, at) => {
    const { places } = dialog(one.typeId, one.params)
    const all = joinable(places)
    // Not all of every cabinet: each takes a few, and together they go round all the ways.
    return all.filter((_, i) => i % 2 === at % 2).flatMap((picked, i) => {
      const d = dialog(one.typeId, one.params)
      const { layout, fixedShelves } = d.form()
      const middle = (i + at) % 4 === 0
      if (picked.some((place) => shelfPlaceFull(place, fixedShelves, layout.columns))) return []
      // Not possible there, and he is told why.
      if (d.form().newFixedShelf(picked, middle).error) return []
      tried++
      const mistakes = mistakesOf(d, picked, middle)
      // And one more, wherever there is room: in one side or over several.
      if (mistakes.length === 0) {
        const { layout, innerH, fixedShelves } = d.form()
        const places = shelfPlaces(layout, innerH)
        const free = [...places.map((place) => [place]), ...joinable(places)].filter((next) => !next.some((place) => shelfPlaceFull(place, fixedShelves, layout.columns)))
        const next = free[(at * 7 + i * 3) % Math.max(1, free.length)]
        if (next && !d.form().newFixedShelf(next).error) {
          mistakes.push(...mistakesOf(d, next, false).map((text) => `после и ${next.map((place) => place.label).join(' + ')}: ${text}`))
        }
      }
      return mistakes.length > 0 ? [`${one.name}, ${picked.map((place) => place.label).join(' + ')}${middle ? ' по средата' : ''}\n  ${mistakes.slice(0, 4).join('\n  ')}\n  ${JSON.stringify(d.params)}`] : []
    })
  })
  expect(tried).toBeGreaterThan(20)
  expect(wrong.slice(0, 4).join('\n\n'), `${wrong.length} от ${tried} са сбъркани`).toBe('')
})
