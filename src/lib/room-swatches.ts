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

/** A photo drawn on a canvas, at most `max` px across, to pick a colour from it. */
export async function photoCanvas(file: File, max = 1200): Promise<HTMLCanvasElement> {
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () => reject(new Error('Снимката не се отвори.'))
      el.src = url
    })
    const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight, 1))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale))
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale))
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) throw new Error('Снимката не се отвори.')
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
    return canvas
  } finally {
    URL.revokeObjectURL(url)
  }
}

/**
 * The colour around a spot of the photo: the average of a small circle, so one odd pixel (dust,
 * noise) does not decide it. With no spot, the whole photo.
 */
export function colorAt(canvas: HTMLCanvasElement, at?: { x: number; y: number }, radius = 6): string {
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return '#cccccc'
  const x0 = at ? Math.max(0, Math.round(at.x - radius)) : 0
  const y0 = at ? Math.max(0, Math.round(at.y - radius)) : 0
  const x1 = at ? Math.min(canvas.width, Math.round(at.x + radius + 1)) : canvas.width
  const y1 = at ? Math.min(canvas.height, Math.round(at.y + radius + 1)) : canvas.height
  const data = ctx.getImageData(x0, y0, Math.max(1, x1 - x0), Math.max(1, y1 - y0)).data
  let r = 0
  let g = 0
  let b = 0
  let n = 0
  const w = Math.max(1, x1 - x0)
  for (let i = 0; i < data.length; i += 4) {
    const px = (i / 4) % w
    const py = Math.floor(i / 4 / w)
    if (at && Math.hypot(x0 + px - at.x, y0 + py - at.y) > radius) continue
    r += data[i]!
    g += data[i + 1]!
    b += data[i + 2]!
    n++
  }
  if (n === 0) return '#cccccc'
  return `#${[r, g, b].map((v) => Math.round(v / n).toString(16).padStart(2, '0')).join('')}`
}

/** The photo made small (at most 384 px, JPEG) to lay over a wall, the floor or the ceiling. */
export function canvasTexture(canvas: HTMLCanvasElement): string {
  const scale = Math.min(1, 384 / Math.max(canvas.width, canvas.height, 1))
  const small = document.createElement('canvas')
  small.width = Math.max(1, Math.round(canvas.width * scale))
  small.height = Math.max(1, Math.round(canvas.height * scale))
  small.getContext('2d')?.drawImage(canvas, 0, 0, small.width, small.height)
  return small.toDataURL('image/jpeg', 0.78)
}
