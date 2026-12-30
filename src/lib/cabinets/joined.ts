import { finishOf, type BoardFinish } from '@/lib/board-finishes'
import {
  arrangeMany, attachmentTouchesHost, cabinetOuterSize, isCombinationType, paramsWithSpanHinges, parseCombination, spanDoorCountOf,
  spanDoorKey, spanFrontBox,
} from '@/lib/cabinets/compose'
import { mirrorLeavesNoPull, parseDoorHinges, usualHingeSide } from '@/lib/cabinets/door-hinges'
import { DOOR_SIDE_GAP_EACH } from '@/lib/cabinets/materials'
import { mirrorCoversDoor, mirrorGlass, parseMirrorSpec, type MirrorGlass } from '@/lib/cabinets/mirror'
import { pullChoiceFrom, type DoorPullPlace, type PullSku } from '@/lib/cabinets/pulls'
import { softHinges } from '@/lib/cabinets/soft-hinges'
import { loadSettings } from '@/lib/settings'
import type { CabinetInstance } from '@/types'

/** A door over more than one cabinet. */
export type SpanDoor = {
  x: number
  y: number
  w: number
  h: number
  hinge: 'left' | 'right'
  /** Where the handle is on a closed door. */
  at: 'left' | 'right' | 'center'
  soft: boolean
  glass: MirrorGlass | null
  pull?: { key: string; sku: PullSku; place?: DoorPullPlace }
}

/** The cabinets of a combination where they stand, and the doors over them. Null when it is not whole. */
export function joinedCabinets(cabinet: CabinetInstance, cabinets: CabinetInstance[], finishes: BoardFinish[]) {
  const parsed = parseCombination(cabinet.params)
  if (!parsed) return null
  const found = cabinets.find((item) => item.id === parsed.hostId)
  if (!found || isCombinationType(found.typeId)) return null
  // The doors over both boxes: the inner drawers behind them step back so the handle misses them.
  const host = { ...found, params: paramsWithSpanHinges(found, cabinets) }
  const guests = parsed.members.flatMap((member, index) => {
    if (member.place === 'host') return []
    const item = cabinets.find((row) => row.id === member.cabinetId)
    if (!item || isCombinationType(item.typeId)) return []
    return [{ key: `${member.cabinetId}-${index}`, place: member.place, cabinet: item, leaves: spanDoorCountOf(member) }]
  })
  const hostSize = cabinetOuterSize(host.typeId, host.params)
  const guestSizes = guests.map((guest) => cabinetOuterSize(guest.cabinet.typeId, guest.cabinet.params))
  const laid = arrangeMany(
    hostSize,
    guests.map((guest, index) => ({ size: guestSizes[index]!, place: guest.place })),
  )
  const rows = guests.map((guest) => ({ place: guest.place }))
  const handles = pullChoiceFrom(host.params, undefined, host.typeId)
  const mirror = parseMirrorSpec(host.params.doorMirror)
  const hinges = parseDoorHinges(host.params.doorHinges)
  const soft = softHinges(host.params, loadSettings().useNormalHinge)
  const doors: SpanDoor[] = []
  guests.forEach(({ place, leaves }, index) => {
    if (leaves < 1 || !attachmentTouchesHost(rows, index)) return
    const box = spanFrontBox(hostSize, guestSizes[index]!, place, laid.host, laid.guests[index]!)
    const leafW = box.w / leaves
    for (let leaf = 0; leaf < leaves; leaf++) {
      const key = spanDoorKey(index, leaf)
      const chosen = hinges[key]
      // Each leaf is cut 3 mm narrower than its share: 1.5 mm of fuga on each side, so two leaves
      // (and the mirrors on them) stand 3 mm apart.
      const x = box.x + leaf * leafW
      const w = leafW - 2 * DOOR_SIDE_GAP_EACH
      const glass = mirrorCoversDoor(mirror, key) ? mirrorGlass(w, box.h, mirror) : null
      const pullKey = `span:${Math.round(x)}:${Math.round(box.y)}`
      const sku = glass && mirrorLeavesNoPull(mirror) ? 'none' : handles.skuFor(pullKey)
      doors.push({
        x: x + DOOR_SIDE_GAP_EACH,
        y: box.y,
        w,
        h: box.h,
        hinge: chosen ?? usualHingeSide(leaf, leaves, true),
        at: chosen ? (chosen === 'left' ? 'right' : 'left') : leaf === 0 ? 'right' : leaf === leaves - 1 ? 'left' : 'center',
        soft,
        glass,
        ...(sku === 'none' ? {} : { pull: { key: pullKey, sku, place: handles.place } }),
      })
    }
  })
  const front = finishOf(finishes, host.params.frontFinishId) ?? finishOf(finishes, host.params.carcassFinishId)
  return {
    members: [
      ...guests.map(({ key, cabinet: guest, leaves }, index) => ({
        key,
        cabinet: guest,
        at: laid.guests[index]!,
        hideDoors: leaves > 0 && attachmentTouchesHost(rows, index),
      })),
      { key: 'host', cabinet: host, at: laid.host, hideDoors: doors.length > 0 },
    ],
    doors,
    doorColor: front?.color || '#c4a06a',
  }
}
