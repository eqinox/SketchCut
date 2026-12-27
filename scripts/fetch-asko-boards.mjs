/**
 * The Kastamonu 18 mm boards on asko.bg: prices and new boards, from the shop's own list of products.
 * Run: node scripts/fetch-asko-boards.mjs  → src/data/kastamonu-boards.ts. A GitHub workflow runs it every Monday.
 * What is already known about a board (code, name, surface, group, colour) stays.
 */
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'
import { enough, get, pricesBefore, ROOT, rowsOf, shopChecked, takenColors, text } from './shop.mjs'

const raw = []
for (let page = 1; page <= 10; page++) {
  const rows = await (await get(`https://asko.bg/wp-json/wc/store/v1/products?search=${encodeURIComponent('кастамону')}&per_page=100&page=${page}`)).json()
  raw.push(...rows)
  if (rows.length < 100) break
}
const known = rowsOf('kastamonu-boards.ts')
const linkOf = (item) => decodeURIComponent(new URL(item.permalink).pathname)
const isBoard = (item) => /^(л?пдч)\s+кастамону/i.test(text(item.name))
const found = raw.filter((item) => isBoard(item) || known.some((row) => row.url === linkOf(item)))
enough(found.length, known.filter((row) => !row.gone).length, 'boards')

const WOOD = /дъб|орех|бук|ясен|бор|чинар|явор|венге|череша|дърво|кестен|акация|бряст/i
const STONE = /бетон|мрамор|камък|гранит|травертин|цимент|метал|оксид/i
/** „ЛПДЧ КАСТАМОНУ 671A Дъб Харингтън“, „ПДЧ КАСТАМОНУ 905А Дъб Келтски VNR PS37“ */
function read(item) {
  const name = text(item.name).replace(/^(л?пдч)\s+кастамону\s+([–-]\s*)?/i, '')
  const [first, ...rest] = name.split(' ')
  const hit = first.toUpperCase().replace(/А/g, 'A').replace(/Д/g, 'D').match(/^(?:([A-Z])(\d+)|(\d+)([A-Z]))$/)
  const words = rest.join(' ')
  const facts = Object.fromEntries((item.attributes ?? []).map((of) => [of.name, of.terms[0]?.name ?? '']))
  if (facts['Дебелина'] && !/^18/.test(facts['Дебелина'])) return null
  const surface = (facts['Структура'] ?? '').match(/PS\s?(\d+)/i) ?? words.match(/\bPS\s?(\d+)/i)
  const [, wide, high] = (facts['Размер'] ?? '').match(/(\d{4})\D+(\d{4})/) ?? []
  const title = (words === words.toUpperCase() ? words.toLowerCase().replace(/(^|\s)\p{L}/gu, (letter) => letter.toUpperCase()) : words)
    .replace(/\bPS\s?\d+|\b(VNR|NTR)\b|фрезе?/gi, '')
    .replace(/\s+/g, ' ')
    .trim()
  if (!hit || !title) return null
  const usual = known.find((row) => row.surface === (surface ? `PS${surface[1]}` : 'PS14'))
  return {
    code: hit[1] ? hit[1] + hit[2] : hit[4] + hit[3],
    name: title,
    surface: surface ? `PS${surface[1]}` : 'PS14',
    surfaceLabel: usual?.surfaceLabel ?? (surface ? `структура PS${surface[1]}` : 'шагре'),
    group: WOOD.test(title) || /дърв/i.test(facts['Цвят'] ?? '') ? 'Дървесни' : STONE.test(title) ? 'Камък и бетон' : /бял|бяло/i.test(title) ? 'Бели' : /сив|антрацит|графит/i.test(title) ? 'Сиви' : /чер(е|но)/i.test(title) ? 'Черни' : 'Други',
    ...(wide && (wide !== '2800' || high !== '2070') ? { sheetWidth: Number(wide), sheetHeight: Number(high) } : {}),
  }
}

const free = takenColors(['kronospan-boards.ts', 'kronospan-color.ts', 'kastamonu-boards.ts', 'kronospan-worktops.ts', 'kaindl-panels.ts'])
const rows = []
for (const item of found) {
  const url = linkOf(item)
  // Its page is what tells a board apart.
  const old = known.find((row) => row.url === url)
  const asked = Number(item.prices.price) / 10 ** item.prices.currency_minor_unit
  // „По запитване“: the last known price stays.
  const priceEur = item.prices.currency_code === 'EUR' && asked > 0 ? asked : (old?.priceEur ?? 0)
  if (old) {
    const { was: _was, gone: _gone, priceEur: _price, ...same } = old
    rows.push({ ...same, priceEur, ...pricesBefore(old, priceEur) })
    continue
  }
  const board = read(item)
  if (!board || rows.some((row) => row.code === board.code && row.surface === board.surface) || known.some((row) => row.code === board.code && row.surface === board.surface)) {
    console.warn(`not read: ${text(item.name)}`)
    continue
  }
  const src = item.images[0]?.src
  const mean = src ? (await sharp(Buffer.from(await (await get(src)).arrayBuffer())).flatten({ background: '#ffffff' }).stats()).channels.slice(0, 3).map((channel) => channel.mean) : null
  rows.push({ brand: 'kastamonu', ...board, color: mean ? free.own(mean) : '#c4a574', url, priceEur })
}
// The known ones keep their order, the new ones come after them; what is no longer sold stays for the projects that use it.
const at = (row) => known.findIndex((old) => old.url === row.url)
const all = [...rows, ...known.filter((old) => !rows.some((row) => row.url === old.url)).map((row) => ({ ...row, gone: true }))].sort((a, b) => (at(a) < 0 ? known.length : at(a)) - (at(b) < 0 ? known.length : at(b)))
const line = ({ brand, code, name, surface, surfaceLabel, priceEur, was, ...rest }) => JSON.stringify({ brand, code, name, surface, surfaceLabel, priceEur, ...(was ? { was } : {}), ...rest })
writeFileSync(
  path.join(ROOT, 'src', 'data', 'kastamonu-boards.ts'),
  `/**
 * Kastamonu 18 mm boards from asko.bg, one row per surface, from scripts/fetch-asko-boards.mjs.
 * \`priceEur\` 0: the shop gives no price, the workshop asks for it and types it in. \`was\`: its earlier prices.
 * \`color\` is the average of the shop's photo. \`url\` is the product page on asko.bg. \`gone\`: no longer sold.
 * \`sheetWidth\` × \`sheetHeight\` only where the sheet is not 2800 × 2070.
 */
export const KASTAMONU_BOARDS: { brand: 'kastamonu'; code: string; name: string; surface: string; surfaceLabel: string; priceEur: number; was?: number[]; group: string; color: string; url: string; sheetWidth?: number; sheetHeight?: number; gone?: boolean }[] = [
${all.map((row) => `  ${line(row)},`).join('\n')}
]
`,
)
const priced = (list) => list.filter((row) => !row.gone).map((row) => ({ key: row.url, name: `ПДЧ Kastamonu ${row.code} ${row.name}, ${row.surfaceLabel}`, eur: row.priceEur }))
shopChecked('asko-boards', priced(known), priced(all))
