import { useRef, type MouseEvent, type PointerEvent } from 'react'

const HOLD_MS = 400
/** A finger that goes further than this is scrolling the list. */
const STILL_PX = 10

/**
 * Holding a finger (or the mouse) on something, beside the usual tap: `props(onTap, onHold)` goes on
 * the button. After a hold the tap does not follow, nor the phone's own menu for a picture.
 */
export function useHold() {
  const press = useRef<{ timer: number; x: number; y: number } | null>(null)
  const held = useRef(false)
  const stop = () => {
    if (press.current) window.clearTimeout(press.current.timer)
    press.current = null
  }
  return (onTap: () => void, onHold?: () => void) => ({
    onPointerDown: (event: PointerEvent) => {
      stop()
      held.current = false
      if (!onHold || event.button !== 0 || !event.isPrimary) return
      const timer = window.setTimeout(() => {
        press.current = null
        held.current = true
        onHold()
      }, HOLD_MS)
      press.current = { timer, x: event.clientX, y: event.clientY }
    },
    onPointerMove: (event: PointerEvent) => {
      const from = press.current
      if (from && Math.hypot(event.clientX - from.x, event.clientY - from.y) > STILL_PX) stop()
    },
    onPointerUp: stop,
    onPointerCancel: stop,
    onPointerLeave: stop,
    onContextMenu: (event: MouseEvent) => {
      if (press.current || held.current) event.preventDefault()
    },
    onClick: () => {
      const wasHeld = held.current
      held.current = false
      if (!wasHeld) onTap()
    },
  })
}
