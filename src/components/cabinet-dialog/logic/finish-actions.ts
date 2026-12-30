import {
  type KronospanBoard, kronospanBoardByFinishId, kronospanBoardId, kronospanFinishId, type KronospanSwatch,
  resolveBoardFinish, withKronospanBoard, withKronospanFinish,
} from '@/lib/kronospan-color'
import type { FormBase } from '@/components/cabinet-dialog/logic/form-base'

/** Choosing a board for the carcass or the doors. A Kronospan board goes to the list in Настройки. */
export function finishActions(form: FormBase) {
  const { settings, onHardwareSettingsChange, setCarcassFinishId, setFrontFinishId } = form
  const rememberKronospan = (id: string) => {
    const board = kronospanBoardByFinishId(id)
    const next = board
      ? withKronospanBoard(settings.hardware.boardFinishes, board)
      : null
    if (!next || next === settings.hardware.boardFinishes) return
    onHardwareSettingsChange?.({ ...settings.hardware, boardFinishes: next })
  }
  const pickBoard = (board: KronospanBoard, target: 'carcass' | 'front') => {
    rememberKronospan(kronospanBoardId(board))
    const id = kronospanBoardId(board)
    if (target === 'carcass') setCarcassFinishId(id)
    else setFrontFinishId(id)
  }
  const pickKronospan = (swatch: KronospanSwatch, target: 'carcass' | 'front') => {
    const id = kronospanFinishId(swatch.code)
    if (kronospanBoardByFinishId(id)) rememberKronospan(id)
    else {
      const next = withKronospanFinish(settings.hardware.boardFinishes, swatch)
      if (next !== settings.hardware.boardFinishes) {
        onHardwareSettingsChange?.({ ...settings.hardware, boardFinishes: next })
      }
    }
    if (target === 'carcass') setCarcassFinishId(id)
    else setFrontFinishId(id)
  }
  const chooseFinish = (id: string, target: 'carcass' | 'front') => {
    rememberKronospan(id)
    if (target === 'carcass') setCarcassFinishId(id)
    else setFrontFinishId(id)
  }
  const finishFor = (id: string | undefined) => resolveBoardFinish(settings.hardware.boardFinishes, id)
  return { rememberKronospan, pickBoard, pickKronospan, chooseFinish, finishFor }
}
