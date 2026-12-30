import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

/** The orange box with the settings of what is picked in the room. */
export function PickedBox({ className = 'flex flex-wrap items-end gap-3', ...rest }: ComponentProps<'div'>) {
  return <div className={cn('mt-3', className, 'rounded-md border border-orange-500/60 bg-orange-500/5 p-3')} {...rest} />
}

/** A part of the settings with a line round it. */
export function PartBox({ className, ...rest }: ComponentProps<'div'>) {
  return <div className={cn('w-full space-y-2 rounded-md border border-[var(--color-border)] p-2', className)} {...rest} />
}
