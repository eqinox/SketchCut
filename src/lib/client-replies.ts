import { useEffect, useSyncExternalStore } from 'react'
import { fetchClientReplies, type ClientReply } from '@/lib/client-room'
import { deleteClientReply, loadPublicShare } from '@/lib/firebase'

/**
 * What clients sent from their links, for the signed-in owner. The account holds one list; each
 * choice belongs to the project its link was made from and is shown with that project.
 */

/** Where a link was made: the project, when it was saved by then, and the cabinets in it. */
export type LinkOrigin = { projectId: string | null; cabinetIds: string[] }

type Replies = {
  userId: string | null
  rows: ClientReply[] | null
  /** By the link's id. */
  origins: Record<string, LinkOrigin>
  loading: boolean
  error: string
}

// A link never changes, so each is read once on a device: it can be as big as a whole room.
const ORIGINS_KEY = 'sketchcut:link-origins'

function savedOrigins(): Record<string, LinkOrigin> {
  try {
    const raw = JSON.parse(window.localStorage.getItem(ORIGINS_KEY) ?? '{}') as unknown
    return raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, LinkOrigin>) : {}
  } catch {
    return {}
  }
}

let state: Replies = { userId: null, rows: null, origins: {}, loading: false, error: '' }
const listeners = new Set<() => void>()

function patch(next: Partial<Replies>) {
  state = { ...state, ...next }
  for (const listener of listeners) listener()
}

function reason(problem: unknown, otherwise: string): string {
  return problem instanceof Error && problem.message ? problem.message : otherwise
}

async function originsOf(rows: ClientReply[]): Promise<Record<string, LinkOrigin>> {
  const known = savedOrigins()
  const missing = [...new Set(rows.map((row) => row.shareId))].filter((id) => !known[id])
  const found = await Promise.allSettled(missing.map((id) => loadPublicShare(id)))
  found.forEach((one, index) => {
    // Not read now: asked for again next time.
    if (one.status !== 'fulfilled') return
    const cabinets = Array.isArray(one.value?.cabinets) ? (one.value.cabinets as { id?: unknown }[]) : []
    known[missing[index]!] = {
      projectId: typeof one.value?.projectId === 'string' ? one.value.projectId : null,
      cabinetIds: cabinets.flatMap((cabinet) => (typeof cabinet?.id === 'string' ? [cabinet.id] : [])),
    }
  })
  try {
    window.localStorage.setItem(ORIGINS_KEY, JSON.stringify(known))
  } catch {
    // Full or closed storage: they are read again next time.
  }
  return known
}

export async function reloadClientReplies(userId: string): Promise<void> {
  patch(state.userId === userId ? { loading: true, error: '' } : { userId, rows: null, origins: {}, loading: true, error: '' })
  try {
    const rows = await fetchClientReplies(userId)
    const origins = await originsOf(rows)
    if (state.userId === userId) patch({ rows, origins, loading: false })
  } catch (problem) {
    if (state.userId === userId) patch({ loading: false, error: reason(problem, 'Изборите не се заредиха.') })
  }
}

/** Deletes one choice for good. */
export async function removeClientReply(userId: string, id: string): Promise<void> {
  try {
    await deleteClientReply(userId, id)
    if (state.userId === userId) patch({ rows: state.rows?.filter((row) => row.id !== id) ?? null, error: '' })
  } catch (problem) {
    if (state.userId === userId) patch({ error: reason(problem, 'Не се изтри.') })
  }
}

export function useClientReplies(userId: string | null): Replies {
  const now = useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => state,
  )
  useEffect(() => {
    // Another place in the app may have asked for the same list already.
    if (userId && state.userId !== userId) void reloadClientReplies(userId)
  }, [userId])
  return now.userId === userId ? now : { userId, rows: null, origins: {}, loading: false, error: '' }
}

export type SortedReplies = {
  /** For the project on the screen. */
  here: ClientReply[]
  /** For the other saved projects. */
  elsewhere: { reply: ClientReply; project: string }[]
  /** From a project that was never saved, or is deleted. */
  loose: ClientReply[]
}

/**
 * Sorts the choices by project. A link made before links kept their project, or before the project
 * was saved, is known by its cabinets: they keep their ids in the project.
 */
export function sortClientReplies(input: {
  rows: ClientReply[]
  origins: Record<string, LinkOrigin>
  openProjectId: string | null
  /** The cabinets on the screen now. */
  cabinetIds: string[]
  /** The saved projects, the last changed first. `null` while they are being read. */
  projects: { id: string; name: string; cabinetIds: string[] }[] | null
}): SortedReplies {
  const out: SortedReplies = { here: [], elsewhere: [], loose: [] }
  const projects = input.projects ?? []
  for (const reply of input.rows) {
    const origin = input.origins[reply.shareId]
    const common = (ids: string[]) => ids.filter((id) => origin?.cabinetIds.includes(id)).length
    const own = projects.find((project) => project.id === origin?.projectId)
    const from = own
      ? [own]
      : projects
          .filter((project) => common(project.cabinetIds) > 0)
          .sort((a, b) => common(b.cabinetIds) - common(a.cabinetIds))
    const open = input.openProjectId
    const here = open
      ? origin?.projectId === open || (!own && (from.some((project) => project.id === open) || common(input.cabinetIds) > 0))
      : common(input.cabinetIds) > 0
    if (here) out.here.push(reply)
    else if (from.length > 0) out.elsewhere.push({ reply, project: from[0]!.name })
    else if (input.projects) out.loose.push(reply)
  }
  return out
}
