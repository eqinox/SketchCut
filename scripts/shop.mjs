// What the scripts that read the shops share: asking a page again when it does not answer, the product pages
// of Balkan Yug, and src/data/shop-checks.json, where the app reads when each shop was last looked at and what changed.
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'

export const ROOT = path.resolve(import.meta.dirname, '..')
export const BROWSER = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

export async function get(url, { headers = {}, ...options } = {}) {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': BROWSER, 'Accept-Language': 'bg,en;q=0.8', ...headers }, signal: AbortSignal.timeout(30_000), ...options })
      if (!res.ok) throw new Error(`${res.status} ${url}`)
      return res
    } catch (error) {
      if (attempt >= 4) throw error
      await sleep(attempt * 1500)
    }
  }
}

/** Runs `work` over the items, a few at a time. The answers keep the items' order. */
export async function several(items, work, atOnce = 4) {
  const out = new Array(items.length)
  let next = 0
  await Promise.all(
    Array.from({ length: atOnce }, async () => {
      for (let i; (i = next++) < items.length; ) out[i] = await work(items[i], i)
    }),
  )
  return out
}

export const text = (html) =>
  html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim()

export const BALKAN = 'https://balkanyug.bg'

/** The product links on every page of a category of Balkan Yug. */
export async function balkanListing(category) {
  const links = []
  for (let page = 1; page <= 60; page++) {
    const html = await (await get(`${BALKAN}${category}${page > 1 ? `?page=${page}` : ''}`)).text()
    const fresh = [...new Set([...html.matchAll(/href="(\/bg\/product\/\d+-[^"]+)"/g)].map((hit) => hit[1]))].filter((link) => !links.includes(link))
    if (fresh.length === 0) break
    links.push(...fresh)
  }
  return links
}

/** A product of Balkan Yug: one row for each code in its table, with the table's own headings. */
export async function balkanProduct(link) {
  const html = await (await get(`${BALKAN}${link}`)).text()
  const id = /\/product\/(\d+)-/.exec(link)[1]
  const title = text(/class="single-product-title[^"]*"[^>]*>([\s\S]*?)<\/h\d>/.exec(html)?.[1] ?? '')
  const pictures = [...new Set([...html.matchAll(new RegExp(`/api/uploads/shop/products/(${id}/p-[^"'\\s)]+?\\.(?:jpe?g|png|webp))`, 'gi'))].map((hit) => hit[1]))]
  const page = (path) => path.replace(/^\/bg\/product\//, '').replace(/\/$/, '')
  // The drawing with the sizes is not its picture.
  const img = pictures.find((name) => !/schema/i.test(name)) ?? pictures[0] ?? ''
  const euro = (from) => {
    const hit = /([0-9]+[.,][0-9]+)\s*€/.exec(from)
    return hit ? Number(hit[1].replace(',', '.')) : null
  }
  const table = /<table class="product-table">([\s\S]*?)<\/table>/.exec(html)?.[1] ?? ''
  const heads = [...table.matchAll(/<th[^>]*>([\s\S]*?)<\/th>/g)].map((hit) => text(hit[1]))
  const rows = [...table.matchAll(/<tr>([\s\S]*?)<\/tr>/g)].flatMap((hit) => {
    const cells = [...hit[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((cell) => cell[1])
    if (cells.length !== heads.length) return []
    const at = Object.fromEntries(heads.map((head, i) => [head, cells[i]]))
    const own = /href="(\/bg\/product\/\d+-[^"]+)"/.exec(at['Код'] ?? '')?.[1]
    const row = Object.fromEntries(Object.entries(at).map(([head, cell]) => [head, text(cell)]))
    // A picture with a tooltip stands before the code: the code is the last word.
    return [{ ...row, Код: (row['Код'] ?? '').split(' ').pop(), eur: euro(text(at['Цена'] ?? '')), page: page(own ?? link) }]
  })
  if (rows.length === 0) {
    // One kind only: a table of two columns.
    const facts = [...html.matchAll(/<tr[^>]*>\s*<t[dh][^>]*>([\s\S]*?)<\/t[dh]>\s*<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/g)].map((hit) => [text(hit[1]), text(hit[2])])
    rows.push({ ...Object.fromEntries(facts), eur: euro(/single-product-price[\s\S]{0,300}?<span class="price">([^<]*)<\/span>/.exec(html)?.[1] ?? ''), page: page(link) })
  }
  return { id, title, img, rows }
}

const CHECKS = path.join(ROOT, 'src', 'data', 'shop-checks.json')
/** The app shows the last changes: older ones fall off. */
const KEPT = 300

export const today = () => new Date().toISOString().slice(0, 10)

/**
 * Says that a shop was read to its end today, and what is different in it.
 * `before` and `now`: { key, name, eur } of everything it sells for us.
 */
export function shopChecked(shop, before, now) {
  let kept = { checked: {}, changes: [] }
  try {
    kept = JSON.parse(readFileSync(CHECKS, 'utf8'))
  } catch {
    // The first time there is none.
  }
  const old = new Map(before.map((item) => [item.key, item]))
  const fresh = new Map(now.map((item) => [item.key, item]))
  const date = today()
  const changes = [
    ...now.flatMap((item) => {
      const was = old.get(item.key)
      if (!was) return before.length > 0 ? [{ date, shop, name: item.name, eur: item.eur }] : []
      return was.eur !== item.eur ? [{ date, shop, name: item.name, was: was.eur, eur: item.eur }] : []
    }),
    ...before.filter((item) => !fresh.has(item.key)).map((item) => ({ date, shop, name: item.name, was: item.eur, gone: true })),
  ]
  const out = { checked: { ...kept.checked, [shop]: date }, changes: [...changes, ...kept.changes].slice(0, KEPT) }
  writeFileSync(CHECKS, `{"checked":${JSON.stringify(out.checked)},"changes":[${out.changes.map((row) => `\n${JSON.stringify(row)}`).join(',')}\n]}\n`)
  console.log(`${shop}: ${now.length} products, ${changes.length} changes`)
  for (const row of changes.slice(0, 30)) console.log(`  ${row.gone ? 'gone' : row.was === undefined ? 'new' : 'price'} ${row.name} ${row.was ?? ''} ${row.eur ?? ''}`)
}

/** Stops here, with what was there before left as it is, when the shop's page can no longer be read. */
export function enough(count, before, what) {
  if (count > 0 && count >= before * 0.6) return
  console.error(`only ${count} ${what} read of ${before}: the old list stays`)
  process.exit(1)
}

/**
 * The rows of a data file, one JSON object on a line. Its other lines are not read.
 * `src/data/*.ts` are written so by the scripts, so a week's changes read well in the history.
 */
export function rowsOf(file) {
  const from = path.join(ROOT, 'src', 'data', file)
  return readFileSync(from, 'utf8')
    .split(/\r?\n/)
    .flatMap((line) => (/^\s*\{.*\},?$/.test(line) ? [JSON.parse(line.trim().replace(/,$/, ''))] : []))
}

/** The colours already used by a decor: the 3D finds a decor's picture by its colour, so none may be used twice. */
export function takenColors(files) {
  const taken = new Set()
  for (const file of files) for (const [hit] of readFileSync(path.join(ROOT, 'src', 'data', file), 'utf8').matchAll(/#[0-9a-f]{6}/gi)) taken.add(hit.toLowerCase())
  return {
    /** The nearest free one to these three averages. */
    own(means) {
      const [r, g, b] = means.map((mean) => Math.max(0, Math.min(255, Math.round(mean))))
      const hex = (n) => `#${n.toString(16).padStart(6, '0')}`
      let n = (r << 16) | (g << 8) | b
      while (taken.has(hex(n))) n += (n & 255) > 127 ? -1 : 1
      taken.add(hex(n))
      return hex(n)
    },
  }
}

/** The prices a board had before, without today's. A price saved on the phone that is one of them moves with the shop. */
export function pricesBefore(row, now) {
  const was = [...new Set([...(row.was ?? []), ...(row.priceEur > 0 ? [row.priceEur] : [])])].filter((price) => price !== now)
  return was.length > 0 ? { was } : {}
}

/** G-Stroy's listing, page by page: id, title, price, brand and picture of each product. */
export async function gstroyListing(section, filter = '') {
  const url = `https://www.gstroy.bg/products/mebelni-materiali/${section}/`
  const found = new Map()
  // Past the last page it begins from the start again: a page with nothing new is the end.
  for (let page = 1; page <= 60; page++) {
    const res = await get(`${url}?${filter}${filter ? '&' : ''}page=${page}`, { headers: { Accept: 'application/json, text/plain, */*', 'X-Requested-With': 'XMLHttpRequest', Referer: url } })
    const body = await res.text()
    const html = body.trim().startsWith('{') ? (JSON.parse(body).html ?? '') : body
    const before = found.size
    for (const block of html.split(/(?=<a[^>]+href="[^"]*\/product\/)/).slice(1)) {
      const id = block.match(/href="[^"]*\/product\/(\d+)/)?.[1]
      const title = block.match(/<p class="title">([^<]+)<\/p>/)?.[1]
      if (!id || !title || found.has(id)) continue
      const price = block.match(/<p class="box-price euro-price">\s*([0-9 ]+)\.<span>([0-9]+)/)
      // The small picture is made from the big one: its address is in it.
      const img = block.match(/<img[^>]+src="([^"]+)"/)?.[1]?.replace('filer_public_thumbnails/filer_public_thumbnails/', '').replace(/__\d+x\d+[^/]*$/, '')
      found.set(id, { id, title: title.replace(/\s+/g, ' ').trim(), brand: block.match(/<p class="brand[^"]*">([^<]+)/)?.[1]?.trim() ?? '', eur: price ? Number(`${price[1].replace(/ /g, '')}.${price[2]}`) : null, img })
    }
    if (found.size === before) break
  }
  return [...found.values()]
}
