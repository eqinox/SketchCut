import { useState } from 'react'
import type { CabinetZoneId } from '@/lib/cabinets'
import type { HardwareSettings } from '@/lib/settings'
import type { CabinetParams } from '@/components/cabinet-dialog/logic/build-params'
import type { CabinetFields, FieldSetters } from '@/components/cabinet-dialog/logic/fields'
import type { CabinetMeasures } from '@/components/cabinet-dialog/logic/measures'
import type { PendingAdd } from '@/components/cabinet-dialog/logic/pending-add'
import { zoneOf, type ZoneUi } from '@/components/cabinet-dialog/logic/zones'
import type { CabinetSettings } from '@/components/cabinet-dialog/props'

/** What the actions of the form work with: everything known about the cabinet, without the actions themselves. */
export type FormBase = CabinetFields &
  FieldSetters &
  CabinetMeasures &
  AddState &
  LockActions &
  ZoneActions & {
    typeId: string
    params: CabinetParams
    /** A door stands under drawers, so all the fronts go over the sides or all of them between. */
    oneLine: boolean
    settings: CabinetSettings
    onHardwareSettingsChange?: (settings: HardwareSettings) => void
  }

/**
 * What is being added now: the question where it goes is still open. After a step back or forward
 * (`turns`) the question is about a cabinet that is no longer there, so it falls away.
 */
export function useAddState(turns: number) {
  const [asked, setAsked] = useState<{ turns: number; add?: PendingAdd | null; error?: string | null }>({ turns })
  const { add = null, error = null } = asked.turns === turns ? asked : {}
  return {
    pendingAdd: add,
    setPendingAdd: (next: PendingAdd | null) => setAsked((was) => ({ ...(was.turns === turns ? was : {}), turns, add: next })),
    evenPartitionError: error,
    setEvenPartitionError: (next: string | null) => setAsked((was) => ({ ...(was.turns === turns ? was : {}), turns, error: next })),
  }
}
type AddState = ReturnType<typeof useAddState>

/** Which drawer fronts stay as typed. */
export function drawerLockActions(drawerLocks: CabinetFields['drawerLocks'], setDrawerLocks: FieldSetters['setDrawerLocks']) {
  return {
    locksOf: (key: string) => drawerLocks[key] ?? [],
    setLocks: (key: string, locks: number[]) => setDrawerLocks((all) => ({ ...all, [key]: locks })),
  }
}
type LockActions = ReturnType<typeof drawerLockActions>

/** Changing what is in one opening. */
export function zoneActions(setZoneUi: FieldSetters['setZoneUi']) {
  const patchZone = (id: CabinetZoneId, next: Partial<ZoneUi>) => {
    setZoneUi((z) => ({ ...z, [id]: { ...zoneOf(z, id), ...next } }))
  }
  const clearZoneDoors = () => {
    setZoneUi((z) => {
      const next = { ...z }
      for (const id of Object.keys(next)) {
        next[id] = { ...zoneOf(next, id), doorCount: 0 }
      }
      return next
    })
  }
  return { patchZone, clearZoneDoors }
}
type ZoneActions = ReturnType<typeof zoneActions>
