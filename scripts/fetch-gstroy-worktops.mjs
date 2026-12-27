/**
 * What G-Stroy sells for a kitchen's worktop and splashback, with the price of a whole one:
 * the Kronospan worktops (pictures: fetch-kronospan-worktops.mjs) and all the two-sided backs, Kronospan and Kaindl.
 * Writes src/data/gstroy-worktops.ts, src/data/kaindl-panels.ts and public/kaindl/plot.
 * Every week (a GitHub workflow): node scripts/fetch-gstroy-worktops.mjs --prices, the prices and the pictures of the new ones only.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'
import { enough, get, gstroyListing, ROOT, rowsOf, shopChecked, takenColors } from './shop.mjs'

const PICTURES = path.join(ROOT, 'public', 'kaindl', 'plot')
const onlyPrices = process.argv.includes('--prices')

/** The shop writes the codes and the × with Cyrillic letters. */
const latin = (text) => text.replace(/К/g, 'K').replace(/х/g, 'x').replace(/\s+/g, ' ').trim()

async function category(name) {
  const rows = await gstroyListing(`rabotni-plotove-i-grabcheta/${name}`)
  console.log(name, rows.length)
  return rows.map((row) => ({ ...row, title: latin(row.title), raw: row.title }))
}

const goods = new Map((await Promise.all(['grabcheta', 'rabotni-plotove', 'slim-line'].map(category))).flat().map((item) => [item.id, item]))

// The shop says 2738 and K013, Kronospan K2738 and K013: the number decides.
const bare = (code) => code.replace(/^K/, '').replace(/^0+/, '')
const kronospan = readFileSync(path.join(ROOT, 'src', 'data', 'kronospan-worktops.ts'), 'utf8')
const kronoCodes = new Map([...kronospan.matchAll(/"code":"([^"]+)"/g)].map((hit) => [bare(hit[1]), hit[1]]))

const products = []
const kaindlNames = new Map()
const strange = []
for (const item of goods.values()) {
  const size = item.title.match(/(\d{4})x(\d{3,4})x(\d+)/)
  if (!size) continue
  const isPanel = /ГРЪБ/.test(item.title)
  const isTop = /ТЕРМОПЛОТ/.test(item.title)
  if (!isPanel && !isTop) continue
  if (item.brand === 'KAINDL' && isTop) {
    // Its name goes to the back of the same decor.
    const hit = item.title.match(/(?:^|\s)(K?\d{4,5})(?=\s)/)
    const name = item.raw
      .replace(/slim line/i, ' ')
      .split(/\s+/)
      // Without the code, the size, the two letters of its surface, and what every worktop has.
      .filter((word) => word && !/\d/.test(word) && !/^[A-ZА-Я]{2}$/.test(word) && !/^(ТЕРМОПЛОТ|бежово|бяло|черно|сиво|ядро|КАНТ|ПРОФИЛ|ANTIFINGERPRINT|КЛ-*|ек|-+)$/.test(word))
      .join(' ')
    // Of its worktops the one with an English name: the shop translates some of them.
    if (hit && name && (!kaindlNames.has(hit[1]) || /[А-Я]/.test(kaindlNames.get(hit[1])))) kaindlNames.set(hit[1], name)
    continue
  }
  const codes = isPanel
    ? (item.title.match(/(K?\d{3,5}(?:SQ)?) ?\/ ?(K?\d{3,5}(?:SQ)?)/)?.slice(1) ?? [])
    : [item.title.match(/(?:^|\s)(K?\d{3,4}K?)(?=\s)/)?.[1]?.replace(/^(\d+)K$/, 'K$1')].filter(Boolean)
  if (codes.length === 0) {
    strange.push(item.title)
    continue
  }
  const own = item.brand === 'KRONOSPAN' ? codes.map((code) => kronoCodes.get(bare(code)) ?? code) : codes
  for (const code of own) if (item.brand === 'KRONOSPAN' && !kronoCodes.has(bare(code))) strange.push(`${code}: ${item.title}`)
  products.push({
    id: item.id,
    kind: isPanel ? (item.brand === 'KAINDL' ? 'kaindl' : 'panel') : /slim line/i.test(item.title) ? 'slim' : /КАНТ ПРОФИЛ/.test(item.raw) ? 'square' : 'round',
    codes: own,
    long: Number(size[1]),
    deep: Number(size[2]),
    mm: Number(size[3]),
    eur: item.eur,
    ...(/ГЛАНЦ/.test(item.title) ? { gloss: true } : {}),
    // Marked by the shop so when it is on the way out.
    ...(/---/.test(item.title) ? { last: true } : {}),
  })
}
const known = rowsOf('gstroy-worktops.ts')
enough(products.length, known.filter((row) => !row.gone).length, 'worktops and backs')
// „По запитване“: the last known price stays. What is no longer sold stays for the kitchens that have it, after all the others.
for (const row of products) row.eur ??= known.find((old) => old.id === row.id)?.eur ?? null
const gone = known.filter((old) => !products.some((row) => row.id === old.id)).map((row) => ({ ...row, gone: true }))
if (strange.length) console.warn(`not known:\n  ${strange.join('\n  ')}`)
writeFileSync(
  path.join(ROOT, 'src', 'data', 'gstroy-worktops.ts'),
  `/** Whole worktops and splashbacks in G-Stroy with their prices, from scripts/fetch-gstroy-worktops.mjs. A back has a decor on each side. \`gone\`: no longer sold. */
export const GSTROY_WORKTOPS: { id: string; kind: 'round' | 'square' | 'slim' | 'panel' | 'kaindl'; codes: string[]; long: number; deep: number; mm: number; eur: number | null; gloss?: boolean; last?: boolean; gone?: boolean }[] = [
${[...products, ...gone].map((row) => `  ${JSON.stringify(row)},`).join('\n')}
]
`,
)
const NAMES = { round: 'Плот', square: 'Плот с прав ръб', slim: 'Плот Slim Line', panel: 'Гръб Kronospan', kaindl: 'Гръб Kaindl' }
const priced = (rows) => rows.filter((row) => !row.gone).map((row) => ({ key: row.id, name: `${NAMES[row.kind]} ${row.codes.join(' / ')}, ${row.long} × ${row.deep} × ${row.mm} мм`, eur: row.eur }))
shopChecked('gstroy-worktops', priced(known), priced(products))

/**
 * The picture for each decor, chosen by eye: the pictures of a back do not come in the order of its codes,
 * and many worktops are shown in a kitchen. `turn`: its pattern goes across. `trim`: it has an empty border.
 * `flat`: one colour, with only a shine over it. A new decor is said aloud and needs a line there.
 */
const shown = JSON.parse(readFileSync(path.join(ROOT, 'scripts', 'kaindl-pictures.json'), 'utf8'))
const GROUPS = { wood: 'Дървесни', stone: 'Камък, мрамор и бетон', plain: 'Едноцветни' }
/** 700 px to the picture's width: a worktop's depth, 1 px to the millimetre. */
const ACROSS = 700

const colors = takenColors(['kronospan-boards.ts', 'kronospan-color.ts', 'kastamonu-boards.ts', 'kronospan-worktops.ts', 'kaindl-panels.ts'])
const title = (name) => (/[А-Я]/.test(name) ? name[0] + name.slice(1).toLowerCase() : name.replace(/\w+/g, (word) => word[0].toUpperCase() + word.slice(1).toLowerCase()))

mkdirSync(path.join(PICTURES, 's'), { recursive: true })
const codes = [...new Set(products.filter((row) => row.kind === 'kaindl').flatMap((row) => row.codes))]
const had = rowsOf('kaindl-panels.ts')
const rows = []
// Every week only the new ones are drawn. Without --prices all of them are drawn again.
const queue = codes.flatMap((code, index) => (onlyPrices && had.some((row) => row.code === code) ? [] : [{ code, index }]))
await Promise.all(
  Array.from({ length: 5 }, async () => {
    for (let next; (next = queue.shift()); ) {
      const { code, index } = next
      const from = shown[code]
      if (!from) {
        // In the workflow it is a note on the run; the app says it among the changes.
        console.warn(`::warning::Kaindl ${code}: няма избрана снимка (scripts/kaindl-pictures.json)`)
        continue
      }
      const file = Buffer.from(await (await get(from.url)).arrayBuffer())
      let picture = await sharp(file).flatten({ background: '#ffffff' }).toBuffer()
      if (from.trim) picture = await sharp(picture).trim({ threshold: from.flat ? 1 : 12 }).toBuffer()
      if (from.turn) picture = await sharp(picture).rotate(90).toBuffer()
      let { width, height } = await sharp(picture).metadata()
      if (from.trim) {
        // The border fades into the picture.
        const edge = Math.round(Math.min(width, height) * 0.012)
        picture = await sharp(picture).extract({ left: edge, top: edge, width: width - 2 * edge, height: height - 2 * edge }).toBuffer()
        ;({ width, height } = await sharp(picture).metadata())
      }
      // The wide ones show twice the depth of a worktop: a square of it is the real size.
      if (width / height > 1.5) {
        picture = await sharp(picture).extract({ left: Math.round((width - height) / 2), top: 0, width: height, height }).toBuffer()
        width = height
      }
      // Turned ones are as long as they were wide: only the depth of a worktop is taken.
      if (height / width > 1.6) {
        picture = await sharp(picture).extract({ left: 0, top: 0, width, height: Math.round(width * 1.5) }).toBuffer()
        height = Math.round(width * 1.5)
      }
      const mean = (await sharp(picture).stats()).channels.slice(0, 3).map((channel) => channel.mean)
      const tall = Math.round((ACROSS * height) / width)
      const big = from.flat
        ? sharp({ create: { width: ACROSS, height: ACROSS, channels: 3, background: { r: Math.round(mean[0]), g: Math.round(mean[1]), b: Math.round(mean[2]) } } })
        : sharp(picture).resize(ACROSS, tall)
      const done = await big.jpeg({ quality: 80 }).toBuffer()
      writeFileSync(path.join(PICTURES, `${code}.jpg`), done)
      await sharp(done).resize(144, 144, { fit: 'cover' }).jpeg({ quality: 78 }).toFile(path.join(PICTURES, 's', `${code}.jpg`))
      rows[index] = { code, name: from.name ?? title(kaindlNames.get(code) ?? ''), group: GROUPS[from.group], mean }
    }
  }),
)
// A drawn one again keeps its colour. The ones that are not sold any more stay: a kitchen may have them.
const drawn = rows.filter(Boolean).map(({ mean, ...row }) => ({ ...row, color: had.find((old) => old.code === row.code)?.color ?? colors.own(mean), kinds: { kaindl: { mm: 15, sizes: ['4100x640'] } } }))
const decors = [...had.map((old) => drawn.find((row) => row.code === old.code) ?? old), ...drawn.filter((row) => !had.some((old) => old.code === row.code))]
writeFileSync(
  path.join(ROOT, 'src', 'data', 'kaindl-panels.ts'),
  `/** The decors of the Kaindl splashbacks, from scripts/fetch-gstroy-worktops.mjs. Pictures: public/kaindl/plot. */
export const KAINDL_PANELS = [
${decors.map((row) => `  ${JSON.stringify(row)},`).join('\n')}
]
`,
)
console.log(`wrote ${decors.length} decors`)
