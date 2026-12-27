import { KAINDL_PANELS } from '@/data/kaindl-panels'
import { KRONOSPAN_WORKTOPS } from '@/data/kronospan-worktops'
import type { BoardFinish } from '@/lib/board-finishes'

/** The products a decor is sold as: four kinds of worktop, and the splashbacks of Kronospan (`panel`) and of Kaindl. */
export type WorktopKind = 'round' | 'square' | 'slim' | 'black' | 'panel' | 'kaindl'

/** Thickness and the sizes it comes in, length × depth. */
export type WorktopStock = { mm: number; sizes: string[] }

export type WorktopDecor = {
  code: string
  name: string
  group: string
  /** No board has the same one: the 3D finds the picture by it. */
  color: string
  kinds: Partial<Record<WorktopKind, WorktopStock>>
  /** No longer made: it stays only where it is already chosen. */
  gone?: boolean
}

export const WORKTOP_KIND_NAMES: Record<WorktopKind, string> = {
  round: 'Заоблен ръб',
  square: 'Прав ръб',
  slim: 'Slim Line',
  black: 'Black Line',
  panel: 'Панел за гръб',
  kaindl: 'Панел за гръб',
}

/** Of the worktops, without the splashbacks. */
export const WORKTOP_KINDS: WorktopKind[] = ['round', 'square', 'slim', 'black']
export const SPLASH_KINDS: WorktopKind[] = ['panel', 'kaindl']

export function worktopBrand(kind: WorktopKind): 'Kronospan' | 'Kaindl' {
  return kind === 'kaindl' ? 'Kaindl' : 'Kronospan'
}

export const WORKTOP_DECOR_GROUPS = ['Дървесни', 'Камък, мрамор и бетон', 'Едноцветни']

const ALL_DECORS: WorktopDecor[] = [...KRONOSPAN_WORKTOPS, ...KAINDL_PANELS]

/** Those to choose from. */
export const WORKTOP_DECORS: WorktopDecor[] = ALL_DECORS.filter((decor) => !decor.gone)

// Both makers have a K2739, and they are not the same.
const byCode = { Kronospan: new Map<string, WorktopDecor>(), Kaindl: new Map<string, WorktopDecor>() }
for (const decor of ALL_DECORS) byCode[decor.kinds.kaindl ? 'Kaindl' : 'Kronospan'].set(decor.code, decor)
const byColor = new Map(ALL_DECORS.map((decor) => [decor.color, decor]))

const picturesOf = (decor: WorktopDecor) => (decor.kinds.kaindl ? '/kaindl/plot/' : '/kronospan/plot/')

/** A picture of a worktop's decor. The drawing lays it as it is, uncropped. */
export function isWorktopPicture(url: string): boolean {
  return url.startsWith('/kronospan/plot/') || url.startsWith('/kaindl/plot/')
}

export function worktopPicture(decor: WorktopDecor): string {
  return `${picturesOf(decor)}${decor.code}.jpg`
}

/** The small one, for a list. */
export function worktopThumb(decor: WorktopDecor): string {
  return `${picturesOf(decor)}s/${decor.code}.jpg`
}

/** „K551 Calacatta Olympus“; a few have no name. */
export function decorTitle(decor: WorktopDecor): string {
  return `${decor.code} ${decor.name}`.trim()
}

export function worktopByCode(code: string, kind: WorktopKind): WorktopDecor | undefined {
  return byCode[worktopBrand(kind)].get(code)
}

export function worktopPictureByColor(color: string): string | undefined {
  const decor = byColor.get(color.toLowerCase())
  return decor && worktopPicture(decor)
}

const ID = /^plot-([A-Za-z0-9]+)-(round|square|slim|black|panel|kaindl)$/

export function worktopFinishId(code: string, kind: WorktopKind): string {
  return `plot-${code}-${kind}`
}

export function worktopByFinishId(id: string): { decor: WorktopDecor; kind: WorktopKind; stock: WorktopStock } | undefined {
  const [, code, kind] = ID.exec(id) ?? []
  const decor = code ? worktopByCode(code, kind as WorktopKind) : undefined
  const stock = decor?.kinds[kind as WorktopKind]
  return decor && stock && { decor, kind: kind as WorktopKind, stock }
}

/** A worktop's decor as a colour, so that whatever takes a board's colour takes it too. It has no sheet price. */
export function worktopFinish(id: string): BoardFinish | undefined {
  const found = worktopByFinishId(id)
  if (!found) return undefined
  const { decor, kind, stock } = found
  return {
    id,
    name: `${kind === 'kaindl' ? 'Kaindl ' : ''}${decorTitle(decor)} · ${WORKTOP_KIND_NAMES[kind].toLowerCase().replace('line', 'Line').replace(/^[sb]/, (letter) => letter.toUpperCase())} ${stock.mm} мм`,
    color: decor.color,
    sheetPriceEur: 0,
    image: worktopPicture(decor),
  }
}

/** „4100 × 635 или 4100 × 900 мм“ */
export function stockSizes(stock: WorktopStock): string {
  const sizes = stock.sizes.map((size) => size.replace('x', ' × '))
  return `${sizes.length > 1 ? `${sizes.slice(0, -1).join(', ')} или ${sizes.at(-1)}` : sizes[0]} мм`
}
