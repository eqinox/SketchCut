/**
 * Kitchen worktops of Kronospan Bulgaria with their pictures, sizes and thickness.
 * The site shows a few at a time behind „Зареди още“; its own list gives them all at once.
 * Writes src/data/kronospan-worktops.ts and public/kronospan/plot. A GitHub workflow runs it every Monday: then only the
 * new ones are drawn, the others keep their picture and colour. All of them again: node scripts/fetch-kronospan-worktops.mjs --pictures
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'
import { BROWSER, enough, get, ROOT, rowsOf, several, shopChecked, takenColors } from './shop.mjs'

const OUT = path.join(ROOT, 'public', 'kronospan', 'plot')
const DATA = path.join(ROOT, 'src', 'data', 'kronospan-worktops.ts')
const again = process.argv.includes('--pictures')
const SITE = 'https://kronospan.com'
mkdirSync(path.join(OUT, 's'), { recursive: true })

/** The collection on the site, and the heading of its table on a decor's page. */
const KINDS = [
  { kind: 'round', collection: 97, heading: 'Работни плотове със заоблен профил' },
  { kind: 'square', collection: 98, heading: 'Работни плотове с перпендикулярен профил и кант' },
  { kind: 'slim', collection: 99, heading: 'Работни плотове Slim Line' },
  { kind: 'black', collection: 144, heading: 'Black Line' },
  { kind: 'panel', collection: 102, heading: 'Кухненски стенни панели' },
]
/** What each kind is today. Another thickness is said aloud: a new product, or the wrong table was read. */
const THICKNESS = { round: 38, square: 38, slim: 12, black: 12, panel: 10 }

const headers = {
  'User-Agent': BROWSER,
  Accept: 'application/json, text/plain, */*',
  'X-Requested-With': 'XMLHttpRequest',
  // It answers only a request that comes from a page of a collection.
  Referer: `${SITE}/bg_BG/decors/by_collection/kronodesign/plotove-round-edge/`,
  Origin: SITE,
}

const decors = new Map()
for (const { kind, collection } of KINDS) {
  const res = await get(`${SITE}/bg_BG/ajax/decors/get_decors`, {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ collection_id: collection }),
  })
  const rows = await res.json()
  if (!Array.isArray(rows) || rows.length === 0) throw new Error(`empty list for ${kind}`)
  console.log(kind, rows.length)
  for (const row of rows) {
    const code = String(row.decor_number).trim()
    const decor = decors.get(code) ?? { code, name: String(row.decor_title).trim(), url: row.decor_url, kinds: [] }
    decor.kinds.push(kind)
    decors.set(code, decor)
  }
}

function pageLines(html) {
  return html
    .slice(html.indexOf('id="content"'))
    .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<!--[\s\S]*?-->/g, '')
    .replace(/<[^>]+>/g, '\n')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
}

/** Thickness and sheet sizes under one heading. */
function sizesFrom(lines, name, heading) {
  // The heading is in the list of collections too: over its table the decor's name comes first.
  for (let at = lines.indexOf(heading); at >= 0; at = lines.indexOf(heading, at + 1)) {
    const from = lines.indexOf('Формат(mm)', at)
    const to = lines.indexOf('Наличност', at)
    if (lines[at - 1] !== name || from < 0 || to < from || to - at > 60) continue
    const cells = lines.slice(from + 1, to)
    const mm = cells.filter((cell) => /^\d+(\.\d+)?$/.test(cell)).map(Number)
    const sizes = cells.filter((cell) => /^\d+x\d+$/.test(cell))
    if (mm.length && sizes.length) return { mm: mm[0], sizes: sizes.sort((a, b) => Number(a.split('x')[1]) - Number(b.split('x')[1])) }
  }
  return null
}

const known = rowsOf('kronospan-worktops.ts')
enough(decors.size, known.filter((row) => !row.gone).length, 'decors')

// 700 px across for the 3D, a small square for the list, and the average colour.
await several([...decors.values()], async (decor) => {
  const html = await (await get(`${SITE}/bg_BG${decor.url}`, { headers })).text()
  const lines = pageLines(html)
  const old = known.find((row) => row.code === decor.code)
  decor.sizes = {}
  for (const { kind, heading } of KINDS) {
    if (!decor.kinds.includes(kind)) continue
    const found = sizesFrom(lines, decor.name, heading)
    if (!found) throw new Error(`no sizes: ${decor.code} ${kind}`)
    if (found.mm !== THICKNESS[kind]) console.warn(`${decor.code} ${kind}: ${found.mm} mm`)
    decor.sizes[kind] = found
  }
  const file = path.join(OUT, `${decor.code}.jpg`)
  if (old && !again && existsSync(file)) return
  const picture = html.match(/\/public\/thumbs\/960x0\/decors\/[^"')\s]+/)
  if (!picture) throw new Error(`no picture: ${decor.code}`)
  const from = Buffer.from(await (await get(SITE + picture[0], { headers })).arrayBuffer())
  const { width, height } = await sharp(from).metadata()
  const big = await sharp(from).flatten({ background: '#ffffff' }).resize(700, Math.round((700 * height) / width)).jpeg({ quality: 80 }).toBuffer()
  writeFileSync(file, big)
  await sharp(big).resize(144, 144, { fit: 'cover', position: 'top' }).jpeg({ quality: 78 }).toFile(path.join(OUT, 's', `${decor.code}.jpg`))
  decor.mean = (await sharp(big).stats()).channels.slice(0, 3).map((channel) => channel.mean)
})

const free = takenColors(['kronospan-boards.ts', 'kronospan-color.ts', 'kastamonu-boards.ts', 'kronospan-worktops.ts', 'kaindl-panels.ts'])
const WOOD = /\b(Oak|Wood|Beech|Walnut|Ash|Pine|Elm)\b/i
const PLAIN = /^(Satin|Snow White|Black|Platinium Disk)$/i
const rows = [...decors.values()].map((decor) => {
  const old = known.find((row) => row.code === decor.code)
  return {
    code: decor.code,
    name: decor.name,
    group: old?.group ?? (WOOD.test(decor.name) ? 'Дървесни' : PLAIN.test(decor.name) ? 'Едноцветни' : 'Камък, мрамор и бетон'),
    color: old?.color ?? free.own(decor.mean),
    kinds: decor.sizes,
  }
})
// What Kronospan no longer makes stays for the kitchens that have it, but is not offered.
const gone = known.filter((old) => !rows.some((row) => row.code === old.code)).map((row) => ({ ...row, gone: true }))
writeFileSync(
  DATA,
  `/** Kronospan worktops and splashback panels, from scripts/fetch-kronospan-worktops.mjs. Pictures: public/kronospan/plot. */
export const KRONOSPAN_WORKTOPS: { code: string; name: string; group: string; color: string; kinds: Partial<Record<'round' | 'square' | 'slim' | 'black' | 'panel', { mm: number; sizes: string[] }>>; gone?: boolean }[] = [
${[...rows, ...gone].map((row) => `  ${JSON.stringify(row)},`).join('\n')}
]
`,
)
const named = (list) => list.filter((row) => !row.gone).map((row) => ({ key: row.code, name: `Цвят за плот Kronospan ${row.code} ${row.name}`, eur: null }))
shopChecked('kronospan-worktops', named(known), named(rows))
