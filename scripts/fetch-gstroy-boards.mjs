/**
 * The Kronospan 18 mm boards G-Stroy sells: prices, new boards, and pictures for those that have none.
 * Run: node scripts/fetch-gstroy-boards.mjs  → src/data/kronospan-boards.ts, public/kronospan. A GitHub workflow runs it every Monday.
 * What is already known about a board (name, group, colour, picture) stays: it was put right by hand in places.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'
import { enough, get, gstroyListing, pricesBefore, ROOT, rowsOf, several, shopChecked, takenColors } from './shop.mjs'

const raw = await gstroyListing('mebelni-ploskosti/lpdch', 'brands=669&characteristic_125=18%20%D0%BC%D0%BC')
const known = rowsOf('kronospan-boards.ts')
enough(raw.length, known.filter((row) => !row.gone).length, 'boards')

const colorSrc = readFileSync(path.join(ROOT, 'src', 'data', 'kronospan-color.ts'), 'utf8')
const colors = new Function(`${colorSrc.replace('export const KRONOSPAN_COLORS =', 'return ')}`)()
const swatches = new Map()
for (const color of colors) {
  swatches.set(color.code, { name: color.name, image: color.image, color: color.color })
  for (const combo of color.combinations) {
    if (!swatches.has(combo.code)) swatches.set(combo.code, { name: combo.name, image: combo.image, color: combo.color })
  }
}

const COLOR_GROUP = new Map()
const groups = {
  Бели: ['K8681', 'K8685', 'K8100', 'K110', 'K101', '114'],
  Сиви: ['K191', 'K112', '0540', 'K1700', 'K522', 'K197', 'K519', 'K523', 'K171', 'K6299', 'K162', 'K164', 'K166', 'K096'],
  Черни: ['K190'],
  'Бежови и кафяви': ['K564', 'K7031', '0514', 'K5982', '0522', 'K680', 'K681', '0515', 'K7045', 'K5981', 'K8533', 'K301', 'K7166', 'K684', 'K7181'],
  Цветни: ['K134', 'K516', 'K132', 'K7113', 'K514', 'K098', 'K9551', 'K686', 'K513', 'K512', 'K682', 'K683', 'K515', 'K518', 'K517', 'K125', 'K5994', 'K8984', 'K685', 'K7063', 'K097', 'K7190', 'K9561', 'K521', '0244', 'K520', 'K687'],
}
for (const [label, codes] of Object.entries(groups)) {
  for (const code of codes) COLOR_GROUP.set(code, label)
}

const SURFACE = {
  PE: 'шагре',
  PD: 'пясъчна',
  SM: 'гладко',
  BS: 'офисна',
  SU: 'супер мат',
  UM: 'ултра мат',
  PW: 'дървесен фладер',
  SN: 'дълбок фладер',
  PN: 'камък',
  RT: 'рустик',
  RW: 'дървесен фладер',
  HU: 'синхронизиран дъб',
  AD: 'синхронизиран дъб',
  PV: 'дъб',
}

const CYR = { А: 'A', В: 'B', Е: 'E', К: 'K', М: 'M', Н: 'H', О: 'O', Р: 'P', С: 'C', Т: 'T', Х: 'X', У: 'Y' }
function latin(text) {
  return text.replace(/[АВЕКМНОРСТХУ]/g, (ch) => CYR[ch] || ch)
}

const WOOD = /OAK|WALNUT|ASH|BEECH|CHERRY|MAPLE|WENGE|ELM|PINE|ALDER|BIRCH|HICKORY|CHESTNUT|WOOD|CANELLA|ARTWOOD|OREGON|BOLO|SPRUCE|FIR|TEAK|ACACIA|POPLAR|APPLE|PEAR|ZEBRA|FINELINE|MOCCA/
const STONE = /CONCRETE|GRANITE|MARBLE|STONE|SLATE|ALBUS|AROSA|FLOW|TESSEA|TERRA|METAL|ALUMINIUM|ALUMINUM|GRANADA|ATELIER/

function canonicalCode(shopCode, english, bulgarian) {
  const digits = shopCode.replace(/\D/g, '')
  const hadK = /[KК]/.test(shopCode)
  if (hadK) return `K${digits}`
  const blob = `${bulgarian} ${english}`.toUpperCase()
  if (digits === '514' && blob.includes('IVORY')) return '0514'
  if (digits === '515' && blob.includes('SAND')) return '0515'
  if (digits === '522' && blob.includes('BEIGE')) return '0522'
  if (digits === '540' && blob.includes('MANHATTAN')) return '0540'
  if (digits === '244' && blob.includes('PETROL')) return '0244'
  if (digits === '110' || blob.includes('КОРПУС')) return 'K110'
  if (digits === '101' || blob.includes('FRONT')) return 'K101'
  if (swatches.has(`K${digits}`)) return `K${digits}`
  if (swatches.has(digits.padStart(4, '0'))) return digits.padStart(4, '0')
  if (swatches.has(digits)) return digits
  return digits
}

function groupFor(code, name) {
  if (COLOR_GROUP.has(code)) return COLOR_GROUP.get(code)
  const upper = name.toUpperCase()
  if (WOOD.test(upper)) return 'Дървесни'
  if (STONE.test(upper)) return 'Камък и бетон'
  if (/WHITE|БЯЛ/.test(upper)) return 'Бели'
  if (/RED|BLUE|GREEN|YELLOW|PINK|ORANGE/.test(upper)) return 'Цветни'
  return 'Други'
}

const boards = []
for (const row of raw) {
  let title = row.title.replace(/^ЛАМИНИРАНО ПДЧ\s+/, '')
  title = title.replace(/---/g, '').replace(/\s*2800х2070х18.*$/i, '').trim()
  const match = title.match(/^((?:[KК]\d+|\d+[KК]?))\s+([A-ZА-Я]{2})(?:\s+\/[^/]+\/)?\s+(.+)$/)
  if (!match) {
    console.warn(`not read: ${row.title}`)
    continue
  }
  const surface = latin(match[2])
  const parts = match[3].trim().split(/\s+\/\s+/)
  const english = parts.at(-1).trim()
  const code = canonicalCode(latin(match[1]), english, parts.slice(0, -1).join(' / '))
  // The same board twice in the shop: the first one is the current one.
  if (boards.some((board) => board.code === code && board.surface === surface)) continue
  const old = known.find((board) => board.code === code && board.surface === surface)
  // „По запитване“: the last known price stays.
  const priceEur = row.eur ?? old?.priceEur ?? 0
  const like = old ?? known.find((board) => board.code === code)
  const swatch = swatches.get(code)
  const plain = english === english.toUpperCase() ? english.toLowerCase().replace(/(^|\s)\p{L}/gu, (letter) => letter.toUpperCase()) : english
  const name = like?.name ?? swatch?.name ?? plain
  const image = like?.image ?? (existsSync(path.join(ROOT, 'public', 'kronospan', `${code}.jpg`)) ? `/kronospan/${code}.jpg` : swatch?.image)
  boards.push({
    code,
    name,
    surface,
    surfaceLabel: SURFACE[surface] || surface,
    priceEur,
    ...(old ? pricesBefore(old, priceEur) : {}),
    group: like?.group ?? groupFor(code, `${name} ${english}`),
    color: like?.color ?? swatch?.color,
    ...(image ? { image } : {}),
    from: row.img,
  })
}

/** 480 × 720 with the grain along its height, like the others. The shop's are 780 × 600 and the grain goes either way. */
async function picture(url) {
  let file = Buffer.from(await (await get(url)).arrayBuffer())
  // Some stand in a white frame: it is cut away, with the edge where it fades into the picture.
  const { width, height } = await sharp(file).metadata()
  const inner = await sharp(file).trim({ background: '#ffffff', threshold: 14 }).toBuffer({ resolveWithObject: true })
  if (inner.info.width < width * 0.9 && inner.info.height < height * 0.9 && inner.info.width > 100 && inner.info.height > 100)
    file = await sharp(inner.data).extract({ left: 6, top: 6, width: inner.info.width - 12, height: inner.info.height - 12 }).toBuffer()
  const { data, info } = await sharp(file).greyscale().resize(300, 300, { fit: 'cover' }).raw().toBuffer({ resolveWithObject: true })
  let [across, along] = [0, 0]
  for (let y = 0; y < info.height - 1; y++)
    for (let x = 0; x < info.width - 1; x++) {
      const at = y * info.width + x
      across += Math.abs(data[at] - data[at + 1])
      along += Math.abs(data[at] - data[at + info.width])
    }
  const turned = along > across * 1.1 ? await sharp(file).rotate(90).toBuffer() : file
  return sharp(turned).resize(480, 720, { fit: 'cover' }).flatten({ background: '#ffffff' }).jpeg({ quality: 82 }).toBuffer()
}

// Plain white and plain red need no picture: their colour is enough.
const PLAIN = new Set(['Бели', 'Сиви', 'Черни', 'Бежови и кафяви', 'Цветни'])
const bare = [...new Map(boards.filter((board) => !board.image && board.from && !(board.color && PLAIN.has(board.group))).map((board) => [board.code, board])).values()]
const free = takenColors(['kronospan-boards.ts', 'kronospan-color.ts', 'kastamonu-boards.ts', 'kronospan-worktops.ts', 'kaindl-panels.ts'])
const drawn = await several(bare, async (board) => {
  const file = await picture(board.from)
  return { file, means: (await sharp(file).stats()).channels.slice(0, 3).map((channel) => channel.mean) }
})
bare.forEach((board, i) => {
  writeFileSync(path.join(ROOT, 'public', 'kronospan', `${board.code}.jpg`), drawn[i].file)
  const color = free.own(drawn[i].means)
  for (const same of boards) if (same.code === board.code) Object.assign(same, { color, image: `/kronospan/${board.code}.jpg` })
})
if (bare.length) console.log(`pictures: ${bare.map((board) => board.code).join(' ')}`)

// A board the shop no longer has stays for the projects that use it, but is not offered.
const gone = known.filter((row) => !boards.some((board) => board.code === row.code && board.surface === row.surface)).map((row) => ({ ...row, gone: true }))
const ORDER = ['Бели', 'Сиви', 'Черни', 'Бежови и кафяви', 'Цветни', 'Дървесни', 'Камък и бетон', 'Други']
const rows = [...boards.map(({ from, ...board }) => ({ ...board, color: board.color ?? '#c4a574' })), ...gone].sort(
  (a, b) => ORDER.indexOf(a.group) - ORDER.indexOf(b.group) || a.code.localeCompare(b.code, 'en') || a.surface.localeCompare(b.surface),
)
writeFileSync(
  path.join(ROOT, 'src', 'data', 'kronospan-boards.ts'),
  `/** Kronospan 18 mm boards from G-Stroy, one row per surface, from scripts/fetch-gstroy-boards.mjs. \`was\`: its earlier prices. \`gone\`: no longer sold. */
export const KRONOSPAN_BOARDS: { code: string; name: string; surface: string; surfaceLabel: string; priceEur: number; was?: number[]; group: string; color: string; image?: string; gone?: boolean }[] = [
${rows.map((row) => `  ${JSON.stringify(row)},`).join('\n')}
]
`,
)
const priced = (list) => list.filter((row) => !row.gone).map((row) => ({ key: `${row.code}-${row.surface}`, name: `ПДЧ Kronospan ${row.code} ${row.name}, ${row.surfaceLabel}`, eur: row.priceEur }))
shopChecked('gstroy-boards', priced(known), priced(rows))
