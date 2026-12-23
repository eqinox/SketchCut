import type { ReactNode } from 'react'
import { useSwipeClose } from '@/lib/swipe-close'
import { cn } from '@/lib/utils'

/** The short line that says „дръпни ме“. Only on a phone, where windows are pulled down to close. */
export function GrabLine({ className }: { className?: string }) {
  return <span aria-hidden data-grab-line className={cn('mx-auto block h-1.5 w-12 shrink-0 rounded-full bg-current opacity-40', className)} />
}

/**
 * The top of a window that scrolls: it stays in sight while the rest scrolls under it, and pulling
 * it down closes the window, so nobody has to scroll back up to the X. The window itself needs
 * `data-sheet` and no padding at the top.
 */
export function SheetBar({ onClose, className, lineClassName, children }: {
  onClose: () => void
  className?: string
  lineClassName?: string
  children?: ReactNode
}) {
  const swipe = useSwipeClose(onClose)
  return (
    <div className={cn('sticky top-0 z-20 shrink-0 touch-none select-none', className)} {...swipe}>
      <GrabLine className={lineClassName} />
      {children}
    </div>
  )
}
