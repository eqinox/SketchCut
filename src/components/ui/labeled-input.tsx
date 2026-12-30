import type { ComponentProps, ReactNode } from 'react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

/** A field with its words over it. */
export function LabeledInput({ id, label, wrapClassName, ...input }: ComponentProps<'input'> & { id: string; label: ReactNode; wrapClassName?: string }) {
  return (
    <div className={wrapClassName}>
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} {...input} />
    </div>
  )
}
