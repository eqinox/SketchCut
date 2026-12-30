import { useState } from 'react'

/** A tick that stays for next time, kept under `key` as one of these two words. */
function useKeptTick(key: string, start: boolean, [on, off]: readonly [string, string]) {
  const [ticked, setTicked] = useState(() => {
    try {
      const kept = localStorage.getItem(key)
      return kept === on ? true : kept === off ? false : start
    } catch {
      return start
    }
  })
  const tick = (next: boolean) => {
    setTicked(next)
    try {
      localStorage.setItem(key, next ? on : off)
    } catch {
      // Private mode: the choice just isn't remembered.
    }
  }
  return [ticked, tick] as const
}

/** How the picture is shown. Nothing here changes the cabinet. */
export function usePictureView() {
  const [drawStyle, setDrawStyle] = useState<'line' | 'color' | 'model'>('model')
  // The 3D picture shows the cabinet in its room or alone. The last choice is kept for next time.
  const [withRoom, changeWithRoom] = useKeptTick('sketchcut.cabinetView', true, ['room', 'cabinet'])
  // „Сглобяване“: the 3D picture plays how the cabinet is put together, step by step.
  const [assemblyFilm, setAssemblyFilm] = useState(false)
  const [doorView, setDoorView] = useState<'hidden' | 'closed' | 'open'>('hidden')
  const [showDimLines, setShowDimLines] = useState(false)
  const [showDoorNumbers, setShowDoorNumbers] = useState(false)
  const [showOpeningNames, setShowOpeningNames] = useKeptTick('sketchcut.sideNames', false, ['on', 'off'])
  const [showPageNames, setShowPageNames] = useKeptTick('sketchcut.pageNames', false, ['on', 'off'])
  const [showShelfNames, setShowShelfNames] = useKeptTick('sketchcut.shelfNames', true, ['on', 'off'])
  const [showEdgeBands, setShowEdgeBands] = useState(false)
  const [showOpeningDims, setShowOpeningDims] = useState(false)
  const [showFronts, setShowFronts] = useState(false)
  const [pickedPiece, setPickedPiece] = useState<string | null>(null)

  return {
    drawStyle,
    setDrawStyle,
    withRoom,
    changeWithRoom,
    assemblyFilm,
    setAssemblyFilm,
    doorView,
    setDoorView,
    showDimLines,
    setShowDimLines,
    showDoorNumbers,
    setShowDoorNumbers,
    showOpeningNames,
    setShowOpeningNames,
    showPageNames,
    setShowPageNames,
    showShelfNames,
    setShowShelfNames,
    showEdgeBands,
    setShowEdgeBands,
    showOpeningDims,
    setShowOpeningDims,
    showFronts,
    setShowFronts,
    pickedPiece,
    setPickedPiece,
  }
}
