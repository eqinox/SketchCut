import { createContext } from 'react'

/** The colours shelf pins are sold in. */
export const SHELF_PIN_COLORS = [
  { id: 'white', label: 'Бели', hex: '#f4f4f2' },
  { id: 'grey', label: 'Сиви', hex: '#9ca3af' },
  { id: 'black', label: 'Черни', hex: '#1f2124' },
  { id: 'wenge', label: 'Венге', hex: '#3f2a1e' },
  { id: 'brown', label: 'Кафяви', hex: '#9a5b2c' },
] as const

export type ShelfPinColorId = (typeof SHELF_PIN_COLORS)[number]['id']

export const DEFAULT_SHELF_PIN_COLOR: ShelfPinColorId = 'white'

export function parseShelfPinColor(raw: unknown): ShelfPinColorId {
  return SHELF_PIN_COLORS.some((color) => color.id === raw) ? (raw as ShelfPinColorId) : DEFAULT_SHELF_PIN_COLOR
}

export function shelfPinColor(raw: unknown) {
  const id = parseShelfPinColor(raw)
  return SHELF_PIN_COLORS.find((color) => color.id === id)!
}

/** Colour of the shelf pins in the 3D picture, from the cabinet's choice. */
export const ShelfPinColorContext = createContext<string>(SHELF_PIN_COLORS[0].hex)

/** How far in from the shelf's front and back edge the pins sit. */
export const SHELF_PIN_EDGE_MM = 35
