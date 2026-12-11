import { DEFAULT_HARDWARE_SETTINGS, type HardwareSettings } from '@/lib/settings'
import { cabinetOuterSize, parseCombination, withAttachments, type AttachedCabinet } from './compose'
import { billSpanDoorHandles } from './fronts'
import { withSpanDoorMirrors } from './mirror'
import type { CabinetGeneratorResult } from './types'

/** A cabinet of the project, as much of it as a combination needs. */
export interface CombinationMemberCabinet {
  id: string
  typeId: string
  params: Record<string, unknown>
}

function emptyResult(): CabinetGeneratorResult {
  return {
    panels: [],
    joinery: { bottomSides: 'sides-cover-bottom', topSides: 'rails-between-sides', depth: 'flush' },
    hardware: [],
    labor: { cuttingMinutes: 0, edgingMinutes: 0, assemblyMinutes: 0, assemblySteps: [] },
    notes: [],
  }
}

/**
 * What a combination adds on top of its cabinets: the doors over two cabinets with their hinges,
 * glass and handles, and the screws between the cabinets. Each cabinet keeps its own price; this is
 * only the part that belongs to them together. Without the project's cabinets it adds nothing.
 */
export function combinationResult(
  params: Record<string, unknown>,
  cabinets: readonly CombinationMemberCabinet[] | undefined,
  settings?: unknown,
): CabinetGeneratorResult {
  const empty = emptyResult()
  const group = parseCombination(params)
  if (!group || !cabinets) return empty
  const host = cabinets.find((cabinet) => cabinet.id === group.hostId)
  if (!host) return empty
  const guests = group.members.flatMap((member) => {
    if (member.place === 'host') return []
    const cabinet = cabinets.find((item) => item.id === member.cabinetId)
    if (!cabinet) return []
    const row: AttachedCabinet = {
      cabinetId: member.cabinetId,
      place: member.place,
      joinScrews: member.joinScrews,
      spanDoor: member.spanDoor,
      spanDoorCount: member.spanDoorCount,
    }
    return [{ row, cabinet }]
  })
  if (guests.length === 0) return empty
  const base = (settings as { hardware?: HardwareSettings } | undefined)?.hardware ?? DEFAULT_HARDWARE_SETTINGS
  // The doors over both boxes hang on the main cabinet's kind of hinge.
  const kind = host.params.hingeKind
  const hardware = kind === 'soft' || kind === 'normal' ? { ...base, useNormalHinge: kind === 'normal' } : base
  const finish = String(host.params.frontFinishId || host.params.carcassFinishId || '')
  const joined = withAttachments(
    empty,
    guests.map((item) => item.row),
    cabinetOuterSize(host.typeId, host.params),
    guests.map((item) => cabinetOuterSize(item.cabinet.typeId, item.cabinet.params)),
    hardware,
    finish,
  )
  return billSpanDoorHandles(withSpanDoorMirrors(joined, host.params, settings), host.params, hardware)
}
