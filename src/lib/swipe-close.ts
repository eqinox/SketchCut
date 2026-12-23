import { useRef, type MouseEvent, type PointerEvent } from 'react'

/** Pulled down this far (or a quick flick) and let go: the window closes. */
const CLOSE_PX = 80
const FLICK_PX_PER_MS = 0.5

/**
 * Pulling a window down by its top bar to close it. The window is the nearest `data-sheet` round
 * the bar: it follows the finger, then slides away, or goes back when it was pulled only a little.
 * `slideAway: false` is for a panel that only folds, and stays on the screen.
 */
export function useSwipeClose(onClose: () => void, { slideAway = true }: { slideAway?: boolean } = {}) {
  const drag = useRef<{ id: number; startY: number; dy: number; lastY: number; lastT: number; speed: number; sheet: HTMLElement } | null>(null)
  const pulled = useRef(false)

  const settle = (sheet: HTMLElement, to: string, then?: () => void) => {
    sheet.style.transition = 'transform 160ms ease-out'
    sheet.style.transform = to
    window.setTimeout(() => {
      then?.()
      sheet.style.transition = ''
      sheet.style.transform = ''
    }, 170)
  }

  const end = (event: PointerEvent<HTMLElement>, cancelled: boolean) => {
    const now = drag.current
    if (!now || now.id !== event.pointerId) return
    drag.current = null
    const flick = now.speed > FLICK_PX_PER_MS && now.dy > 24 && event.timeStamp - now.lastT < 80
    if (cancelled || !(now.dy > CLOSE_PX || flick)) {
      settle(now.sheet, 'translateY(0)')
    } else if (slideAway) {
      settle(now.sheet, 'translateY(100vh)', onClose)
    } else {
      now.sheet.style.transform = ''
      onClose()
    }
  }

  return {
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      pulled.current = false
      if (drag.current || (event.pointerType === 'mouse' && event.button !== 0)) return
      // The X in the bar stays a plain button.
      const button = (event.target as HTMLElement).closest('button')
      if (button && button !== event.currentTarget) return
      const sheet = event.currentTarget.closest<HTMLElement>('[data-sheet]')
      // Beside the room on a wide screen the line is hidden and there is nothing to pull.
      const line = event.currentTarget.querySelector<HTMLElement>('[data-grab-line]')
      if (!sheet || !line || line.offsetParent === null) return
      event.currentTarget.setPointerCapture(event.pointerId)
      sheet.style.transition = 'none'
      drag.current = { id: event.pointerId, startY: event.clientY, dy: 0, lastY: event.clientY, lastT: event.timeStamp, speed: 0, sheet }
    },
    onPointerMove: (event: PointerEvent<HTMLElement>) => {
      const now = drag.current
      if (!now || now.id !== event.pointerId) return
      now.speed = (event.clientY - now.lastY) / Math.max(1, event.timeStamp - now.lastT)
      now.lastY = event.clientY
      now.lastT = event.timeStamp
      now.dy = Math.max(0, event.clientY - now.startY)
      if (now.dy > 6) pulled.current = true
      now.sheet.style.transform = `translateY(${now.dy}px)`
    },
    onPointerUp: (event: PointerEvent<HTMLElement>) => end(event, false),
    onPointerCancel: (event: PointerEvent<HTMLElement>) => end(event, true),
    // A bar that is itself a button: letting go after a pull is not a press.
    onClickCapture: (event: MouseEvent<HTMLElement>) => {
      if (!pulled.current) return
      pulled.current = false
      event.preventDefault()
      event.stopPropagation()
    },
  }
}
