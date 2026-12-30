import './inspect'
import { expect, test } from 'vitest'
import { CABINET_TYPES, generateCabinet } from '@/lib/cabinets'
import { EMPTY_ZONE_FITTINGS } from '@/lib/cabinets/zones'
import { inspectCabinet } from './inspect'

/** The owner: a door under inner drawers goes between the sides too, in line with their fronts. */
const make = (typeId: string, params: object): Record<string, unknown> => ({
  ...structuredClone(CABINET_TYPES.find((type) => type.id === typeId)!.defaultParams),
  width: 600, height: 720, depth: 560, thickness: 18, hasBack: true, shelfCount: 0, doorCount: 1, drawerFrontHeights: [180, 180], knee: 'none', ...params,
})
const frontsOf = (typeId: string, params: object) =>
  generateCabinet(typeId, make(typeId, params)).panels.filter((panel) => panel.role === 'door' || panel.role === 'drawer-front').map((panel) => [panel.width, panel.height])
const page = { from: 'middle', fromFace: 'right', toFace: 'left', offsetMm: 0, fromPartition: null, gapIndex: 0 }
const both = { ...EMPTY_ZONE_FITTINGS, doorCount: 1, drawerFrontHeights: [180, 180] }

test('долен кухненски 600 × 720: вратата е под блендите и чекмеджетата, широка колкото челата', () => {
  // 702 − 18 (блендата) = 684; − 3 − 180 − 3 − 180 − 3 − 3 долу = 312; − 4 кант = 308. Широчина 564 − 6 − 4 = 554.
  expect(frontsOf('kitchen-base', { innerDrawerFronts: true })).toEqual([[554, 176], [554, 176], [554, 308]])
  // Outer ones stay as they were.
  expect(frontsOf('kitchen-base', {})).toEqual([[593, 176], [593, 176], [593, 345]])
})

for (const typeId of ['kitchen-base', 'kitchen-wall', 'section', 'nightstand', 'vanity', 'box']) {
  for (const [name, extra] of [
    ['цял шкаф', {}],
    ['разделен с страница', { width: 1000, partitions: [page], doorSpan: 'zones', doorCount: 0, drawerFrontHeights: [], zones: { c0: both, c1: { ...EMPTY_ZONE_FITTINGS, shelfCount: 1 } } }],
    ['две врати', { width: 900, doorCount: 2 }],
  ] as const) {
    test(`${typeId}, ${name}: врата под чекмеджета е на тяхната линия`, () => {
      const inner = frontsOf(typeId, { ...extra, innerDrawerFronts: true, innerDoors: true })
      const outer = frontsOf(typeId, { ...extra, innerDrawerFronts: false, innerDoors: false })
      expect(inner).toHaveLength(3)
      expect(inner).not.toEqual(outer)
      // Whichever of the two is chosen inner, the other goes with it.
      for (const chosen of [{ innerDrawerFronts: true, innerDoors: false }, { innerDrawerFronts: false, innerDoors: true }]) {
        expect(frontsOf(typeId, { ...extra, ...chosen })).toEqual(inner)
        expect(inspectCabinet(typeId, make(typeId, { ...extra, ...chosen }))).toEqual([])
      }
      expect(inspectCabinet(typeId, make(typeId, extra))).toEqual([])
    })
  }
}
