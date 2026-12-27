// The ready plinths of Balkan Yug (balkanyug.bg) with their corners, end caps and joiners: code, price, height, length and photo.
// Run: node scripts/fetch-balkanyug-kicks.mjs  → src/data/balkanyug-kicks.json. A GitHub workflow runs it every Monday.
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { BALKAN, balkanListing, balkanProduct, enough, ROOT, several, shopChecked, today } from './shop.mjs'

const OUT = path.join(ROOT, 'src', 'data', 'balkanyug-kicks.json')
const CATEGORY = '/bg/category/101-kuhnenski-cokli/'

/** „100 мм“, „100мм“; one row of the shop says „150 см“ and means millimetres. */
function mm(from) {
  const value = Number(/\d+/.exec(from ?? '')?.[0] ?? NaN)
  return Number.isFinite(value) ? value : null
}

/** The name without the kind of thing it is and its size: what is left is its colour. */
const kindOf = (title) =>
  /съединител/i.test(title) ? 'join' : /тапа/i.test(title) ? 'cap' : /чупещ|променлив/i.test(title) ? 'bend' : /ъгъл/i.test(title) ? 'corner' : /база/i.test(title) ? null : 'kick'

let previous = null
try {
  previous = JSON.parse(readFileSync(OUT, 'utf8'))
} catch {
  // The first time there is none.
}
const priceBefore = new Map(previous ? [...previous.kicks.flatMap((kick) => kick.sizes), ...previous.parts].map((row) => [row.code, row.eur]) : [])

const links = await balkanListing(CATEGORY)
const products = await several(links, balkanProduct)

const kicks = []
const parts = []
for (const product of products) {
  const kind = kindOf(product.title)
  // The transparent base for a plinth cut from a board is not for these.
  if (!kind) continue
  for (const row of product.rows) {
    const high = mm(row['H'] ?? row['Н'] ?? row['Височина'])
    const color = row['Цвят'] ?? ''
    const code = row['Код']?.replace(/А/g, 'A')
    // „По запитване“: the last known price stays.
    const eur = row.eur ?? priceBefore.get(code)
    if (!code || eur == null || high == null || !color) {
      console.warn(`skip ${product.id} ${product.title}: ${JSON.stringify(row)}`)
      continue
    }
    const size = { high, code, eur }
    // Of aluminium all through, or plastic. The covered ones and the plain ones take their own colours, so the colour tells them apart.
    const solid = /(^|\s)ал\. (цокъл|ъгъл)|за ал\. цокъл/i.test(product.title)
    if (kind !== 'kick') {
      parts.push({ kind, solid, color, ...size, name: product.title, page: row.page })
      continue
    }
    const long = mm(row['Дължина'])
    if (!long) {
      console.warn(`no length ${product.id} ${product.title}`)
      continue
    }
    const id = `${product.id}-${color}`
    const same = kicks.find((item) => item.id === id && item.long === long)
    if (same) same.sizes.push(size)
    else kicks.push({ id, name: product.title, color, made: solid ? 'al' : /ал\. покритие/i.test(product.title) ? 'cover' : 'pvc', long, img: product.img, page: row.page, sizes: [size] })
  }
}
for (const kick of kicks) kick.sizes.sort((a, b) => a.high - b.high)

enough(kicks.length, previous?.kicks.filter((kick) => !kick.gone).length ?? 5, 'plinths')
// What the shop no longer sells stays for the kitchens that have it, but is not offered.
const sold = { kicks: [...kicks], parts: [...parts] }
for (const old of previous?.kicks ?? []) if (!kicks.some((kick) => kick.id === old.id && kick.long === old.long)) kicks.push({ ...old, gone: true })
for (const old of previous?.parts ?? []) if (!parts.some((part) => part.code === old.code)) parts.push({ ...old, gone: true })

/** Everything with a price of its own, for the list of changes. */
const priced = (data) => [
  ...data.kicks.filter((kick) => !kick.gone).flatMap((kick) => kick.sizes.map((size) => ({ key: size.code, name: `Цокъл ${kick.color}, ${size.high} мм`, eur: size.eur }))),
  ...data.parts.filter((part) => !part.gone).map((part) => ({ key: part.code, name: `${part.name}, ${part.color}, ${part.high} мм`, eur: part.eur })),
]
const same = previous && JSON.stringify([previous.kicks, previous.parts]) === JSON.stringify([kicks, parts])
const head = { sourceUrl: `${BALKAN}${CATEGORY}`, updatedAt: same ? previous.updatedAt : today() }
const lines = (rows) => rows.map((row) => `\n${JSON.stringify(row)}`).join(',')
writeFileSync(OUT, `${JSON.stringify(head).slice(0, -1)},"kicks":[${lines(kicks)}\n],"parts":[${lines(parts)}\n]}\n`)
shopChecked('balkan-kicks', previous ? priced(previous) : [], priced(sold))
