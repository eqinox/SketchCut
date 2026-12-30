import { namesOn } from './inspect'
import { expect, test } from 'vitest'
import { randomCases } from './cases'

/** „Имена на страните“ и „Имена на страниците“: всяко име е цяло в своя отвор и не е върху друго или върху число. */
for (const typeId of ['kitchen-base', 'kitchen-wall', 'section', 'nightstand', 'vanity', 'box', 'wardrobe']) {
  test(typeId, { timeout: 120_000 }, () => {
    let written = 0
    const wrong: string[] = []
    for (const one of randomCases(typeId, Number(process.env.CABINETS) || 40, Number(process.env.SEED) || 3)) {
      const { names, mistakes } = namesOn(typeId, one.params)
      written += names.length
      if (mistakes.length > 0) wrong.push(`${one.name}\n  ${mistakes.join('\n  ')}\n  ${JSON.stringify(one.params)}`)
    }
    expect(written).toBeGreaterThan(0)
    expect(wrong.slice(0, 4).join('\n\n'), `${wrong.length} шкафа`).toBe('')
  })
}
