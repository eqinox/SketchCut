import { type Dispatch, type SetStateAction, useEffect, useMemo, useState } from 'react'
import { DEFAULT_ASSEMBLY_TIME_SETTINGS } from '@/lib/assembly-time'
import {
  type CabinetInstance, generateCabinet, repriceShelfPins, scaleCabinetResult, walkShelfPinSpots,
} from '@/lib/cabinets'
import {
  type AttachedCabinet, attachmentTouchesHost, cabinetOuterSize, spanDoorCountOf, spanDoorHingeLines, withAttachments,
} from '@/lib/cabinets/compose'
import { billSpanDoorHandles } from '@/lib/cabinets/fronts'
import { withSpanDoorMirrors } from '@/lib/cabinets/mirror'
import { DEFAULT_HARDWARE_SETTINGS } from '@/lib/settings'
import { addActions } from '@/components/cabinet-dialog/logic/add-actions'
import { cabinetParams, withCommonParams } from '@/components/cabinet-dialog/logic/build-params'
import { drawerActions } from '@/components/cabinet-dialog/logic/drawer-actions'
import { fieldSetters } from '@/components/cabinet-dialog/logic/fields'
import { finishActions } from '@/components/cabinet-dialog/logic/finish-actions'
import { fixedShelfActions } from '@/components/cabinet-dialog/logic/fixed-shelf-actions'
import { drawerLockActions, type FormBase, useAddState, zoneActions } from '@/components/cabinet-dialog/logic/form-base'
import { cabinetMeasures } from '@/components/cabinet-dialog/logic/measures'
import { movableShelfActions } from '@/components/cabinet-dialog/logic/movable-shelf-actions'
import { partitionActions } from '@/components/cabinet-dialog/logic/partition-actions'
import { partitionPlaces } from '@/components/cabinet-dialog/logic/partition-places'
import { railPlaces } from '@/components/cabinet-dialog/logic/rail-places'
import { movableShelfPlaces } from '@/components/cabinet-dialog/logic/shelf-places'
import { slidingActions } from '@/components/cabinet-dialog/logic/sliding-actions'
import { fieldsForType } from '@/components/cabinet-dialog/logic/type-defaults'
import { usePictureView } from '@/components/cabinet-dialog/logic/use-picture-view'
import type { CabinetDialogFormProps, CabinetSettings } from '@/components/cabinet-dialog/props'
import { doorUnderDrawers } from '@/lib/cabinets/zones'

/** Everything a section of the dialog may need. A section takes `form` and picks its own from it. */
export type CabinetForm = ReturnType<typeof useCabinetForm>

const NO_CABINETS: CabinetInstance[] = []
const DEFAULT_SETTINGS: CabinetSettings = { hardware: DEFAULT_HARDWARE_SETTINGS, assemblyTime: DEFAULT_ASSEMBLY_TIME_SETTINGS }

export function useCabinetForm(props: CabinetDialogFormProps) {
  const {
    editing,
    fields,
    changeFields,
    turns,
    settings = DEFAULT_SETTINGS,
    projectCabinets = NO_CABINETS,
    treatAsNew,
    attachedRows: attached,
    onAttachedRows,
    onLiveChange,
    onHardwareSettingsChange,
    peerDrafts,
    groupRole,
  } = props
  const isEdit = !!editing && !treatAsNew

  const [setters] = useState(() => fieldSetters(changeFields))
  const changeType = (id: string) => changeFields((all) => ({ ...all, ...fieldsForType(id, all) }))
  const { typeId, carcassFinishId, frontFinishId, doorHinges } = fields
  const adding = useAddState(turns)
  const locks = drawerLockActions(fields.drawerLocks, setters.setDrawerLocks)
  const zones = zoneActions(setters.setZoneUi)
  const view = usePictureView()

  // The cabinets joined to this one.
  const setAttached = (action: AttachedCabinet[] | ((rows: AttachedCabinet[]) => AttachedCabinet[])) =>
    onAttachedRows(typeof action === 'function' ? action(attached) : action)
  const attachedGuests = useMemo(
    () =>
      attached.flatMap((row) => {
        const cabinet = projectCabinets.find((item) => item.id === row.cabinetId)
        return cabinet ? [{ row, cabinet }] : []
      }),
    [attached, projectCabinets],
  )

  const builtParams = useMemo(() => cabinetParams(fields), [fields])

  // Where the hinges of the doors over this and a joined cabinet sit: inner drawers beside them get a
  // filler. Only the main cabinet carries those doors.
  const spanHingeLines = useMemo(() => {
    if (groupRole === 'guest' || attachedGuests.length === 0) return []
    const sizes = attachedGuests.map(({ cabinet }) => {
      const peer = peerDrafts[cabinet.id]
      return cabinetOuterSize(peer?.typeId ?? cabinet.typeId, peer?.params ?? cabinet.params)
    })
    const rows = attachedGuests.map(({ row }) => row)
    return spanDoorHingeLines(cabinetOuterSize(typeId, builtParams as Record<string, unknown>), rows, sizes, doorHinges)
  }, [groupRole, attachedGuests, peerDrafts, typeId, builtParams, doorHinges])

  const params = useMemo(
    () => withCommonParams(builtParams, fields, spanHingeLines),
    [builtParams, fields, spanHingeLines],
  )
  const qty = Math.max(1, parseInt(fields.quantity, 10) || 1)

  useEffect(() => {
    onLiveChange({ typeId, params, quantity: qty })
  }, [onLiveChange, typeId, params, qty])

  const editingId = editing?.id ?? null
  const result = useMemo(() => {
    try {
      const rows = attachedGuests.map((guest) => guest.row)
      const span = rows.some((row, index) => spanDoorCountOf(row) > 0 && attachmentTouchesHost(rows, index))
      const genParams = span ? { ...params, doorCount: 0 } : params
      // Shelf pins at a spot a cabinet before this one already marked go quicker.
      const generated = repriceShelfPins(
        scaleCabinetResult(generateCabinet(typeId, { ...genParams }, settings), qty),
        walkShelfPinSpots(projectCabinets, settings, editingId),
      )
      if (attachedGuests.length === 0) return generated
      const joined = withAttachments(
        generated,
        rows,
        cabinetOuterSize(typeId, params),
        attachedGuests.map(({ cabinet }) => {
          const peer = peerDrafts[cabinet.id]
          return cabinetOuterSize(peer?.typeId ?? cabinet.typeId, peer?.params ?? cabinet.params)
        }),
        settings.hardware,
        frontFinishId || carcassFinishId,
      )
      return billSpanDoorHandles(withSpanDoorMirrors(joined, params, settings), params, settings.hardware)
    } catch {
      return null
    }
  }, [typeId, params, qty, settings, attachedGuests, peerDrafts, projectCabinets, editingId, frontFinishId, carcassFinishId])

  // The assembly film shows one cabinet being made, so its times are for one copy (the first,
  // with the spots already known from cabinets before it), not for all the copies together.
  const { assemblyFilm } = view
  const filmSteps = useMemo(() => {
    if (!assemblyFilm) return []
    try {
      return repriceShelfPins(
        generateCabinet(typeId, { ...params }, settings),
        walkShelfPinSpots(projectCabinets, settings, editingId),
      ).labor.assemblySteps ?? []
    } catch {
      return []
    }
  }, [assemblyFilm, typeId, params, settings, projectCabinets, editingId])

  // A door under drawers is on their line, so the two are chosen together.
  const oneLine = doorUnderDrawers(params)
  const { innerDoors, innerDrawerFronts } = { ...fields, ...params }
  const setInnerFronts: Dispatch<SetStateAction<boolean>> = (inner) => {
    setters.setInnerDoors(inner)
    setters.setInnerDrawerFronts(inner)
  }
  const line = {
    oneLine, innerDoors, innerDrawerFronts,
    ...(oneLine ? { setInnerDoors: setInnerFronts, setInnerDrawerFronts: setInnerFronts } : {}),
  }
  const measures = cabinetMeasures({ ...fields, ...line, params, settings })
  const base: FormBase = { ...fields, ...setters, ...adding, ...locks, ...zones, ...measures, ...line, params, settings, onHardwareSettingsChange }
  const pagePlaces = partitionPlaces(base)
  const pages = { ...pagePlaces, ...partitionActions({ ...base, ...pagePlaces }) }
  const shelves = { ...movableShelfPlaces(base), ...movableShelfActions(base) }
  const fixed = fixedShelfActions(base)
  const rails = railPlaces(base)

  return {
    ...props,
    ...base,
    ...view,
    ...pages,
    ...shelves,
    ...fixed,
    ...rails,
    ...addActions({ ...base, ...pages, ...shelves, ...fixed, ...rails }),
    ...drawerActions(base),
    ...slidingActions(base),
    ...finishActions(base),
    changeType,
    projectCabinets,
    isEdit,
    attached,
    setAttached,
    attachedGuests,
    spanHingeLines,
    qty,
    result,
    filmSteps,
  }
}
