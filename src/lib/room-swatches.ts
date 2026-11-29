import { useSyncExternalStore } from 'react'
import { generateId } from '@/lib/utils'

/**
 * The user's own colours for the room: walls, floor, ceiling, bumps. A colour picked by hand, or
 * a photo (wallpaper, tiles, parquet, a paint sample) that is laid over the surface. Kept on this
 * device, so every project can use them.
 */
export type RoomSwatch = {
  id: string
  name: string
  color: string
  /** Small JPEG data URL. Missing: a plain colour. */
  image?: string
}

const KEY = 'sketchcut:room-swatches'
const HEX = /^#[0-9a-fA-F]{6}$/
const MAX = 40

let cache: RoomSwatch[] | null = null
const listeners = new Set<() => void>()

function read(): RoomSwatch[] {
  if (cache) return cache
  try {
    const raw = JSON.parse(window.localStorage.getItem(KEY) ?? '[]') as unknown
    cache = Array.isArray(raw)
      ? raw.flatMap((item): RoomSwatch[] => {
          if (!item || typeof item !== 'object') return []
          const row = item as Record<string, unknown>
          if (typeof row.id !== 'string' || typeof row.color !== 'string' || !HEX.test(row.color)) return []
          const image = typeof row.image === 'string' && row.image.startsWith('data:image/') ? row.image : undefined
          return [{ id: row.id, name: typeof row.name === 'string' ? row.name : 'Мой цвят', color: row.color.toLowerCase(), ...(image ? { image } : {}) }]
        })
      : []
  } catch {
    cache = []
  }
  return cache
}

function write(next: RoomSwatch[]) {
  cache = next.slice(0, MAX)
  try {
    window.localStorage.setItem(KEY, JSON.stringify(cache))
  } catch {
    // Full storage: keep them for this visit at least.
  }
  for (const listener of listeners) listener()
}

export function addRoomSwatch(swatch: Omit<RoomSwatch, 'id'>): RoomSwatch {
  const list = read()
  const same = list.find((item) => item.color === swatch.color.toLowerCase() && item.image === swatch.image)
  if (same) return same
  const made: RoomSwatch = { ...swatch, color: swatch.color.toLowerCase(), id: generateId() }
  write([made, ...list])
  return made
}

export function removeRoomSwatch(id: string) {
  write(read().filter((item) => item.id !== id))
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useRoomSwatches(): RoomSwatch[] {
  return useSyncExternalStore(subscribe, read, () => [])
}

/**
 * A photo from the computer or phone, made small (at most 384 px, JPEG) so it fits in the
 * project, with its average colour for the plan and the swatch.
 */
export async function photoSwatch(file: File): Promise<{ image: string; color: string }> {
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () => reject(new Error('Снимката не се отвори.'))
      el.src = url
    })
    const scale = Math.min(1, 384 / Math.max(img.naturalWidth, img.naturalHeight, 1))
    const w = Math.max(1, Math.round(img.naturalWidth * scale))
    const h = Math.max(1, Math.round(img.naturalHeight * scale))
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Снимката не се отвори.')
    ctx.drawImage(img, 0, 0, w, h)
    const image = canvas.toDataURL('image/jpeg', 0.78)
    const dot = document.createElement('canvas')
    dot.width = 1
    dot.height = 1
    const dctx = dot.getContext('2d')
    let color = '#cccccc'
    if (dctx) {
      dctx.drawImage(canvas, 0, 0, 1, 1)
      const [r, g, b] = dctx.getImageData(0, 0, 1, 1).data
      color = `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`
    }
    return { image, color }
  } finally {
    URL.revokeObjectURL(url)
  }
}
