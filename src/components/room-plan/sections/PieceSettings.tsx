import type { RoomModel } from '@/components/room-plan/logic/use-room-plan'
import { canHaveFiller } from '@/components/room-plan/logic/worktop-actions'
import { FillerWidth } from '@/components/room-plan/parts/fields'
import { ApplianceEditor, DishwasherEditor, FridgeEditor } from '@/components/room-plan/sections/ApplianceEditors'
import { HoodEditor } from '@/components/room-plan/sections/HoodEditor'
import { PieceEditor } from '@/components/room-plan/sections/PieceEditor'
import { WorktopEditor } from '@/components/room-plan/sections/WorktopEditor'
import { KickEditor } from '@/components/KickPicker'
import { PickedBox } from '@/components/ui/boxes'
import { PartRow } from '@/components/ui/part-row'
import { PartRows } from '@/components/ui/part-rows'
import { Hint } from '@/components/ui/texts'
import { isDishwasherType } from '@/lib/cabinets/dishwasher'
import { fillerBoard, isFillerType, parseFillerParams } from '@/lib/cabinets/filler'
import { isFridgeType } from '@/lib/cabinets/fridge'
import { isKickType, parseKickParams } from '@/lib/cabinets/kick'
import { KITCHEN_WALL_TYPE_ID } from '@/lib/cabinets/kitchen-wall'
import { fillersOf } from '@/lib/room-filler'
import { formatMm } from '@/lib/utils'

/** The settings of what is picked in the room: a plinth, a board to the wall, a worktop, or a cabinet. */
export function PieceSettings({ plan }: { plan: RoomModel }) {
  const { selectedRow: row, selectedCabinet: cabinet, pickedTop } = plan
  if (!row || !cabinet) return null
  if (isKickType(cabinet.typeId)) {
    const { pricing, cabinets, changeCabinets, pickKick, onWorktopBilling } = plan
    return (
      <KickEditor
        params={parseKickParams(cabinet.params)}
        minutes={pricing.assemblyTime.installKickMinutes}
        hardware={pricing.hardware}
        cabinets={cabinets}
        onPatch={(patch) => changeCabinets([{ cabinetId: cabinet.id, params: { ...cabinet.params, ...patch } }])}
        onPick={pickKick}
        onWhole={(billWholeKicks) => onWorktopBilling({ billWholeKicks })}
      />
    )
  }
  if (isFillerType(cabinet.typeId)) {
    const filler = parseFillerParams(cabinet.params)
    const board = fillerBoard(filler)
    return (
      <PickedBox className="flex flex-col gap-3">
        <p className="text-sm font-medium">
          Парче до стената · {formatMm(board.width)} × {formatMm(board.height)} мм
        </p>
        <FillerWidth label="Отстояние" width={filler.width} onWidth={(mm) => plan.setFiller(filler.by, filler.side, mm)} />
        <Hint>Следва шкафа до него и е в цвета на вратите му.</Hint>
      </PickedBox>
    )
  }
  const { openPart, setOpenPart } = plan
  const pieceId = row.piece.id
  // Where it stands stays open from one piece to the next: they are moved one after another.
  const picked = {
    open: openPart && (openPart.piece === pieceId || openPart.part === 'place') ? openPart.part : null,
    setOpen: (part: string | null) => setOpenPart(part ? { piece: pieceId, part } : null),
  }
  if (pickedTop) {
    return (
      <PartRows key={cabinet.id} picked={picked}>
        <WorktopEditor plan={plan} top={pickedTop} />
      </PartRows>
    )
  }
  return (
    <PartRows key={pieceId} picked={picked}>
      {isDishwasherType(cabinet.typeId) && <DishwasherEditor plan={plan} cabinet={cabinet} />}
      {isFridgeType(cabinet.typeId) && <FridgeEditor plan={plan} cabinet={cabinet} />}
      <ApplianceEditor plan={plan} />
      {canHaveFiller(cabinet.typeId) && <WallFillers plan={plan} pieceId={pieceId} />}
      {cabinet.typeId === KITCHEN_WALL_TYPE_ID && <HoodEditor plan={plan} cabinet={cabinet} />}
      <PieceEditor plan={plan} row={row} cabinet={cabinet} />
    </PartRows>
  )
}

/** A board on each side, between the cabinet and the wall. */
function WallFillers({ plan, pieceId }: { plan: RoomModel; pieceId: string }) {
  const fillers = fillersOf(plan.standing, pieceId)
  const said = [
    ['отляво', fillers.left],
    ['отдясно', fillers.right],
  ] as const
  return (
    <PartRow
      id="wall-filler"
      name="Парче до стената"
      summary={said.flatMap(([side, filler]) => (filler ? [`${side} ${formatMm(parseFillerParams(filler.params).width)} мм`] : [])).join(' · ') || 'без'}
    >
      <div className="flex flex-col gap-3">
        {(['left', 'right'] as const).map((side) => (
          <FillerWidth
            key={side}
            label={side === 'left' ? 'Отляво' : 'Отдясно'}
            width={fillers[side] ? parseFillerParams(fillers[side].params).width : 0}
            onWidth={(mm) => plan.setFiller(pieceId, side, mm)}
          />
        ))}
        <Hint>
          Държи шкафа настрани от стената, за да не се удрят вратите в нея или в перваза. Наравно е с вратите и е в техния цвят. Шкафовете по стената се отместват сами.
        </Hint>
      </div>
    </PartRow>
  )
}
