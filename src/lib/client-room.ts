import { isCombinationType } from '@/lib/cabinets/compose'
import { isWorktopType } from '@/lib/cabinets/worktop'
import { applyVariant, type ColorVariant } from '@/lib/color-variants'
import { parsePullSku, type PullSku } from '@/lib/cabinets/pulls'
import { loadClientReplies, sendClientReply } from '@/lib/firebase'
import { swapColor } from '@/lib/project-colors'
import type { CabinetInstance } from '@/types'

/** What the client tried in the shared room: colour groups swapped and one handle for all. */
export type ClientChoices = {
  /** One of the ready variants the workshop made; null is the project as it is. */
  variant: string | null
  /** Colour the project (or the variant) had → colour the client picked. */
  colors: Record<string, string>
  /** One handle on every door and drawer; null keeps the handles of the project. */
  handle: PullSku | null
  /** Hinges that close softly or the plain ones; null keeps the project's. */
  hinges?: Motion | null
  /** Drawer slides that close softly or plain roller ones; null keeps the project's. */
  slides?: Motion | null
}

/** Soft closing, or the plain kind. */
export type Motion = 'soft' | 'normal'

export const NO_CHOICES: ClientChoices = { variant: null, colors: {}, handle: null, hinges: null, slides: null }

export function parseMotion(raw: unknown): Motion | null {
  return raw === 'soft' || raw === 'normal' ? raw : null
}

/** A cabinet's drawers on soft or plain slides. The length is worked out again for the new kind. */
function withSlides(params: Record<string, unknown>, motion: Motion): Record<string, unknown> {
  const now = params.slideKind
  const soft = now === 'soft-full' || now === 'soft-partial'
  if (motion === 'soft' ? soft : now === 'roller' || now === undefined) return params
  return { ...params, slideKind: motion === 'soft' ? 'soft-full' : 'roller' }
}

function withHandle(params: Record<string, unknown>, sku: PullSku): Record<string, unknown> {
  const next: Record<string, unknown> = { ...params }
  delete next.handleOverrides
  next.includeHandles = sku !== 'none'
  next.handleSku = sku === 'none' ? 'normal' : sku
  return next
}

/**
 * The project's cabinets with the client's choices on them. Every colour group is swapped from
 * the project's own colour, so two groups never run into each other: group 1 made the colour of
 * group 2 stays its own group.
 */
export function applyClientChoices(
  cabinets: CabinetInstance[],
  choices: ClientChoices,
  variants: ColorVariant[] = [],
): CabinetInstance[] {
  const variant = choices.variant ? variants.find((item) => item.id === choices.variant) : undefined
  if (variant) cabinets = applyVariant(cabinets, variant)
  const swaps = Object.entries(choices.colors).filter(([from, to]) => from !== to)
  return cabinets.map((cabinet) => {
    if (isCombinationType(cabinet.typeId) || isWorktopType(cabinet.typeId)) return cabinet
    let params = cabinet.params
    // First every changed colour to a mark of its own, then each mark to the new colour.
    swaps.forEach(([from], index) => {
      params = swapColor(params, from, `__client_${index}`) ?? params
    })
    swaps.forEach(([, to], index) => {
      params = swapColor(params, `__client_${index}`, to) ?? params
    })
    if (choices.handle) params = withHandle(params, choices.handle)
    if (choices.hinges) params = { ...params, hingeKind: choices.hinges }
    if (choices.slides) params = withSlides(params, choices.slides)
    return params === cabinet.params ? cabinet : { ...cabinet, params }
  })
}

/** A client's choice, sent from the shared room to the person who made the link. */
export type ClientReply = {
  id: string
  shareId: string
  createdAt: number
  name: string
  note: string
  choices: ClientChoices
  /** The price the client saw with these choices, when the link shows one. */
  price: number | null
  /** The variant's name as the client saw it. */
  variantName: string
}

export async function sendClientChoices(input: {
  ownerId: string
  shareId: string
  name: string
  note: string
  choices: ClientChoices
  price: number | null
  variantName?: string
}): Promise<void> {
  const colors = Object.fromEntries(Object.entries(input.choices.colors).filter(([from, to]) => from !== to).slice(0, 30))
  await sendClientReply(input.ownerId, {
    shareId: input.shareId,
    createdAt: Date.now(),
    name: input.name.trim().slice(0, 80),
    note: input.note.trim().slice(0, 1000),
    colors,
    handle: input.choices.handle,
    hinges: input.choices.hinges ?? null,
    slides: input.choices.slides ?? null,
    variant: input.choices.variant,
    variantName: (input.variantName ?? '').slice(0, 60),
    price: input.price != null && Number.isFinite(input.price) ? Math.round(input.price * 100) / 100 : null,
  })
}

function parseReply(id: string, raw: Record<string, unknown>): ClientReply | null {
  if (typeof raw.shareId !== 'string') return null
  const colors: Record<string, string> = {}
  if (raw.colors && typeof raw.colors === 'object' && !Array.isArray(raw.colors)) {
    for (const [from, to] of Object.entries(raw.colors as Record<string, unknown>)) {
      if (typeof to === 'string') colors[from] = to
    }
  }
  const handle = typeof raw.handle === 'string' && parsePullSku(raw.handle) === raw.handle ? (raw.handle as PullSku) : null
  return {
    id,
    shareId: raw.shareId,
    createdAt: typeof raw.createdAt === 'number' ? raw.createdAt : 0,
    name: typeof raw.name === 'string' ? raw.name : '',
    note: typeof raw.note === 'string' ? raw.note : '',
    choices: {
      variant: typeof raw.variant === 'string' ? raw.variant : null,
      colors,
      handle,
      hinges: parseMotion(raw.hinges),
      slides: parseMotion(raw.slides),
    },
    price: typeof raw.price === 'number' ? raw.price : null,
    variantName: typeof raw.variantName === 'string' ? raw.variantName : '',
  }
}

export async function fetchClientReplies(userId: string): Promise<ClientReply[]> {
  const rows = await loadClientReplies(userId)
  return rows.flatMap((row) => {
    const reply = parseReply(row.id, row.data)
    return reply ? [reply] : []
  })
}
