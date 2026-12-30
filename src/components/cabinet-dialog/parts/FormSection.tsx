import { type ReactNode, useState } from 'react'
import { ChevronDown, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import { PartRows } from '@/components/ui/part-rows'

export function FormSection({
  title,
  summary,
  children,
  defaultOpen = true,
  disabled = false,
}: {
  title: string
  summary?: string
  children: ReactNode
  defaultOpen?: boolean
  disabled?: boolean
}) {
  const [open, setOpen] = useState(defaultOpen)
  const shown = open && !disabled
  return (
    <div className={disabled ? 'opacity-50' : undefined}>
      <button
        type="button"
        disabled={disabled}
        className="flex w-full items-center gap-1.5 rounded-sm py-0.5 text-left text-sm font-medium leading-none hover:opacity-80 disabled:cursor-not-allowed disabled:hover:opacity-100"
        onClick={() => {
          if (!disabled) setOpen((v) => !v)
        }}
        aria-expanded={shown}
        aria-disabled={disabled}
      >
        {shown ? (
          <ChevronDown className="h-4 w-4 shrink-0 text-[var(--color-muted-foreground)]" />
        ) : (
          <ChevronRight className="h-4 w-4 shrink-0 text-[var(--color-muted-foreground)]" />
        )}
        <span>{title}</span>
        {!shown && summary ? (
          <span className="ml-auto text-xs font-normal text-[var(--color-muted-foreground)]">{summary}</span>
        ) : null}
      </button>
      {shown ? <PartRows>{children}</PartRows> : null}
    </div>
  )
}

/** Words that are read once: one line until it is pressed. */
export function Help({ title = 'Обяснение', className, children }: { title?: ReactNode; className?: string; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const Arrow = open ? ChevronDown : ChevronRight
  return (
    <div className={cn('mt-1 text-xs text-[var(--color-muted-foreground)]', className)}>
      <button type="button" className="flex min-h-7 w-full items-center gap-1 text-left hover:opacity-80" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Arrow className="h-3.5 w-3.5 shrink-0" />
        {title}
      </button>
      {open && <div className="pb-1">{children}</div>}
    </div>
  )
}

export function SlidingDetails({ title, defaultOpen = false, children }: { title: string; defaultOpen?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div className="mt-3">
      <button
        type="button"
        className="flex w-full items-center gap-1.5 rounded-sm py-0.5 text-left text-sm font-medium leading-none hover:opacity-80"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        {open ? (
          <ChevronDown className="h-4 w-4 shrink-0 text-[var(--color-muted-foreground)]" />
        ) : (
          <ChevronRight className="h-4 w-4 shrink-0 text-[var(--color-muted-foreground)]" />
        )}
        <span>{title}</span>
      </button>
      {open ? <div className="mt-2 space-y-2">{children}</div> : null}
    </div>
  )
}
