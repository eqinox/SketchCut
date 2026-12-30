import { useEffect, useState } from 'react'
import { PickButton } from '@/components/ui/choice'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import type { CabinetInstance } from '@/lib/cabinets'
import { useUndoKeys } from '@/lib/steps'
import { isCombinationType, parseCombination, type AttachedCabinet } from '@/lib/cabinets/compose'
import { UndoButtons } from '@/components/ui/undo-buttons'
import { CabinetDialogForm } from '@/components/cabinet-dialog/CabinetDialogForm'
import { HOST_TAB, useDialogSteps } from '@/components/cabinet-dialog/logic/use-dialog-steps'
import type { CabinetDialogProps, CabinetDraft } from '@/components/cabinet-dialog/props'

/**
 * The dialog for a cabinet: one tab for it and one for each cabinet joined to it. The rest is in
 * `cabinet-dialog/`:
 * - `CabinetDialogForm.tsx`: all sections, in the order they are on the screen;
 * - `sections/`: one file for each section („Врати“, „Чекмеджета“, „Рафтове“…);
 * - `parts/`: small pieces that several sections use;
 * - `logic/fields.ts`: everything that can be typed or chosen, and what each field starts from;
 * - `logic/use-dialog-steps.ts`: keeps it for all the tabs, with the steps back and forward;
 * - `logic/type-defaults.ts`: what each type of cabinet starts from when it is chosen;
 * - `logic/build-params.ts`: from the fields to the cabinet's settings;
 * - `logic/measures.ts`: openings and heights, worked out from the settings;
 * - `logic/…-actions.ts`: what the buttons do; `logic/use-cabinet-form.ts` puts it all together.
 */
export function CabinetDialog(props: CabinetDialogProps) {
  const combination = props.editing && isCombinationType(props.editing.typeId) ? parseCombination(props.editing.params) : null
  const hostCabinetId = combination ? combination.hostId : props.editing?.id ?? null
  const hostCabinet = hostCabinetId ? props.projectCabinets?.find((cabinet) => cabinet.id === hostCabinetId) ?? null : null
  const [drafts, setDrafts] = useState<Record<string, CabinetDraft>>({})
  const steps = useDialogSteps(combination ? hostCabinet : props.editing ?? null, () =>
    combination
      ? combination.members
          .filter((member) => member.place !== 'host')
          .map((member) => ({
            cabinetId: member.cabinetId,
            place: member.place === 'host' ? 'right' : member.place,
            joinScrews: member.joinScrews,
            spanDoor: member.spanDoor,
            spanDoorCount: member.spanDoorCount,
          }))
      : (props.startAttached ?? []),
  )
  const { active, attached } = steps
  useUndoKeys(props.open, steps)
  useEffect(() => {
    if (!props.startAttached?.length) return
    const timer = window.setTimeout(() => {
      document.getElementById('cabinet-join')?.scrollIntoView({ block: 'center' })
    }, 60)
    return () => window.clearTimeout(timer)
  }, [])
  const changeAttached = (rows: AttachedCabinet[]) => {
    if (attached.length === 0 && rows.length > 0) {
      window.setTimeout(() => {
        document.getElementById('combination-tabs')?.scrollIntoView({ block: 'start' })
      }, 0)
    }
    steps.setAttached(rows)
  }
  const onLiveChange = (draft: CabinetDraft) => {
    setDrafts((prev) => {
      const key = active
      const current = prev[key]
      if (
        current &&
        current.typeId === draft.typeId &&
        current.quantity === draft.quantity &&
        JSON.stringify(current.params) === JSON.stringify(draft.params)
      ) {
        return prev
      }
      return { ...prev, [key]: draft }
    })
  }
  const tabs = [
    { id: HOST_TAB, label: 'Шкаф 1', hint: hostCabinet?.name ?? 'Този шкаф' },
    ...attached.map((row, index) => ({
      id: row.cabinetId,
      label: `Шкаф ${index + 2}`,
      hint: props.projectCabinets?.find((cabinet) => cabinet.id === row.cabinetId)?.name ?? '',
    })),
  ]
  const openTab = (id: string) => steps.openTab(id, props.projectCabinets?.find((cabinet) => cabinet.id === id))
  const formEditing = (): CabinetInstance | null => {
    if (active === HOST_TAB) {
      const draft = drafts[HOST_TAB]
      if (draft && hostCabinet) return { ...hostCabinet, typeId: draft.typeId, params: draft.params, quantity: draft.quantity }
      if (draft) {
        return { id: 'draft', typeId: draft.typeId, name: '', quantity: draft.quantity, params: draft.params, partIds: [] }
      }
      return combination ? hostCabinet : props.editing ?? null
    }
    const cabinet = props.projectCabinets?.find((item) => item.id === active)
    if (!cabinet) return null
    const draft = drafts[active]
    return draft ? { ...cabinet, typeId: draft.typeId, params: draft.params, quantity: draft.quantity } : cabinet
  }
  const save = (input: CabinetDraft) => {
    const merged = { ...drafts, [active]: input }
    if (attached.length === 0) {
      if (combination && hostCabinetId) {
        const host = merged[HOST_TAB] ?? (hostCabinet
          ? { typeId: hostCabinet.typeId, params: hostCabinet.params, quantity: hostCabinet.quantity }
          : input)
        props.onSaveGroup?.({
          host: { id: hostCabinetId, typeId: host.typeId, params: host.params, quantity: host.quantity },
          guests: [],
          combinationId: props.editing?.id ?? null,
        })
        if (!props.onSaveGroup) props.onSave(input)
        return
      }
      props.onSave(input)
      return
    }
    const host = active === HOST_TAB ? input : merged[HOST_TAB]
    if (!host) return
    props.onSaveGroup?.({
      host: { id: hostCabinetId, typeId: host.typeId, params: host.params, quantity: host.quantity },
      guests: attached.flatMap((row) => {
        const cabinet = props.projectCabinets?.find((item) => item.id === row.cabinetId)
        const draft = row.cabinetId === active ? input : merged[row.cabinetId]
        if (!cabinet && !draft) return []
        return [{
          id: row.cabinetId,
          typeId: draft?.typeId ?? cabinet!.typeId,
          params: draft?.params ?? cabinet!.params,
          quantity: draft?.quantity ?? cabinet!.quantity,
          place: row.place,
          joinScrews: row.joinScrews,
          spanDoor: row.spanDoor,
          spanDoorCount: row.spanDoorCount,
        }]
      }),
      combinationId: combination ? props.editing?.id ?? null : null,
    })
    if (!props.onSaveGroup) props.onSave(input)
  }
  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogContent
        className="max-h-[92vh] max-w-4xl overflow-y-auto"
        tools={
          <UndoButtons
            word="Назад"
            count={steps.count}
            onUndo={steps.count > 0 ? steps.undo : undefined}
            onRedo={steps.canRedo ? steps.redo : undefined}
          />
        }
      >
        {attached.length > 0 && (
          <div id="combination-tabs" className="flex flex-wrap gap-2">
            {tabs.map((tab) => (
              <PickButton key={tab.id} picked={active === tab.id} onClick={() => openTab(tab.id)}>
                {tab.label}
                {tab.hint ? <span className="ml-1 font-normal opacity-80">{tab.hint}</span> : null}
              </PickButton>
            ))}
          </div>
        )}
        <CabinetDialogForm
          key={active}
          {...props}
          roomPieceIds={combination && props.editing ? [props.editing.id] : []}
          editing={formEditing()}
          fields={steps.fields}
          changeFields={steps.changeFields}
          turns={steps.turns}
          treatAsNew={active === HOST_TAB && !hostCabinetId}
          attachedRows={attached}
          onAttachedRows={changeAttached}
          onLiveChange={onLiveChange}
          peerDrafts={drafts}
          groupRole={active === HOST_TAB ? 'host' : 'guest'}
          lockedCabinetIds={hostCabinetId ? [hostCabinetId] : []}
          onSave={save}
        />
      </DialogContent>
    </Dialog>
  )
}
