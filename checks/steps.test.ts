import { afterEach, expect, test, vi } from 'vitest'
import { CABINET_TYPES } from '@/lib/cabinets'
import { cabinetParams } from '@/components/cabinet-dialog/logic/build-params'
import { type CabinetFields, fieldSetters, initialFields } from '@/components/cabinet-dialog/logic/fields'
import { withKneePages } from '@/components/cabinet-dialog/logic/knee-pages'
import { firstStep, stepAgain, stepBack, stepOn, type Steps } from '@/lib/steps'

afterEach(() => void vi.unstubAllGlobals())

const open = (typeId: string) =>
  withKneePages(null, initialFields({ id: 'x', typeId, name: '', quantity: 1, params: structuredClone(CABINET_TYPES.find((type) => type.id === typeId)!.defaultParams), partIds: [] }))

/** The dialog without a screen: each `act` is one press of a button. */
function dialog(typeId: string) {
  let steps: Steps<CabinetFields> = firstStep(open(typeId))
  let by = {}
  const set = fieldSetters((next) => {
    const now = steps.now
    steps = stepOn(steps, withKneePages(now, typeof next === 'function' ? next(now) : next), by)
  })
  return {
    act: (press: (set: ReturnType<typeof fieldSetters>) => void) => {
      by = {}
      press(set)
    },
    back: () => void (steps = stepBack(steps)),
    again: () => void (steps = stepAgain(steps)),
    get steps() { return steps },
    get fields() { return steps.now },
  }
}

test('всяка стъпка назад връща шкафа точно какъвто е бил, а напред го връща обратно', () => {
  for (const { id } of CABINET_TYPES.filter((type) => ['kitchen-base', 'kitchen-wall', 'nightstand', 'vanity', 'section', 'box', 'wardrobe', 'bed'].includes(type.id))) {
    const d = dialog(id)
    const seen = [d.fields]
    const press = (action: Parameters<typeof d.act>[0]) => {
      d.act(action)
      seen.push(d.fields)
    }
    press((set) => set.setWidth('1431'))
    press((set) => {
      set.setKnee('left')
      set.setUseLegs(false)
      set.setKneeWidth('555')
    })
    press((set) => set.setFixedShelves([{ from: 'top', offsetMm: '300', fromFace: 'bottom', toFace: 'top', columnIndex: 0, fromShelf: null }] as unknown as CabinetFields['fixedShelves']))
    press((set) => set.setKnee('none'))
    press((set) => set.setDrawerLocks({ full: [1] }))
    press((set) => set.setPartitions([]))
    const steps = new Set(seen).size - 1
    expect(d.steps.past, id).toHaveLength(steps)
    const states = [...new Set(seen)]
    for (let i = states.length - 2; i >= 0; i -= 1) {
      d.back()
      expect(d.fields, id).toBe(states[i])
      expect(cabinetParams(d.fields), id).toEqual(cabinetParams(states[i]!))
    }
    d.back()
    expect(d.fields, id).toBe(states[0])
    for (const state of states.slice(1)) {
      d.again()
      expect(d.fields, id).toBe(state)
    }
  }
})

test('тоалетка: страниците до отвора за краката се връщат заедно с него', () => {
  const d = dialog('vanity')
  const before = d.fields
  expect(before.partitions.length).toBeGreaterThan(0)
  d.act((set) => set.setKneeWidth('640'))
  expect(d.fields.partitions).not.toEqual(before.partitions)
  expect(d.steps.past).toHaveLength(1)
  d.act((set) => set.setKnee('none'))
  expect(d.fields.partitions).toEqual([])
  d.back()
  d.back()
  expect(d.fields).toBe(before)
})

test('натискане, което нищо не сменя, не е стъпка; нова промяна маха върнатите', () => {
  const d = dialog('section')
  d.act((set) => set.setPartitions((rows) => rows.map((row) => ({ ...row }))))
  expect(d.steps.past).toHaveLength(0)
  d.act((set) => set.setWidth('700'))
  d.act((set) => set.setWidth('800'))
  d.back()
  expect(d.fields.width).toBe('700')
  d.act((set) => set.setWidth('900'))
  d.again()
  expect(d.fields.width).toBe('900')
  d.back()
  expect(d.fields.width).toBe('700')
})

test('връщането знае къде е била промяната, за да се отвори същият шкаф', () => {
  let steps = firstStep({ at: 'host', width: 1 })
  steps = stepOn(steps, { at: 'host', width: 2 }, {})
  steps = stepOn(steps, { at: 'guest', width: 3 }, {})
  steps = stepBack(steps)
  expect([steps.now.width, steps.turned?.at]).toEqual([2, 'guest'])
  steps = stepBack(steps)
  expect([steps.now.width, steps.turned?.at]).toEqual([1, 'host'])
  steps = stepAgain(stepAgain(steps))
  expect([steps.now.width, steps.turned?.at]).toEqual([3, 'guest'])
  expect(stepAgain(steps).turns).toBe(steps.turns)
})
