// The ready water strips of Balkan Yug (balkanyug.bg) with their corners and end caps: code, price, length, profile and photo.
// Run: node scripts/fetch-balkanyug-strips.mjs  → src/data/balkanyug-strips.json. A GitHub workflow runs it every Monday.
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { BALKAN, balkanListing, balkanProduct, enough, ROOT, several, shopChecked, today } from './shop.mjs'

const OUT = path.join(ROOT, 'src', 'data', 'balkanyug-strips.json')
const CATEGORY = '/bg/category/92-vodobrani/'

/** The profile, read from the shop's drawings: its shape, how deep it lies on the worktop and how high it stands. */
const PROFILES = {
  251: ['flat', 10, 25],
  3150: ['flat', 12, 28],
  4266: ['flat', 12, 28],
  4390: ['flat', 12, 28],
  243: ['cove', 15, 15],
  5106: ['cove', 15, 15],
  5284: ['cove', 15, 15],
  7339: ['cove', 15, 15],
  7342: ['cove', 15, 15],
  239: ['cove', 30, 30],
  5613: ['slant', 15, 15],
  5825: ['slant', 15, 15],
  247: ['slant', 30, 30],
  7533: ['slant', 30, 30],
  3136: ['s', 25, 36],
  4770: ['s', 25, 36],
}

/** A new one, until its drawing is looked at: by its name. */
function profileOf({ id, title }) {
  if (PROFILES[id]) return PROFILES[id]
  const size = /(\d{2})\s*[xх×]\s*(\d{2})/i.exec(title)
  const small = /мини/i.test(title)
  const [shape, deep, high] = /s-образ/i.test(title) ? ['s', 25, 36] : /плосък/i.test(title) ? ['flat', 12, 28] : [/прав/i.test(title) ? 'slant' : 'cove', ...(small ? [15, 15] : [30, 30])]
  console.warn(`new profile ${id} ${title}: look at its drawing and write it in PROFILES`)
  return [shape, size ? Number(size[1]) : deep, size ? Number(size[2]) : high]
}

const partKind = (name) =>
  /вътрешен/i.test(name) ? 'in' : /външен/i.test(name) ? 'out' : /лява тапа/i.test(name) ? 'capLeft' : /дясна тапа/i.test(name) ? 'capRight' : /тапа/i.test(name) ? 'cap' : null

let previous = null
try {
  previous = JSON.parse(readFileSync(OUT, 'utf8'))
} catch {
  // The first time there is none.
}
// By the product's own page: the shop has one code on two different things.
const priceBefore = new Map((previous?.strips ?? []).flatMap((strip) => [strip, ...strip.parts]).map((row) => [row.page, row.eur]))

const links = await balkanListing(CATEGORY)
const products = await several(links, balkanProduct)

const strips = []
for (const product of products) {
  const [shape, deep, high] = profileOf(product)
  let strip = null
  for (const row of product.rows) {
    const name = row['Материал'] ?? ''
    const kind = partKind(name)
    const color = row['Цвят'] ?? ''
    const code = row['Код']?.replace(/[Аа]/g, 'A')
    // „По запитване“: the last known price stays.
    const eur = row.eur ?? priceBefore.get(row.page)
    if (!code || eur == null || !color) {
      console.warn(`skip ${product.id} ${product.title}: ${JSON.stringify(row)}`)
      if (!kind) strip = null
      continue
    }
    if (!kind) {
      const long = Number(/\d+/.exec(row['Дължина'] ?? '')?.[0] ?? NaN)
      if (!(long > 1000)) {
        console.warn(`no length ${product.id} ${product.title}: ${JSON.stringify(row)}`)
        strip = null
        continue
      }
      // Aluminium all through, or plastic. In one of them only the first colour is aluminium, so the row says it.
      const made = /^ал/i.test(name) ? 'al' : /ал\.?\s*(покритие|фолио)/i.test(`${product.title} ${name}`) ? 'cover' : 'pvc'
      // The colour is said apart, the length too.
      const title = `${made === 'al' ? 'Ал.' : 'ПВЦ'} ${product.title.replace(/^(ал\.|пвц)\s*/i, '').replace(/^в/i, 'в')}`
        .replace(new RegExp(`\\s(${color}|гланц|4м|/[^/]*/)(?=\\s|$)`, 'gi'), '')
        .replace(/^Ал\. водобран 030$/, 'Ал. водобран 15х15')
        .replace(/\.покритие/, '. покритие')
        .replace('Мини', 'мини')
        .trim()
      strip = { id: `${product.id}-${color}`, name: title, color, made, shape, deep, high, long, code, eur, img: row.page.startsWith(`${product.id}-`) ? product.img : null, page: row.page, parts: [] }
      strips.push(strip)
      continue
    }
    // The corners and caps stand under their strip. Those of another colour after them have no strip of their own.
    if (!strip || strip.parts.some((part) => part.kind === kind || part.color !== color)) continue
    strip.parts.push({ kind, color, code, eur, page: row.page })
  }
}
// The photo in the right colour is on the colour's own page. Without one the app shows the colour itself.
await several(
  strips.filter((strip) => strip.img === null),
  async (strip) => {
    strip.img = (await balkanProduct(`/bg/product/${strip.page}/`)).img
  },
)

enough(strips.length, previous?.strips.filter((strip) => !strip.gone).length ?? 20, 'water strips')
// What the shop no longer sells stays for the kitchens that have it, but is not offered.
const sold = [...strips]
for (const old of previous?.strips ?? []) if (!strips.some((strip) => strip.id === old.id)) strips.push({ ...old, gone: true })

const PART_NAMES = { in: 'вътрешен ъгъл', out: 'външен ъгъл', cap: 'тапа', capLeft: 'лява тапа', capRight: 'дясна тапа' }
/** Everything with a price of its own, for the list of changes. A corner that goes with two strips is said once. */
const priced = (list) => [
  ...new Map(
    list
      .filter((strip) => !strip.gone)
      .flatMap((strip) => [
        { key: strip.page, name: `${strip.name}, ${strip.color}`, eur: strip.eur },
        ...strip.parts.map((part) => ({ key: part.page, name: `${strip.name}: ${PART_NAMES[part.kind]}, ${part.color}`, eur: part.eur })),
      ])
      .map((row) => [row.key, row]),
  ).values(),
]
const same = previous && JSON.stringify(previous.strips) === JSON.stringify(strips)
const head = { sourceUrl: `${BALKAN}${CATEGORY}`, updatedAt: same ? previous.updatedAt : today() }
writeFileSync(OUT, `${JSON.stringify(head).slice(0, -1)},"strips":[${strips.map((strip) => `\n${JSON.stringify(strip)}`).join(',')}\n]}\n`)
shopChecked('balkan-strips', previous ? priced(previous.strips) : [], priced(sold))
