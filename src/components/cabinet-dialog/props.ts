import type { Dispatch, SetStateAction } from 'react'
import type { CabinetFields } from '@/components/cabinet-dialog/logic/fields'
import type { AssemblyTimeSettings } from '@/lib/assembly-time'
import type { CabinetInstance } from '@/lib/cabinets'
import type { SavedCabinetGroup } from '@/lib/cabinets/apply'
import type { AttachedCabinet } from '@/lib/cabinets/compose'
import type { RoomPlan } from '@/lib/room'
import type { HardwareSettings } from '@/lib/settings'
import type { Sheet } from '@/types'

export interface CabinetDraft {
  typeId: string
  params: Record<string, unknown>
  quantity: number
}

export interface CabinetDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  editing?: CabinetInstance | null
  sheets: Sheet[]
  dailyRateEur: number
  settings?: { hardware: HardwareSettings; assemblyTime: AssemblyTimeSettings }
  onHardwareSettingsChange?: (settings: HardwareSettings) => void
  projectCabinets?: CabinetInstance[]
  onSave: (input: { typeId: string; params: Record<string, unknown>; quantity: number }) => void
  onSaveGroup?: (group: SavedCabinetGroup) => void
  /** Cabinets already chosen to join, when the dialog is opened from the cabinet list. */
  startAttached?: AttachedCabinet[]
  room: RoomPlan
}

/** One tab of the dialog: this cabinet or one joined to it. */
export interface CabinetDialogFormProps extends CabinetDialogProps {
  treatAsNew: boolean
  /** What is typed and chosen in this tab. `changeFields` stays the same while the tab is open. */
  fields: CabinetFields
  changeFields: Dispatch<SetStateAction<CabinetFields>>
  /** How many times the dialog went a step back or forward. */
  turns: number
  attachedRows: AttachedCabinet[]
  onAttachedRows: (rows: AttachedCabinet[]) => void
  onLiveChange: (draft: CabinetDraft) => void
  /** The other tabs, as they are now. */
  peerDrafts: Record<string, CabinetDraft>
  groupRole: 'host' | 'guest'
  lockedCabinetIds: string[]
  /** Combination id, when the open picture is a joined group saved as its own piece. */
  roomPieceIds: string[]
}

export type CabinetSettings = NonNullable<CabinetDialogProps['settings']>
