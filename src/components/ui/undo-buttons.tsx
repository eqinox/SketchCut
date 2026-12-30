import type { ReactNode } from 'react'
import { Redo2, Undo2 } from 'lucide-react'
import { cn } from '@/lib/utils'

/** One change back, and forward again. Without `onUndo` or `onRedo` there is nothing to go to. */
export function UndoButtons({ onUndo, onRedo, count, word, className }: {
  onUndo?: () => void
  onRedo?: () => void
  /** How many changes can be taken back. */
  count: number
  /** Written beside the arrow where there is room. */
  word?: string
  className?: string
}) {
  return (
    <div className={cn('flex shrink-0 items-center', className)} role="group" aria-label="История">
      <StepButton act={onUndo} title="Върни последната промяна (Ctrl+Z)" label={`Отмени${count > 0 ? `, ${count} ${count === 1 ? 'стъпка' : 'стъпки'}` : ''}`}>
        <Undo2 className="h-5 w-5" />
        {word && <span className="text-sm">{word}{count > 0 ? ` (${count})` : ''}</span>}
      </StepButton>
      <StepButton act={onRedo} title="Пусни пак върнатата промяна (Ctrl+Y)" label="Повтори">
        <Redo2 className="h-5 w-5" />
      </StepButton>
    </div>
  )
}

function StepButton({ act, title, label, children }: { act?: () => void; title: string; label: string; children: ReactNode }) {
  return (
    <button
      type="button"
      className="flex h-10 min-w-9 items-center justify-center gap-1 rounded-md px-1.5 hover:bg-[var(--color-muted)] disabled:opacity-30 disabled:hover:bg-transparent"
      disabled={!act}
      onClick={() => act?.()}
      title={title}
      aria-label={label}
    >
      {children}
    </button>
  )
}
