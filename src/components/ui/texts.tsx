import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

/** Small grey words that explain what is above or beside them. */
export function Hint({ className, ...rest }: ComponentProps<'p'>) {
  return <p className={cn(className, 'text-xs text-[var(--color-muted-foreground)]')} {...rest} />
}

/** Something to look out for, on yellow. */
export function Warning({ className, ...rest }: ComponentProps<'p'>) {
  return <p className={cn(className, 'rounded bg-amber-400/25 px-2 py-1 text-sm text-amber-800 dark:text-amber-200')} {...rest} />
}
