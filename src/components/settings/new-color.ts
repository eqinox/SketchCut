import type { Dispatch, SetStateAction } from 'react'

/** A colour that is being typed in, not added yet. */
export interface NewColor {
  name: string
  color: string
  price: string
  image?: string
}
export type SetNewColor = Dispatch<SetStateAction<NewColor>>
export const NO_COLOR: NewColor = { name: '', color: '#d8d2c8', price: '' }
