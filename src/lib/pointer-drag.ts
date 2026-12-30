type Listener = (event: globalThis.PointerEvent) => void

/**
 * Follows one finger (or the mouse) over the whole window until it is let go. `cancel` is for a
 * drag the phone took over, to scroll; without it such a drag ends as an ordinary one.
 * Gives back a function that stops following.
 */
export function followPointer(pointerId: number, on: { move: Listener; up: Listener; cancel?: Listener }): () => void {
  const only = (listener: Listener): Listener => (event) => {
    if (event.pointerId === pointerId) listener(event)
  }
  const ending = (listener: Listener) =>
    only((event) => {
      stop()
      listener(event)
    })
  const move = only(on.move)
  const up = ending(on.up)
  const cancel = ending(on.cancel ?? on.up)
  const stop = () => {
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', up)
    window.removeEventListener('pointercancel', cancel)
  }
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', up)
  window.addEventListener('pointercancel', cancel)
  return stop
}
