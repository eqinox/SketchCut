import { type SetStateAction, useState } from 'react'
import type { CabinetInstance } from '@/lib/cabinets'
import type { AttachedCabinet } from '@/lib/cabinets/compose'
import { useSteps } from '@/lib/steps'
import { type CabinetFields, initialFields } from '@/components/cabinet-dialog/logic/fields'
import { withKneePages } from '@/components/cabinet-dialog/logic/knee-pages'

export const HOST_TAB = 'host'

/** Everything that can be changed in the dialog. One undo goes over all of it. */
type DialogState = {
  /** What is typed in each tab. A tab in which nothing is changed is not here. */
  tabs: Record<string, CabinetFields>
  attached: AttachedCabinet[]
  /** The tab in which the last change was made. */
  at: string
}

const openedFields = (cabinet: CabinetInstance | null | undefined) => withKneePages(null, initialFields(cabinet))

/** What is typed in all the tabs of the dialog and which cabinets are joined, with the steps back and forward. */
export function useDialogSteps(host: CabinetInstance | null, startAttached: () => AttachedCabinet[]) {
  const { steps, change, undo, redo } = useSteps<DialogState>(() => ({ tabs: {}, attached: startAttached(), at: HOST_TAB }))
  // What each tab was opened with.
  const [opened, setOpened] = useState<Record<string, CabinetFields>>(() => ({ [HOST_TAB]: openedFields(host) }))
  const { now, past, future, turns, turned } = steps
  // A step back or forward goes to the tab where the change was, so that it is seen.
  const [picked, setPicked] = useState({ id: HOST_TAB, turns })
  const shown = picked.turns === turns || !turned ? picked.id : turned.at
  // A joined cabinet may be taken away, by hand or by a step back.
  const active = now.attached.some((row) => row.cabinetId === shown) ? shown : HOST_TAB
  const start = opened[active]!

  return {
    active,
    openTab: (id: string, cabinet: CabinetInstance | null | undefined) => {
      setOpened((all) => (all[id] ? all : { ...all, [id]: openedFields(cabinet) }))
      setPicked({ id, turns })
    },
    fields: now.tabs[active] ?? start,
    changeFields: (next: SetStateAction<CabinetFields>) =>
      change((all) => {
        const was = all.tabs[active] ?? start
        const fields = withKneePages(was, typeof next === 'function' ? next(was) : next)
        return fields === was ? all : { ...all, tabs: { ...all.tabs, [active]: fields }, at: active }
      }),
    attached: now.attached,
    setAttached: (attached: AttachedCabinet[]) => change((all) => ({ ...all, attached, at: active })),
    turns,
    count: past.length,
    canRedo: future.length > 0,
    undo,
    redo,
  }
}
