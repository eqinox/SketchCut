import './inspect'
import { expect, test } from 'vitest'
import { CABINET_TYPES, generateCabinet } from '@/lib/cabinets'
import { EMPTY_ZONE_FITTINGS } from '@/lib/cabinets/zones'
import { inspectCabinet, numbersOnBoards } from './inspect'

/** Two mistakes the owner had put right. They stay right on every type of cabinet. */
const make = (typeId: string, params: object): Record<string, unknown> => ({
  ...structuredClone(CABINET_TYPES.find((type) => type.id === typeId)!.defaultParams),
  width: 1000, height: 720, depth: 500, thickness: 18, hasBack: true, shelfCount: 0, doorCount: 0, knee: 'none', ...params,
})
const page = { from: 'middle', fromFace: 'right', toFace: 'left', offsetMm: 0, fromPartition: null, gapIndex: 0 }

const tops = ['rails', 'panel', 'fascia', 'none'].map((topStyle) => ['kitchen-base', { topStyle }] as const)
const others = ['kitchen-wall', 'section', 'nightstand', 'vanity', 'box', 'wardrobe'].map((typeId) => [typeId, {}] as const)

for (const [typeId, extra] of [...tops, ...others]) {
  test(`${typeId} ${JSON.stringify(extra)}: на разделителната страница пише колкото се реже`, () => {
    const params = make(typeId, { ...extra, ...(typeId === 'wardrobe' ? { height: 2200, width: 1600, depth: 600 } : {}), partitions: [page] })
    const cut = generateCabinet(typeId, params).panels.find((panel) => panel.pieceKeys?.includes('divider-0'))!.height
    // A lower cabinet 720 high: the page stands on the bottom and goes up to the edge of the sides.
    if (typeId === 'kitchen-base') expect(cut).toBe(702)
    expect(numbersOnBoards(typeId, params)).toEqual({ 'divider-0': cut })
    expect(inspectCabinet(typeId, params)).toEqual([])
  })
}

const drawers = { drawerFrontHeights: [180, 180] }
const cases: [string, string, object][] = [
  ...['kitchen-base', 'kitchen-wall', 'section', 'nightstand', 'vanity', 'box'].flatMap((typeId): [string, string, object][] => [
    [typeId, 'чекмеджета', drawers],
    [typeId, 'чекмеджета над врата', { ...drawers, doorCount: 1 }],
    [typeId, 'вътрешни чекмеджета', { ...drawers, innerDrawerFronts: true }],
    [typeId, 'вътрешни чекмеджета отляво, зад врати на целия шкаф', { innerDrawerFronts: true, partitions: [page], doorSpan: 'full', doorCount: 2, zones: { c0: { ...EMPTY_ZONE_FITTINGS, ...drawers }, c1: EMPTY_ZONE_FITTINGS } }],
  ]),
  ['section', 'чекмеджета зад плъзгащи врати', { ...drawers, width: 1600, height: 2200, depth: 600, doorStyle: 'sliding', doorCount: 2, slidingDoorCount: 2 }],
  ['wardrobe', 'чекмеджета зад плъзгащи врати', { ...drawers, width: 1600, height: 2200, depth: 600, doorStyle: 'sliding', doorCount: 2, slidingDoorCount: 2 }],
]
for (const [typeId, name, extra] of cases) {
  test(`${typeId}: водачите са под чекмеджетата, ${name}`, () => {
    const params = make(typeId, extra)
    expect(generateCabinet(typeId, params).panels.filter((panel) => panel.role === 'drawer-front').reduce((sum, panel) => sum + panel.quantity, 0)).toBe(2)
    expect(inspectCabinet(typeId, params)).toEqual([])
  })
}
