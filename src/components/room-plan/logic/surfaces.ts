import { LAMINATE_OAK, type RoomPlan, SKIRTING_OAK } from '@/lib/room'
import { WENGE_COLOR, WENGE_TEXTURE } from '@/lib/room-openings'

export const FLOORS = [
  { name: 'Ламинат (от снимката: сив дъб)', color: '#8a7764', image: LAMINATE_OAK },
  { name: 'Дъб', color: '#c4a574' },
  { name: 'Бук', color: '#e6c39a' },
  { name: 'Сив', color: '#b9b3a8' },
  { name: 'Бял', color: '#f5f5f4' },
]
/** The skirting board: white, the oak from the room's photo, venge, or a colour. */
export const SKIRTINGS = [
  { name: 'Бял', value: '#f7f4ef', color: '#f7f4ef' },
  { name: 'Дъб (от снимката)', value: 'oak', color: '#b58d5c', image: SKIRTING_OAK },
  { name: 'Венге', value: 'wenge', color: WENGE_COLOR, image: WENGE_TEXTURE },
  { name: 'Сив', value: '#9a958d', color: '#9a958d' },
  { name: 'Черен', value: '#262626', color: '#262626' },
] as const
export const CEILINGS = [
  { name: 'Бяло', color: '#f6f4f0' },
  { name: 'Чисто бяло', color: '#ffffff' },
  { name: 'Крем', color: '#f1ead9' },
  { name: 'Сиво', color: '#d9d6d0' },
]
export const WALLS = [
  { name: 'Бяло', color: '#f7f5f2' },
  { name: 'Крем', color: '#f3efe6' },
  { name: 'Сиво', color: '#d9d6d0' },
  { name: 'Топло', color: '#e7d7c4' },
]

/** The room with a surface photo set, or taken off when the pick is a plain colour. */
export function withImage(room: RoomPlan, key: 'wallImage' | 'floorImage' | 'ceilingImage', image: string | undefined): RoomPlan {
  const next = { ...room }
  if (image) next[key] = image
  else delete next[key]
  return next
}
