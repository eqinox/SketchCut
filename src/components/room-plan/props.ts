import type { BoardFinish } from '@/lib/board-finishes'
import type { SortedReplies } from '@/lib/client-replies'
import type { ClientChoices } from '@/lib/client-room'
import type { ColorVariant } from '@/lib/color-variants'
import type { ColorStart } from '@/lib/project-colors'
import type { RoomPiece, RoomPlan } from '@/lib/room'
import type { OwnerPricing } from '@/lib/room-share'
import type { KitchenSizes, WorktopBilling } from '@/lib/settings'
import type { WorktopPlan } from '@/lib/worktops'
import type { CabinetInstance } from '@/types'

/** A new cabinet: what it is and where it stands. */
type NewCabinet = { typeId: string; params: Record<string, unknown> }
type NewPiece = Omit<RoomPiece, 'cabinetId'>
/** New params of a cabinet that is already in the project. */
export type CabinetChange = { cabinetId: string; params: Record<string, unknown> }

export type RoomPlanProps = {
  room: RoomPlan
  cabinets: CabinetInstance[]
  finishes: BoardFinish[]
  userId: string | null
  /** The saved project that is open. A client's link remembers it. */
  projectId: string | null
  /** What clients sent, by project. */
  clientReplies: SortedReplies
  onChange: (room: RoomPlan) => void
  /** Opens the full cabinet form for this cabinet id. */
  onEditCabinet: (cabinetId: string) => void
  /** Adds a cabinet and stands it at its spot. `more`: the cabinets standing on it, when it is a column. */
  onCreateCabinet: (input: NewCabinet, piece: NewPiece, more?: { input: NewCabinet; piece: NewPiece }[]) => void
  /** Removes a cabinet from the project list (and so from cutting and price). */
  onRemoveCabinet: (cabinetId: string) => void
  /**
   * A cabinet's new params and where the pieces of the room stand after that, as one step.
   * `more`: the other cabinets changed with it. `follows`: it only follows the step before, so it is undone with it.
   */
  onResizeCabinet: (cabinetId: string, params: Record<string, unknown>, pieces: RoomPiece[], more?: CabinetChange[], follows?: boolean) => void
  /** Lays, moves and takes away worktops. Not its own step when they only follow the cabinets. */
  onLayWorktops: (plan: WorktopPlan, ownStep: boolean) => void
  /** Saves the worktop's price per metre in the settings. */
  onWorktopPrice: (eurPerMeter: number) => void
  /** The same for the splashback. */
  onSplashPrice: (eurPerMeter: number) => void
  /** Saves the price of the channel the LED strip lies in. */
  onLedProfilePrice: (eurPerMeter: number) => void
  /** Saves how big the ready kitchen cabinets are made and how high they hang. */
  onKitchenSizes: (sizes: Partial<KitchenSizes>) => void
  /** Puts one board colour in place of another across the whole project. */
  onSwapColor: (from: string, to: string, start: ColorStart) => void
  /** Saves how a worktop and a splashback are priced: whole or only the part, and his own prices. */
  onWorktopBilling: (patch: Partial<WorktopBilling>) => void
  /** Gives these cabinets a colour: all of the board parts, only the carcass or only the fronts; or a worktop its own. */
  onSetFinish: (cabinetIds: string[], part: 'all' | 'carcass' | 'front' | 'worktop' | 'splash', finishId: string) => void
  /** Puts a client's choice from the shared room (colours and handle) on the whole project. */
  onApplyClientChoices: (choices: ClientChoices) => void
  /** Puts a saved colour variant back on the project. */
  onShowVariant: (variant: ColorVariant) => void
  /** The whole project's price, so a colour change shows what it costs. */
  projectPriceEur: number | null
  /** Steps back one change. Missing when there is nothing to undo. */
  onUndo?: () => void
  /** Puts back a change that was undone. Missing when there is nothing to redo. */
  onRedo?: () => void
  /** How many steps can be undone, shown on the button. */
  undoCount: number
  /** The workshop's prices and times. */
  pricing: OwnerPricing
  /** Saves the days the workshop works on orders (for the offer's lead time). */
  onWorkDaysChange: (workDays: number[]) => void
}
