// Furniture handles from Balkan Yug (balkanyug.bg): code, name, price, colour, size, kind and photo.
// Run: node scripts/fetch-balkanyug-pulls.mjs  → src/data/balkanyug-pulls.json
// A GitHub workflow runs it every Monday, so prices and new handles come on their own.
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '..')
const OUT = path.join(ROOT, 'src', 'data', 'balkanyug-pulls.json')
const SITE = 'https://balkanyug.bg'
const CATEGORY = '/bg/category/125-mebelni-drujki/'
// Sub-categories: the maker, and for two of them the kind of handle.
const SUBCATEGORIES = [
  { path: '/bg/category/126-mebelni-drujki-ozk/', brand: 'OZK' },
  { path: '/bg/category/178-drugi/', brand: "D'conti" },
  { path: '/bg/category/176-drujki-umut/', brand: 'Umut' },
  { path: '/bg/category/129-drujki-cebi/', brand: 'Cebi' },
  { path: '/bg/category/128-drujki-pimador/', brand: 'Pimador' },
  { path: '/bg/category/127-antichni-drujki/', brand: '', kind: 'antique' },
  { path: '/bg/category/130-nadlujni-drujki/', brand: '', kind: 'profile' },
  { path: '/bg/category/131-vkopani-drujki/', brand: '', kind: 'recessed' },
]
const headers = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  'Accept-Language': 'bg,en;q=0.8',
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

async function get(url, tries = 3) {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url, { headers })
      if (!res.ok) throw new Error(`${res.status} ${url}`)
      return await res.text()
    } catch (error) {
      if (attempt >= tries) throw error
      await sleep(1500 * attempt)
    }
  }
}

const decode = (text) =>
  text
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

/** The product links on every page of a listing. */
async function listing(category) {
  const links = []
  for (let page = 1; page <= 60; page++) {
    const html = await get(`${SITE}${category}${page > 1 ? `?page=${page}` : ''}`)
    const found = [...new Set([...html.matchAll(/href="(\/bg\/product\/(\d+)-[^"]+)"/g)].map((m) => m[1]))]
    const fresh = found.filter((link) => !links.includes(link))
    links.push(...fresh)
    if (fresh.length === 0) break
    await sleep(300)
  }
  return links
}

function productId(link) {
  return Number(/\/product\/(\d+)-/.exec(link)?.[1] ?? 0)
}

/** Price in euro from „2.29€/4.48лв.“ */
function euro(text) {
  const m = /([0-9]+[.,][0-9]+)\s*€/.exec(text)
  return m ? Number(m[1].replace(',', '.')) : null
}

function mm(text) {
  const m = /([0-9]+(?:[.,][0-9]+)?)\s*мм/i.exec(text ?? '')
  return m ? Number(m[1].replace(',', '.')) : null
}

function kindOf(name, size, sub) {
  if (sub?.kind === 'profile' || sub?.kind === 'recessed') return sub.kind
  const n = name.toLowerCase()
  if (/топче|копче|бутон|кноб/.test(n)) return 'knob'
  if (/вкопан/.test(n)) return 'recessed'
  if (/профил|надлъж/.test(n)) return 'profile'
  // A short size with no drilling pair is a knob.
  if (size != null && size < 40) return 'knob'
  return 'bar'
}

async function product(link) {
  const html = await get(`${SITE}${link}`)
  const id = productId(link)
  const title = decode(
    (/class="single-product-title[^"]*"[^>]*>([\s\S]*?)<\/h\d>/.exec(html)?.[1] ??
      /<title>([^<]*?)(?: - Балкан Юг)?<\/title>/.exec(html)?.[1] ??
      '').replace(/<[^>]+>/g, ''),
  )
  // The table: Код, Цвят, Материал, Размер …
  const rows = {}
  for (const m of html.matchAll(/<tr[^>]*>\s*<t[dh][^>]*>([\s\S]*?)<\/t[dh]>\s*<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/g)) {
    rows[decode(m[1].replace(/<[^>]+>/g, ''))] = decode(m[2].replace(/<[^>]+>/g, ''))
  }
  const priceBlock =
    /single-product-price[\s\S]{0,300}?<span class="price">([^<]*)<\/span>/.exec(html)?.[1] ?? ''
  const images = [...new Set([...html.matchAll(new RegExp(`/api/uploads/shop/products/${id}/(p-[^"'\s)]+?\.(?:jpe?g|png|webp))`, 'gi'))].map((m) => m[1]))]
  // The drawing with sizes is not the photo of the handle.
  const photo = images.find((name) => !/schema/i.test(name)) ?? images[0]
  const picture = (file) =>
    file
      ? {
          image: `${SITE}${file}`,
          thumb: `${SITE}${file.replace(/\/(p-[^/]+)$/, '/thumb_$1')}`,
        }
      : { image: '', thumb: '' }
  const own = picture(photo ? `/api/uploads/shop/products/${id}/${photo}` : '')
  const base = { id, title, size: rows['Размер'] ?? '', url: `${SITE}${link}` }

  // A handle in several colours: one row each, with its own code and price.
  const variants = []
  const body = /<table class="product-table">[\s\S]*?<tbody>([\s\S]*?)<\/tbody>/.exec(html)?.[1] ?? ''
  if (/<th>\s*Цена\s*<\/th>/.test(html)) {
    for (const tr of body.matchAll(/<tr>([\s\S]*?)<\/tr>/g)) {
      const cells = [...tr[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => m[1])
      if (cells.length < 5) continue
      const input = cells[0]
      const file = /data-image="([^"]+)"/.exec(input)?.[1] ?? ''
      const pic = file ? picture(file) : own
      const price = Number(/data-price="([0-9.]+)"/.exec(input)?.[1] ?? NaN)
      // The code is the last number in the cell (a picture with a tooltip stands before it).
      const code = (cells[1].match(/\b\d{5,7}\b/g) ?? []).pop() ?? ''
      const ownPage = /href="(\/bg\/product\/\d+-[^"]+)"/.exec(cells[1])?.[1]
      const alt = /alt="([^"]*)"/.exec(cells[1])?.[1]
      variants.push({
        ...base,
        // Its own page tells its size and full name; the first row is this page itself.
        page: ownPage ?? null,
        title: alt ? decode(alt) : title,
        code,
        color: decode(cells[2].replace(/<[^>]+>/g, '')),
        material: decode(cells[3].replace(/<[^>]+>/g, '')),
        priceEur: Number.isFinite(price) && price > 0 ? price : euro(decode(cells[4].replace(/<[^>]+>/g, ' '))),
        ...pic,
      })
    }
  }
  if (variants.length > 0) return variants
  return [
    {
      ...base,
      code: rows['Код'] ?? '',
      color: rows['Цвят'] ?? '',
      material: rows['Материал'] ?? '',
      priceEur: euro(decode(priceBlock.replace(/<[^>]+>/g, ' '))),
      ...own,
    },
  ]
}

/** Name and size from a product's own page. */
async function pageFacts(link) {
  const html = await get(`${SITE}${link}`)
  const title = decode(
    (/class="single-product-title[^"]*"[^>]*>([\s\S]*?)<\/h\d>/.exec(html)?.[1] ?? '').replace(/<[^>]+>/g, ''),
  )
  const size = /<b>\s*Размер\s*<\/b>\s*<\/td>\s*<td[^>]*>([^<]*)</.exec(html)?.[1] ?? ''
  return { title, size: decode(size) }
}

const all = await listing(CATEGORY)
console.log(`listing: ${all.length} handles`)
const subOf = new Map()
for (const sub of SUBCATEGORIES) {
  const links = await listing(sub.path)
  for (const link of links) if (!subOf.has(productId(link))) subOf.set(productId(link), sub)
  console.log(`${sub.path}: ${links.length}`)
}

const pulls = []
for (const [index, link] of all.entries()) {
  try {
    const found = await product(link)
    for (const row of found) {
      if (!row.code || row.priceEur == null) {
        console.warn(`skip ${link}: no code or price`)
        continue
      }
      let { title, size } = row
      if (row.page) {
        // A colour of its own page: its full name and size are there.
        // A broken link on the shop's side: the name from the table is enough.
        const facts = await pageFacts(row.page).catch(() => ({ title: '', size: '' }))
        title = facts.title || title
        size = facts.size || size
        await sleep(200)
      }
      const sub = subOf.get(row.id)
      const sizeMm = mm(size) ?? mm(title)
      pulls.push({
        code: row.code,
        name: title,
        priceEur: row.priceEur,
        color: row.color,
        sizeMm,
        kind: kindOf(title, sizeMm, sub),
        brand: sub?.brand || '',
        // Shorter in the file: the shop's picture path and product page, without the address.
        img: row.image.replace(`${SITE}/api/uploads/shop/products/`, ''),
        page: (row.page ?? row.url.replace(SITE, '')).replace(/^\/bg\/product\//, '').replace(/\/$/, ''),
      })
    }
  } catch (error) {
    console.warn(`skip ${link}: ${error.message}`)
  }
  if (index % 20 === 19) console.log(`${index + 1}/${all.length}`)
  await sleep(250)
}

// Keep the old list when the shop could not be read: better last week's prices than none.
let previous = null
try {
  previous = JSON.parse(readFileSync(OUT, 'utf8'))
} catch {
  previous = null
}
if (pulls.length < 20 && previous?.pulls?.length > pulls.length) {
  console.error(`only ${pulls.length} handles read, keeping the old list`)
  process.exit(1)
}

pulls.sort((a, b) => a.code.localeCompare(b.code))
const unique = pulls.filter((pull, index) => pulls.findIndex((other) => other.code === pull.code) === index)
const same =
  previous &&
  JSON.stringify(previous.pulls) === JSON.stringify(unique)
const out = {
  source: 'Балкан Юг',
  sourceUrl: `${SITE}${CATEGORY}`,
  // The date moves only when something changed, so an unchanged week makes no commit.
  updatedAt: same ? previous.updatedAt : new Date().toISOString().slice(0, 10),
  pulls: unique,
}
// One handle a line: small, and a week's changes read well in the history.
const head = { source: out.source, sourceUrl: out.sourceUrl, updatedAt: out.updatedAt }
const lines = out.pulls.map((pull) => JSON.stringify(pull)).join(',\n')
writeFileSync(OUT, `${JSON.stringify(head).slice(0, -1)},"pulls":[\n${lines}\n]}\n`)
console.log(`wrote ${unique.length} handles${same ? ' (no change)' : ''}`)
