import { X } from 'lucide-react'
import type { ComponentProps, ReactNode } from 'react'
import { DraftNumber } from '@/components/DraftNumber'
import { RoomSwatchPicker } from '@/components/RoomSwatchPicker'
import { Button } from '@/components/ui/button'
import { LabeledChoice } from '@/components/ui/choice'
import { Label } from '@/components/ui/label'
import { SheetBar } from '@/components/ui/sheet-bar'
import { FILLER_LIMITS_MM, FILLER_WIDTHS_MM } from '@/lib/cabinets/filler'
import { cn } from '@/lib/utils'

/** A colour (or a photo) for a surface, with its name over it. */
export function ColorField({ label, onChange, ...picker }: { label: string; onChange: (color: string, image?: string) => void } & Omit<ComponentProps<typeof RoomSwatchPicker>, 'label' | 'onPick'>) {
  return (
    <div>
      <Label>{label}</Label>
      <div className="mt-1">
        <RoomSwatchPicker label={label} {...picker} onPick={(look) => onChange(look.color, look.image)} />
      </div>
    </div>
  )
}

const FILLER_CHOICES = [0, ...FILLER_WIDTHS_MM].map((mm) => [mm, mm === 0 ? 'Без' : mm] as const)

/** How far a cabinet is from the wall: the width of the board between the two. */
export function FillerWidth({ label, width, onWidth }: { label: string; width: number; onWidth: (mm: number) => void }) {
  return (
    <LabeledChoice label={label} className="items-center" value={width} options={FILLER_CHOICES} onPick={onWidth}>
      <DraftNumber
        className="h-9 w-20"
        inputMode="numeric"
        aria-label={`${label}, друга широчина в мм`}
        placeholder="друга"
        value={width || ''}
        onCommit={(mm) => mm !== width && onWidth(mm <= 0 ? 0 : Math.round(Math.min(FILLER_LIMITS_MM.max, Math.max(FILLER_LIMITS_MM.min, mm))))}
      />
    </LabeledChoice>
  )
}

/** A native list to choose from. */
export function PickList({ className, ...rest }: ComponentProps<'select'>) {
  return <select className={cn('mt-1 flex h-9 w-full rounded-md border border-[var(--color-input)] bg-[var(--color-background)] px-3 text-sm', className)} {...rest} />
}

/** The top of a window that slides over the room: its name and the X. */
export function SheetHead({ title, closeLabel, className, onClose }: { title: ReactNode; closeLabel: string; className?: string; onClose: () => void }) {
  return (
    <SheetBar className={cn('-mx-3', className, 'bg-[var(--color-card)] px-3 pt-1.5 pb-2')} lineClassName="md:hidden" onClose={onClose}>
      <div className="flex items-center justify-between gap-2">
        <h3 className="min-w-0 truncate text-base font-semibold">{title}</h3>
        <button type="button" className="rounded p-1 hover:bg-[var(--color-muted)]" aria-label={closeLabel} onClick={onClose}>
          <X className="h-5 w-5" />
        </button>
      </div>
    </SheetBar>
  )
}

/** The name of a part of the settings, and the button that takes it off. */
export function PartHead({ children, removeLabel, onRemove }: { children: ReactNode; removeLabel: string; onRemove: () => void }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <p className="text-sm font-medium">{children}</p>
      <Button type="button" size="sm" variant="ghost" aria-label={removeLabel} onClick={onRemove}>
        Махни
      </Button>
    </div>
  )
}
