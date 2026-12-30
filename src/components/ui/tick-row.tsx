import type { ReactNode } from 'react'
import { Checkbox } from '@/components/ui/checkbox'
import { cn } from '@/lib/utils'

/** A switch with its words, and under them, smaller, what it does. `compact` is for a narrow place. */
export function TickRow({
  checked,
  disabled,
  hint,
  compact = false,
  className,
  onChange,
  children,
}: {
  checked: boolean
  disabled?: boolean
  hint?: ReactNode
  compact?: boolean
  className?: string
  onChange: (checked: boolean) => void
  children: ReactNode
}) {
  return (
    <label className={cn('flex cursor-pointer items-start gap-2', compact ? 'max-w-[16rem] text-xs leading-snug' : 'text-sm', className)}>
      <Checkbox className="mt-0.5" checked={checked} disabled={disabled} onCheckedChange={(state) => onChange(state === true)} />
      <span>
        {children}
        {hint && <span className={cn('block text-[var(--color-muted-foreground)]', compact ? 'mt-0.5' : 'mt-1 text-xs')}>{hint}</span>}
      </span>
    </label>
  )
}
