import { useEffect } from 'react'
import type { moveActions } from '@/components/room-plan/logic/move-actions'
import type { OpeningActions } from '@/components/room-plan/logic/opening-actions'
import type { Removal } from '@/components/room-plan/logic/removal'
import type { RoomBase } from '@/components/room-plan/logic/room-base'
import { followsCabinets } from '@/lib/cabinets/kick'
import type { RoomPiece } from '@/lib/room'
import { slideSpot } from '@/lib/room-place'
import { useLatest } from '@/lib/use-latest'
import { walkJustUnlocked } from '@/lib/view3d/walk'

const isDelete = (event: KeyboardEvent) => event.key === 'Delete' || event.key === 'Backspace'

/** The keys of the design view: Esc, Ctrl+Z and Ctrl+Y, the arrows, Page Up/Down and Delete. */
export function useStudioKeys(
  {
    studio, walk, menu, pen, selected, selectedOpening, selectedRow, standing, solidOthers, onUndo, onRedo,
    setMenu, setPen, setWalk, dropPick, setStudio, setMoveOn,
  }: RoomBase,
  { removeOpening }: OpeningActions,
  { patchPiece }: ReturnType<typeof moveActions>,
  { removeSelected }: Removal,
) {
  /** Escape stops one thing at a time; with nothing left it closes the design view. */
  const stepOut = () => {
    if (menu) setMenu(null)
    // A tool for windows, doors, sockets… stops first.
    else if (pen) setPen(null)
    else if (walk) setWalk(false)
    else if (selected || selectedOpening) dropPick()
    else {
      setStudio(false)
      setMoveOn(false)
      setWalk(false)
    }
  }

  const act = (event: KeyboardEvent) => {
    const target = event.target as HTMLElement | null
    if (target && (target.isContentEditable || ['INPUT', 'SELECT', 'TEXTAREA'].includes(target.tagName))) return
    // Ctrl+Z steps back, Ctrl+Y or Ctrl+Shift+Z steps forward again.
    // By the key's place, not its letter, so it also works with the Bulgarian keyboard on.
    const isY = event.code === 'KeyY'
    if ((event.ctrlKey || event.metaKey) && (isY || event.code === 'KeyZ')) {
      event.preventDefault()
      if (isY || event.shiftKey) onRedo?.()
      else onUndo?.()
      return
    }
    if (!selectedRow) {
      // Delete takes away the picked window, door, socket or switch.
      if (selectedOpening && isDelete(event)) {
        event.preventDefault()
        removeOpening(selectedOpening)
      }
      return
    }
    const step = event.shiftKey ? 100 : 10
    const { id, x, y, lift } = selectedRow.piece
    const moves: Record<string, Partial<RoomPiece>> = {
      ArrowLeft: { x: x - step },
      ArrowRight: { x: x + step },
      ArrowUp: { y: y + step },
      ArrowDown: { y: y - step },
      PageUp: { lift: lift + step },
      PageDown: { lift: Math.max(0, lift - step) },
    }
    const move = moves[event.key]
    if (move) {
      event.preventDefault()
      const row = standing.find((item) => item.id === id)
      // Against another cabinet the arrow stops it right beside it.
      const beside = row && !followsCabinets(row.typeId) && move.lift == null
      patchPiece(id, beside ? slideSpot(row, { x: move.x ?? x, y: move.y ?? y }, row, solidOthers(row.id)) : move)
    } else if (isDelete(event)) {
      event.preventDefault()
      removeSelected()
    }
  }

  const onKey = useLatest((event: KeyboardEvent) => {
    // A cabinet form opened from here closes itself first.
    if (document.querySelector('[role="dialog"]')) return
    if (event.key === 'Escape') {
      // Esc that only let the mouse go from walking does not also close the view.
      if (!document.pointerLockElement && !walkJustUnlocked()) stepOut()
      return
    }
    // While walking, the arrows walk; they do not move the selected cabinet.
    if (walk && !event.ctrlKey && !event.metaKey) return
    act(event)
  })
  useEffect(() => {
    if (!studio) return
    const before = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const listen = (event: KeyboardEvent) => onKey.current(event)
    // Capture phase: this runs before the form's own Escape handler removes the form.
    window.addEventListener('keydown', listen, true)
    return () => {
      document.body.style.overflow = before
      window.removeEventListener('keydown', listen, true)
    }
  }, [studio, onKey])
}
