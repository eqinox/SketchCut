import type { ComponentProps } from 'react'
import { DraftNumber } from '@/components/DraftNumber'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'

/** A number to type, with its name over it. */
export function SizeField({
  label,
  className,
  onChange,
  ...input
}: { label: string; className?: string; onChange: (value: number) => void } & Omit<ComponentProps<typeof DraftNumber>, 'className' | 'onChange' | 'onCommit'>) {
  return (
    <div className={cn('w-28', className)}>
      <Label>{label}</Label>
      <DraftNumber className="mt-1" inputMode="numeric" onCommit={onChange} {...input} />
    </div>
  )
}

const STEP_BUTTON = 'h-9 w-10 shrink-0 rounded-md border border-[var(--color-input)] text-lg leading-none hover:bg-[var(--color-muted)] disabled:opacity-40'

/** One size with − and + beside it: 10 mm at a time, or typed. */
export function StepSize({ label, value, disabled, onChange }: { label: string; value: number; disabled?: boolean; onChange: (value: number) => void }) {
  const step = (by: number, sign: string, word: string) => (
    <button type="button" className={STEP_BUTTON} disabled={disabled} aria-label={`${label}: с 10 мм ${word}`} onClick={() => onChange(value + by)}>
      {sign}
    </button>
  )
  return (
    <div>
      <Label>{label}</Label>
      <div className="mt-1 flex items-center gap-1">
        {step(-10, '−', 'по-малко')}
        <DraftNumber className="w-20 text-center" aria-label={label} inputMode="numeric" disabled={disabled} value={value} onCommit={onChange} />
        {step(10, '+', 'повече')}
      </div>
    </div>
  )
}
