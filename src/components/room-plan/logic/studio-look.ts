import type { OpeningActions } from '@/components/room-plan/logic/opening-actions'
import type { RoomBase } from '@/components/room-plan/logic/room-base'
import { OPENING_NAME, placedByClick, type RoomOpeningKind } from '@/lib/room-openings'

function openingHint(kind: RoomOpeningKind) {
  if (placedByClick(kind)) return `${OPENING_NAME[kind]}: натисни стената. Задръж и дърпай, за да го нагласиш.`
  if (kind === 'bump') return 'Издатина: дръпни по стената от къде до къде да е.'
  return `${OPENING_NAME[kind]}: дръпни по стената от единия до другия ъгъл.`
}

/** What the side panel is about. Null: the room has the whole screen. */
function shownPanel({ sketch, panel, selectedRow }: RoomBase, { pickedOpening }: OpeningActions) {
  if (sketch && !sketch.live) return 'new'
  if (!panel || panel === 'colors' || panel === 'sizes') return panel
  if (selectedRow) return 'piece'
  if (pickedOpening) return 'opening'
  return panel === 'pick' ? null : panel
}

/** What the design view shows right now: which panel is open and what the tool in hand waits for. */
export function studioLook(base: RoomBase, openings: OpeningActions) {
  const { view, sketch, drawCabinet, pen } = base
  const shown = shownPanel(base, openings)
  return {
    showPlan: view !== '3d',
    show3d: view !== '2d',
    /** The drawn rectangle, waiting to be told what cabinet it is. */
    newCabinet: shown === 'new' ? sketch : null,
    shown,
    /** One of the three parts of „Стая“. */
    roomTab: shown === 'room' || shown === 'colors' || shown === 'sizes',
    toolHint: shown === 'new' ? 'Избери какъв да е шкафът.' : drawCabinet ? 'Дръпни правоъгълник по пода: там ще е шкафът.' : pen ? openingHint(pen) : '',
  }
}
