import type { ReactNode } from 'react'
import type { Edits, NumberPath } from '@/components/settings/use-edits'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Hint } from '@/components/ui/texts'
import { cn } from '@/lib/utils'

/** One group of settings, with a frame and a title. */
export function Card({ title, intro, className, children }: { title: string; intro?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <div className={cn('rounded-md border border-[var(--color-border)] p-4', className)}>
      <h3 className="mb-3 font-medium">{title}</h3>
      {intro && <Hint className="mb-3">{intro}</Hint>}
      {children}
    </div>
  )
}

/** A number of the settings: its words, its field, and a note under it. A size (`…Mm`) goes by 1 and starts at 1. */
export function NumberField<T extends object>({
  edits,
  name,
  label,
  step,
  hint,
  className,
  inputClassName,
}: {
  edits: Edits<T>
  name: NumberPath<T>
  label: string
  step: string
  hint?: ReactNode
  className?: string
  inputClassName?: string
}) {
  const isSize = name.endsWith('Mm')
  return (
    <div className={className}>
      <Label htmlFor={name}>{label}</Label>
      <Input
        id={name}
        type="number"
        step={isSize ? '1' : step}
        min={isSize ? '1' : '0'}
        className={inputClassName}
        value={edits.text(name)}
        onChange={(event) => edits.type(name, event.target.value)}
      />
      {hint && <Hint className="mt-1">{hint}</Hint>}
    </div>
  )
}

/** The two buttons under each tab. */
export function SaveBar({ label, onSave, onReset }: { label: string; onSave: () => void; onReset: () => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      <Button className="flex-1" onClick={onSave}>
        {label}
      </Button>
      <Button variant="outline" onClick={onReset}>
        Върни стандартните
      </Button>
    </div>
  )
}
