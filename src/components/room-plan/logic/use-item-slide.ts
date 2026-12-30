import { useMemo } from 'react'
import { itemOnPlan } from '@/components/room-plan/logic/plan-geometry'
import type { WorktopActions } from '@/components/room-plan/logic/worktop-actions'
import type { RoomSlide } from '@/lib/view3d/room-photo'
import { useLatest } from '@/lib/use-latest'
import { formatMm } from '@/lib/utils'
import { itemWarnings, movedItem } from '@/lib/worktop-place'

/** In the 3D the hobs and sinks of the picked worktop are pulled along it. */
export function useItemSlide({ pickedTop, setItem }: WorktopActions): RoomSlide | null {
  const pull = (key: string, by: number) => {
    if (!pickedTop) return null
    const { row, seat, under, params } = pickedTop
    // The worktop is measured from its left end; on some walls that is not the way the room is.
    const sign = row.turn === 0 || row.turn === 3 ? 1 : -1
    const item = params.items.find((other) => `top:${other.id}` === key)
    const next = item && movedItem(seat, under, params.items, item, item.at + sign * by, true)
    return item && next ? { top: pickedTop, next, by: (next.at - item.at) * sign } : null
  }
  const now = useLatest({
    limit: (key: string, by: number) => {
      const moved = pull(key, by)
      if (!moved) return null
      const { next } = moved
      const { row, seat, under, params } = moved.top
      const box = { ...row, ...itemOnPlan(row, params.width, params.depth, next), lift: row.lift + row.h, h: 12 }
      const items = params.items.map((other) => (other.id === next.id ? next : other))
      return { by: moved.by, box, text: `${formatMm(next.at)} отляво`, bad: itemWarnings(seat, under, items, next).length > 0 }
    },
    done: (key: string, by: number) => {
      const moved = pull(key, by)
      if (moved) setItem(moved.top, moved.next)
    },
  })
  const id = pickedTop && pickedTop.params.items.length > 0 ? pickedTop.row.id : null
  const top = pickedTop ? pickedTop.row.lift + pickedTop.row.h : 0
  const axis = pickedTop && pickedTop.row.turn % 2 === 1 ? 'y' : 'x'
  return useMemo(
    () => (id == null ? null : { id, axis, top, limit: (key, by) => now.current.limit(key, by), done: (key, by) => now.current.done(key, by) }),
    [id, axis, top, now],
  )
}
