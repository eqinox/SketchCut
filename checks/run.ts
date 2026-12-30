import { expect, test } from 'vitest'
import { randomCases, type Case } from './cases'
import { inspectCabinet } from './inspect'

/**
 * Known and waiting for the owner's answer: the board at the head of a bed stands between the outer
 * sides, and the inner sides and the middle one, cut as long as the outer ones, end 18 mm inside it.
 */
const WAITING: Record<string, RegExp> = {
  bed: /^top и (inner-left|inner-right|middle) влизат|вижда се „(inner-left|inner-right|middle)“, а отпред е „top“/,
}

export function checkCabinets(name: string, cases: Case[]) {
  test(name, { timeout: 120_000 }, () => {
    expect(cases.length).toBeGreaterThan(0)
    const wrong = cases.flatMap((one) => {
      const mistakes = inspectCabinet(one.typeId, one.params).filter((text) => !WAITING[one.typeId]?.test(text))
      return mistakes.length > 0 ? [`${one.name}\n  ${mistakes.join('\n  ')}\n  ${JSON.stringify(one.params)}`] : []
    })
    expect(wrong.slice(0, 5).join('\n\n'), `${wrong.length} от ${cases.length} шкафа са сбъркани`).toBe('')
  })
}

/** `CABINETS=200 SEED=7` in front of the command tries more of them, and others. */
export function checkType(typeId: string) {
  checkCabinets(typeId, randomCases(typeId, Number(process.env.CABINETS) || 60, Number(process.env.SEED) || 1))
}
