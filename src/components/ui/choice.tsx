import type { ComponentProps, ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'

type Value = string | number | boolean | null
type Options<T extends Value> = readonly (readonly [value: T, text: ReactNode])[]

/** A small button that is dark when it is picked. */
export function PickButton({ picked, ...rest }: { picked: boolean } & ComponentProps<typeof Button>) {
  return <Button type="button" size="sm" variant={picked ? 'default' : 'outline'} aria-pressed={picked} {...rest} />
}

/** Buttons beside each other, the picked one is dark. */
export function ButtonChoice<T extends Value>({
  label,
  value,
  options,
  onPick,
  again = false,
  disabled,
  className,
  children,
}: {
  /** What is chosen, for those who listen to the screen. */
  label: string
  value: T | undefined
  options: Options<T>
  onPick: (value: T) => void
  /** Pressing the picked one picks it again; without this it does nothing. */
  again?: boolean
  disabled?: boolean
  className?: string
  /** After the buttons: a field for something else, say. */
  children?: ReactNode
}) {
  return (
    <div className={cn('flex flex-wrap gap-1', className)} role="group" aria-label={label}>
      {options.map(([id, text]) => (
        <PickButton key={String(id)} picked={value === id} disabled={disabled} onClick={() => (again || value !== id) && onPick(id)}>
          {text}
        </PickButton>
      ))}
      {children}
    </div>
  )
}

/** The same with its name written over it. */
export function LabeledChoice<T extends Value>(props: Parameters<typeof ButtonChoice<T>>[0]) {
  return (
    <div>
      <Label>{props.label}</Label>
      <ButtonChoice {...props} className={cn('mt-1', props.className)} />
    </div>
  )
}

/** One strip cut in parts, as wide as its place: which page or which part is shown. */
export function Segmented<T extends Value>({
  label,
  value,
  options,
  onPick,
  className,
  partClassName = 'px-2 py-2 text-sm',
}: {
  label: string
  value: T
  options: Options<T>
  onPick: (value: T) => void
  className?: string
  partClassName?: string
}) {
  return (
    <div className={cn(className, 'flex overflow-hidden rounded-md border border-[var(--color-border)]')} role="group" aria-label={label}>
      {options.map(([id, text]) => (
        <button
          key={String(id)}
          type="button"
          aria-pressed={value === id}
          className={cn('flex-1', partClassName, value === id ? 'bg-[var(--color-primary)] text-[var(--color-primary-foreground)]' : 'hover:bg-[var(--color-muted)]')}
          onClick={() => onPick(id)}
        >
          {text}
        </button>
      ))}
    </div>
  )
}

/** Opens what is under it and closes it again. */
export function OpenButton({ open, label, onClick }: { open: boolean; /** What it changes. */ label: string; onClick: () => void }) {
  return (
    <Button type="button" size="sm" variant={open ? 'default' : 'outline'} aria-expanded={open} aria-label={label} onClick={onClick}>
      {open ? 'Затвори' : 'Смени'}
    </Button>
  )
}
