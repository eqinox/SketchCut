import { type ComponentProps, type ReactNode, useId, useLayoutEffect, useState } from 'react'
import { ChevronDown, ChevronRight, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useRows } from '@/components/ui/part-rows'
import { cn } from '@/lib/utils'

/** The bin beside a row. */
export function BinButton({ className, ...rest }: ComponentProps<typeof Button> & { 'aria-label': string }) {
  return (
    <Button type="button" size="icon" variant="ghost" className={cn('h-8 w-8 shrink-0', className)} {...rest}>
      <Trash2 className="h-4 w-4" />
    </Button>
  )
}

/** One thing of many on one line: its name, how it is, a bin. Pressed, it opens its settings. */
export function PartRow({
  id: named,
  className,
  name,
  summary,
  alert,
  removeLabel,
  onRemove,
  children,
}: {
  /** For a row that is opened from elsewhere too. */
  id?: string
  className?: string
  name: ReactNode
  /** In a few words, beside the name. */
  summary?: string
  /** What must be seen while the row is closed. */
  alert?: ReactNode
  removeLabel?: string
  /** Without it the row has no bin. */
  onRemove?: () => void
  children: ReactNode
}) {
  const made = useId()
  const id = named ?? made
  const rows = useRows()
  const [alone, setAlone] = useState(false)
  const open = rows ? rows.open === id : alone
  const setOpen = rows ? (on: boolean) => rows.setOpen(on ? id : null) : setAlone
  const join = rows?.join
  useLayoutEffect(() => join?.(id), [join, id])
  const Arrow = open ? ChevronDown : ChevronRight
  return (
    <div id={named} className={cn('mt-1.5 w-full rounded-md border border-[var(--color-border)] pl-1.5', className)}>
      <div className="flex items-center gap-1">
        <button
          type="button"
          className="flex min-h-9 min-w-0 flex-1 items-center gap-1.5 text-left text-xs hover:opacity-80"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          <Arrow className="h-4 w-4 shrink-0 text-[var(--color-muted-foreground)]" />
          <span className="max-w-[65%] shrink-0 truncate font-medium">{name}</span>
          <span className="min-w-0 truncate text-[var(--color-muted-foreground)]">{summary}</span>
        </button>
        {onRemove && (
          <BinButton
            aria-label={removeLabel ?? 'Махни'}
            onClick={() => {
              setOpen(false)
              onRemove()
            }}
          />
        )}
      </div>
      {alert && <div className="space-y-1 pr-2 pb-2">{alert}</div>}
      {open && <div className="space-y-2 pr-2 pb-2">{children}</div>}
    </div>
  )
}
