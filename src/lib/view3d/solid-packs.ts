import { useCallback, useState } from 'react'
import type { SceneSolid } from '@/lib/cabinets/scene-solids'

/** The 3D pieces of each cabinet, as `CabinetCapture` hands them over. */
export function useSolidPacks() {
  const [packs, setPacks] = useState<ReadonlyMap<string, SceneSolid[]>>(new Map())
  const onSolids = useCallback((id: string, solids: SceneSolid[]) => {
    setPacks((prev) => (prev.get(id) === solids ? prev : new Map(prev).set(id, solids)))
  }, [])
  return { packs, onSolids }
}
