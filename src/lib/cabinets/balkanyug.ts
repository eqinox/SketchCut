import data from '@/data/balkanyug-pulls.json'

/** How a handle looks, for the 3D picture: a bar on two feet, a knob, a profile on the edge, a recessed one. */
export type BalkanPullKind = 'bar' | 'knob' | 'profile' | 'recessed' | 'antique'

export interface BalkanPull {
  code: string
  name: string
  priceEur: number
  color: string
  /** Hole centres (or a knob's size), mm. Missing when the shop does not say. */
  sizeMm: number | null
  kind: BalkanPullKind
  brand: string
  /** The shop's picture path. */
  img: string
  /** The product page, after /bg/product/. */
  page: string
  /** The shop no longer sells it: it stays only where it is already chosen. */
  gone?: boolean
}

const SITE = 'https://balkanyug.bg'

export const BALKAN_SOURCE = 'Балкан Юг'
export const BALKAN_SOURCE_URL: string = data.sourceUrl
/** The day the list last changed (prices or handles), as YYYY-MM-DD. */
export const BALKAN_UPDATED_AT: string = data.updatedAt

const ALL_PULLS = (data.pulls as unknown as BalkanPull[]).filter((pull) => typeof pull.code === 'string' && pull.code !== '' && typeof pull.priceEur === 'number')

/** Those to choose from. */
export const BALKAN_PULLS: readonly BalkanPull[] = ALL_PULLS.filter((pull) => !pull.gone)

const BY_CODE = new Map(ALL_PULLS.map((pull) => [pull.code, pull]))

export function balkanPull(code: string): BalkanPull | undefined {
  return BY_CODE.get(code)
}

export function balkanImage(pull: BalkanPull): string {
  return pull.img ? `${SITE}/api/uploads/shop/products/${pull.img}` : ''
}

/** The small picture, from the shop's picture path. */
export function balkanThumbOf(img: string): string {
  return img ? `${SITE}/api/uploads/shop/products/${img.replace(/\/(p-[^/]+)$/, '/thumb_$1')}` : ''
}

export function balkanThumb(pull: BalkanPull): string {
  return balkanThumbOf(pull.img)
}

export function balkanUrl(pull: { page: string }): string {
  return `${SITE}/bg/product/${pull.page}/`
}

export const BALKAN_KIND_LABEL: Record<BalkanPullKind, string> = {
  bar: 'Дръжки',
  knob: 'Топчета',
  profile: 'Профилни',
  recessed: 'Вкопани',
  antique: 'Антични',
}

/** „5.4.2026“ for the date the list last changed. */
export function balkanUpdatedLabel(): string {
  const [y, m, d] = BALKAN_UPDATED_AT.split('-').map(Number)
  return y && m && d ? `${d}.${m}.${y}` : BALKAN_UPDATED_AT
}

/**
 * The colour of the metal (or plastic) in 3D, from the shop's colour name. Two-tone handles take
 * their first colour.
 */
export function balkanFinish(color: string): { color: string; metalness: number; roughness: number } {
  const c = color.toLowerCase().split(/[/+]/)[0]!.trim()
  if (/мат\s*хром|матхром|сатен/.test(c)) return { color: '#b8bcc1', metalness: 1, roughness: 0.38 }
  if (/хром/.test(c)) return { color: '#e3e6ea', metalness: 1, roughness: 0.12 }
  if (/инокс|алум/.test(c)) return { color: '#c9cdd1', metalness: 1, roughness: 0.3 }
  if (/черен мат|черно мат/.test(c)) return { color: '#1d1e20', metalness: 0.4, roughness: 0.65 }
  if (/черен|черно/.test(c)) return { color: '#18191b', metalness: 0.6, roughness: 0.35 }
  if (/антрацит|графит|сиво|сив/.test(c)) return { color: '#45484c', metalness: 0.6, roughness: 0.45 }
  if (/антик сребро|антично сребро/.test(c)) return { color: '#8d8b86', metalness: 1, roughness: 0.5 }
  if (/антик|бронз/.test(c)) return { color: '#6d5338', metalness: 1, roughness: 0.5 }
  if (/бакър|мед/.test(c)) return { color: '#b4693e', metalness: 1, roughness: 0.35 }
  if (/злат|месинг|жълт/.test(c)) return { color: '#c9a24a', metalness: 1, roughness: 0.3 }
  if (/крем/.test(c)) return { color: '#efe6d0', metalness: 0, roughness: 0.4 }
  if (/бял|бяло|албифрин|бежов/.test(c)) return { color: '#f1efea', metalness: 0, roughness: 0.4 }
  if (/бреза|дъб/.test(c)) return { color: '#d8bf97', metalness: 0, roughness: 0.55 }
  if (/кафяв|череша|венге|орех/.test(c)) return { color: '#5a3b26', metalness: 0, roughness: 0.55 }
  return { color: '#c5c8ce', metalness: 1, roughness: 0.3 }
}
