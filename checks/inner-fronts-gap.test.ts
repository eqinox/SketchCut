import './inspect'
import { expect, test } from 'vitest'
import { CABINET_TYPES, generateCabinet } from '@/lib/cabinets'
import { cabinetError, evenDrawerFronts } from '@/lib/cabinets/resize'
import { inspectCabinet } from './inspect'

/** The owner: 3 mm under the doors and the drawer fronts that go between the sides. */
const make = (typeId: string, params: object): Record<string, unknown> => ({
  ...structuredClone(CABINET_TYPES.find((type) => type.id === typeId)!.defaultParams),
  width: 600, height: 720, depth: 560, thickness: 18, hasBack: true, shelfCount: 0, doorCount: 0, drawerFrontHeights: [], knee: 'none', ...params,
})
const heightsOf = (typeId: string, params: object) =>
  generateCabinet(typeId, make(typeId, params)).panels.filter((panel) => panel.role === 'door' || panel.role === 'drawer-front').map((panel) => panel.height)

test('долен кухненски 600 × 720: вътрешна врата с 3 мм горе и долу', () => {
  // 702 − 18 (блендата) − 3 − 3 − 4 кант = 674.
  expect(heightsOf('kitchen-base', { doorCount: 1, innerDoors: true })).toEqual([674])
})

for (const typeId of ['kitchen-base', 'kitchen-wall', 'section', 'nightstand', 'vanity', 'box']) {
  test(`${typeId}: чела, записани без фуга долу, още се правят, само най-долното е по-ниско`, () => {
    const even = evenDrawerFronts(typeId, make(typeId, { innerDrawerFronts: true, drawerFrontHeights: [200, 200, 200] }), 3)
    const before = even.map((h, i) => (i === 2 ? h + 3 : h))
    const params = { innerDrawerFronts: true, drawerFrontHeights: before }
    expect(cabinetError(typeId, make(typeId, params))).toBeNull()
    expect(heightsOf(typeId, params)).toEqual(even.map((h) => h - 4))
    expect(inspectCabinet(typeId, make(typeId, params))).toEqual([])
    // More than the gap is still too much.
    expect(cabinetError(typeId, make(typeId, { ...params, drawerFrontHeights: even.map((h, i) => (i === 2 ? h + 4 : h)) }))).not.toBeNull()
  })
}
