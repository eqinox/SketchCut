import { useEffect, useRef } from 'react'
import { withSpots } from '@/components/room-plan/logic/pieces'
import type { RoomBase } from '@/components/room-plan/logic/room-base'
import type { CabinetChange } from '@/components/room-plan/props'
import { followsCabinets } from '@/lib/cabinets/kick'
import { planEndLegs } from '@/lib/end-legs'
import { hoodDepthOf, type HoodSeen, leadingHood, planHoodDepth, planHoodSeat } from '@/lib/hood-seat'
import type { RoomPiece } from '@/lib/room'
import { layDuct, planDuct } from '@/lib/room-duct'
import { planFillers } from '@/lib/room-filler'
import { planKicks } from '@/lib/room-kick'
import { planLedPower } from '@/lib/room-led'
import { useLatest } from '@/lib/use-latest'
import { generateId } from '@/lib/utils'
import { planWorktops, type WorktopPlan } from '@/lib/worktops'

/** `key`: what is asked for, as text. The same thing is not asked for twice. */
type Step = { key: string; go: () => void } | null

/** What follows the cabinets when they are moved, resized, added or taken away. Each is a part of the step before it. */
export function useFollowers({ room, standing, cabinets, kitchen, nameOfCabinet, onLayWorktops, onResizeCabinet }: RoomBase) {
  const project = useLatest({ onLayWorktops, onResizeCabinet })
  const asked = useRef(new Map<string, string>())
  const hoodSeen = useRef<HoodSeen>(new Map())
  const splashMm = kitchen.kitchenSplashMm

  useEffect(() => {
    const change = ([first, ...more]: CabinetChange[], spots?: ReadonlyMap<string, Partial<RoomPiece>>) =>
      project.current.onResizeCabinet(first!.cabinetId, first!.params, withSpots(room.pieces, spots), more, true)
    const lay = (plan: WorktopPlan) => project.current.onLayWorktops(plan, false)
    /** Without the ids: a new piece gets another one every time. */
    const placesOf = (plan: WorktopPlan) => JSON.stringify([plan.remove, plan.lay.map((item) => [item.cabinetId, item.params, item.piece.x, item.piece.y])])

    // In this order: the worktop ends at the legs and the fillers, so it is laid after them.
    const steps: Record<string, () => Step> = {
      /** The legs beside a dishwasher. */
      legs: () => {
        const plan = planEndLegs(room, standing.filter((row) => !followsCabinets(row.typeId)))
        return plan && { key: JSON.stringify([plan.cabinetId, plan.params, [...plan.spots]]), go: () => change([plan], plan.spots) }
      },
      /** The wall cabinets are as deep as the hood under one of them, so all the doors are level with its front. */
      depths: () => {
        const leader = leadingHood(standing)
        const plan = leader && planHoodDepth(standing, hoodDepthOf(leader.params))
        return plan ? { key: JSON.stringify([plan.changes, [...plan.spots]]), go: () => change(plan.changes, plan.spots) } : null
      },
      /** A cabinet with a hood always stands on the splashback. */
      hood: () => {
        const plan = planHoodSeat(room, standing, splashMm, hoodSeen.current)
        const lifts = [...(plan?.lifts ?? [])]
        return plan && { key: JSON.stringify([plan.cabinetId, plan.params, lifts]), go: () => change([plan], new Map(lifts.map(([id, lift]) => [id, { lift }]))) }
      },
      /** The boards between a cabinet and the wall. */
      fillers: () => {
        const plan = planFillers(room, standing)
        return plan && { key: JSON.stringify(plan), go: () => lay(plan) }
      },
      kicks: () => {
        const plan = planKicks(room, standing, false, generateId)
        return plan && { key: placesOf(plan), go: () => lay(plan) }
      },
      /** The hood's pipe goes to the hole in the wall, through the cabinets on its way. */
      duct: () => {
        const changes = planDuct(layDuct(room, standing, nameOfCabinet), cabinets)
        return changes && { key: JSON.stringify(changes), go: () => change(changes) }
      },
      /** The lights under the wall cabinets always have one power supply for all of them. */
      led: () => {
        const changes = planLedPower(standing)
        return changes && { key: JSON.stringify(changes), go: () => change(changes) }
      },
      worktops: () => {
        const plan = planWorktops(room, standing, false, generateId)
        return plan && { key: placesOf(plan), go: () => lay(plan) }
      },
    }
    // One at a time: when it is done, the room is new and this runs again for the next.
    for (const [name, plan] of Object.entries(steps)) {
      const step = plan()
      if (!step) asked.current.delete(name)
      // Asked for already and still not so: leave it, instead of asking for ever.
      if (!step || step.key === asked.current.get(name)) continue
      const timer = window.setTimeout(() => {
        asked.current.set(name, step.key)
        step.go()
      }, 200)
      return () => window.clearTimeout(timer)
    }
  }, [room, standing, splashMm, cabinets, nameOfCabinet, project])
}
