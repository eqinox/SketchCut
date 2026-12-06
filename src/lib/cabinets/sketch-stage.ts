import { createContext } from 'react'

/**
 * Where one drawing sits in a shared picture of joined cabinets, in the shared picture's units.
 * With it every drawing covers the whole picture and puts itself in place inside, so all of them
 * land on the same screen pixels and the joined edges meet exactly.
 */
export interface SketchStage {
  left: number
  top: number
  width: number
  height: number
}
export const SketchStageContext = createContext<SketchStage | null>(null)
