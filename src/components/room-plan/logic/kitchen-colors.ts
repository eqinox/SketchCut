import type { RoomBase } from '@/components/room-plan/logic/room-base'
import { isDishwasherType } from '@/lib/cabinets/dishwasher'
import { isKickType, parseKickParams } from '@/lib/cabinets/kick'
import { isWorktopType, parseWorktopParams, stripLengths } from '@/lib/cabinets/worktop'
import { kitchenPartOf } from '@/lib/kitchen-part'
import { PLAIN_BOARD } from '@/lib/project-colors'
import { columnOf } from '@/lib/room-place'
import type { CabinetInstance } from '@/types'

const finishIdOf = (value: unknown) => (typeof value === 'string' ? value : PLAIN_BOARD)

/** The colours these cabinets are in, and whether they are all in the same. */
function lookOf(list: CabinetInstance[]) {
  const looks = list.map((cabinet) => {
    const carcass = finishIdOf(cabinet.params.carcassFinishId)
    return { carcass, front: finishIdOf(cabinet.params.frontFinishId) || carcass }
  })
  const first = looks[0]
  return (
    first && {
      ...first,
      oneCarcass: looks.every((look) => look.carcass === first.carcass),
      oneFront: looks.every((look) => look.front === first.front),
      frontsFollow: looks.every((look) => look.front === look.carcass),
    }
  )
}

/** What the kitchen in the room is made of, and its colours. */
export function kitchenColors({ cabinets, standing, colorPart, changeCabinets }: RoomBase) {
  const inColumnWith = (cabinet: CabinetInstance, typeId?: string) =>
    standing.some((row) => {
      if (row.cabinetId !== cabinet.id) return false
      const column = columnOf(row.id, standing)
      return typeId ? column.some((mate) => mate.typeId === typeId) : column.length > 1
    })
  const isKitchen = (cabinet: CabinetInstance) =>
    cabinet.typeId === 'kitchen-base' ||
    cabinet.typeId === 'kitchen-wall' ||
    isDishwasherType(cabinet.typeId) ||
    (cabinet.typeId === 'box' && (cabinet.params.pullPlace !== undefined || inColumnWith(cabinet, 'kitchen-base')))

  const all = cabinets.filter(isKitchen)
  const kitchenParts = {
    all,
    upper: all.filter((cabinet) => kitchenPartOf(cabinet, standing) === 'upper'),
    lower: all.filter((cabinet) => kitchenPartOf(cabinet, standing) === 'lower'),
  }
  const twoParts = kitchenParts.upper.length > 0 && kitchenParts.lower.length > 0
  const pickedPart = twoParts ? colorPart : 'all'

  /** A new cabinet of the kitchen comes in the colours of its row, or of the kitchen when it is the first there. */
  const inKitchenColors = (typeId: string, params: Record<string, unknown>, part = kitchenPartOf({ id: '', typeId }, [])): Record<string, unknown> => {
    const own = structuredClone(params)
    const look = lookOf(kitchenParts[part]) ?? lookOf(all)
    if (!look || own.carcassFinishId || own.frontFinishId) return own
    if (!isKitchen({ id: '', typeId, params: own } as CabinetInstance)) return own
    if (look.oneCarcass && look.carcass) own.carcassFinishId = look.carcass
    if (look.oneFront && look.front !== look.carcass) own.frontFinishId = look.front
    return own
  }

  // Where a column goes, said when there is one.
  const columnNote = [
    kitchenParts.upper.some((cabinet) => inColumnWith(cabinet)) ? 'Колона от два шкафа: долният е към долните, а този над него е към горните.' : '',
    kitchenParts.upper.some((cabinet) => cabinet.typeId === 'box' && !inColumnWith(cabinet)) ? 'Колоната за пералня е един шкаф и е към горните.' : '',
  ].join(' ').trim()

  const kitchenTops = cabinets.flatMap((cabinet) => (isWorktopType(cabinet.typeId) ? [{ id: cabinet.id, own: cabinet.params, params: parseWorktopParams(cabinet.params) }] : []))
  const kicks = standing.flatMap((row) => {
    const cabinet = isKickType(row.typeId) && cabinets.find((item) => item.id === row.cabinetId)
    return cabinet ? [{ id: cabinet.id, own: cabinet.params, params: parseKickParams(cabinet.params) }] : []
  })
  /** The same change on all of them, in one step. */
  const changeAll = (list: { id: string; own: Record<string, unknown> }[], patch: Record<string, unknown>) =>
    changeCabinets(list.map(({ id, own }) => ({ cabinetId: id, params: { ...own, ...patch } })))

  return {
    kitchenParts,
    twoParts,
    pickedPart,
    kitchenLook: lookOf(kitchenParts[pickedPart]),
    columnNote,
    inKitchenColors,
    kitchenTops,
    splashTops: kitchenTops.filter((top) => top.params.splash),
    stripTops: kitchenTops.filter((top) => Object.keys(stripLengths(top.params)).length > 0),
    kicks,
    setTopsThickness: (height: number) => changeAll(kitchenTops, { height }),
    /** Another plinth, the same for every row. */
    pickKick: (kickId: string) => changeAll(kicks, { kickId }),
    /** Another water strip, the same for every worktop. */
    pickStrip: (stripId: string) => changeAll(kitchenTops, { stripId }),
  }
}
export type KitchenColors = ReturnType<typeof kitchenColors>
