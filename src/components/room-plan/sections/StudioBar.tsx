import { Check, ClipboardCopy, Eye, House, Move, Plus, RotateCw, Ruler, Trash2, X } from 'lucide-react'
import { isLaid, turnedPlacement } from '@/components/room-plan/logic/pieces'
import type { RoomModel } from '@/components/room-plan/logic/use-room-plan'
import { BarButton } from '@/components/room-plan/parts/buttons'
import { Button } from '@/components/ui/button'
import { UndoButtons } from '@/components/ui/undo-buttons'

/** The only bar: three groups, or what can be done with the thing that is selected. */
export function StudioBar({ plan }: { plan: RoomModel }) {
  const { walk, setWalk, selectedRow, selected, selectedOpening, toolHint, dropTools } = plan
  const isIdle = !selected && !selectedOpening && !walk && !toolHint
  return (
    <nav
      aria-label="Инструменти"
      className="flex h-14 shrink-0 items-center gap-0.5 border-t border-[var(--color-border)] bg-[var(--color-card)] px-1 md:gap-1 md:px-2"
    >
      {walk ? (
        <ToolHint text="Разходка из стаята" stopLabel="Спри" onStop={() => setWalk(false)} />
      ) : selectedRow || selectedOpening ? (
        <PickedTools plan={plan} />
      ) : toolHint ? (
        <ToolHint text={toolHint} stopLabel="Откажи" onStop={dropTools} />
      ) : (
        <Groups plan={plan} />
      )}
      <UndoButtons className="ml-auto" onUndo={plan.onUndo} onRedo={plan.onRedo} count={plan.undoCount} />
      {isIdle && <CloseStudio plan={plan} />}
    </nav>
  )
}

function ToolHint({ text, stopLabel, onStop }: { text: string; stopLabel: string; onStop: () => void }) {
  return (
    <>
      <p className="min-w-0 flex-1 px-2 text-sm">{text}</p>
      <Button type="button" size="sm" onClick={onStop}>
        {stopLabel}
      </Button>
    </>
  )
}

/** For a cabinet: move, sizes, turn, delete. A window or a door has no turning, and is moved without a button. */
function PickedTools({ plan }: { plan: RoomModel }) {
  const { selectedRow: row, selectedCabinet, selectedOpening, shown, panel, moveOn, setMoveOn, setPanel, setPen, makeWay, dropPick, patchPiece, removeSelected, removeOpening } = plan
  const canMove = row && !isLaid(selectedCabinet?.typeId ?? '')
  return (
    <>
      <BarButton
        icon={Check}
        label="Готово"
        onClick={() => {
          dropPick()
          setPen(null)
          setPanel(null)
        }}
      />
      {canMove && (
        <BarButton
          icon={Move}
          label="Мести"
          on={moveOn}
          title="Докато е пуснато, избраният шкаф се мести с дърпане. Иначе дърпането върти изгледа. Shift + дърпане мести винаги."
          onClick={() => setMoveOn((on) => !on)}
        />
      )}
      <BarButton
        icon={Ruler}
        label="Размери"
        on={shown === (row ? 'piece' : 'opening')}
        onClick={() => {
          makeWay()
          setPanel(panel ? null : 'pick')
        }}
      />
      {canMove && <BarButton icon={RotateCw} label="Завърти" onClick={() => patchPiece(row.piece.id, turnedPlacement(row))} />}
      <BarButton icon={Trash2} label="Изтрий" onClick={() => (row ? removeSelected() : selectedOpening && removeOpening(selectedOpening))} />
    </>
  )
}

function Groups({ plan }: { plan: RoomModel }) {
  const { menu, setMenu, setPanel, setStripOpen, roomTab, copiedRoom, copyRoomForClaude } = plan
  const toggle = (which: 'add' | 'view') => setMenu(menu === which ? null : which)
  return (
    <>
      <BarButton icon={Plus} label="Добави" on={menu === 'add'} onClick={() => toggle('add')} />
      <BarButton icon={Eye} label="Изглед" on={menu === 'view'} onClick={() => toggle('view')} />
      <BarButton
        icon={House}
        label="Стая"
        on={roomTab}
        onClick={() => {
          setMenu(null)
          setStripOpen(false)
          setPanel(roomTab ? null : 'room')
        }}
      />
      <BarButton
        icon={copiedRoom ? Check : ClipboardCopy}
        label={copiedRoom ? 'Копирано' : 'За Claude'}
        title="Копирай за Claude: стаята, шкафовете и откъде гледаш. После го постави в чата и напиши какво искаш."
        onClick={() => void copyRoomForClaude()}
      />
    </>
  )
}

function CloseStudio({ plan: { setStudio, setMoveOn, setMenu, setPanel } }: { plan: RoomModel }) {
  return (
    <button
      type="button"
      className="flex h-11 w-10 shrink-0 items-center justify-center rounded-md border-l border-[var(--color-border)] hover:bg-[var(--color-muted)]"
      aria-label="Затвори проектирането"
      title="Затвори проектирането"
      onClick={() => {
        setStudio(false)
        setMoveOn(false)
        setMenu(null)
        setPanel(null)
      }}
    >
      <X className="h-6 w-6" />
    </button>
  )
}
