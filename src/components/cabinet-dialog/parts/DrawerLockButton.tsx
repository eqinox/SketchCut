import { Lock, LockOpen } from 'lucide-react'
import { Button } from '@/components/ui/button'

/** The lock beside a drawer front's height: a fixed front keeps its height when the rest are spread. */
export function DrawerLockButton({ locked, index, onToggle }: { locked: boolean; index: number; onToggle: () => void }) {
  return (
    <Button
      type="button"
      size="icon"
      variant={locked ? 'default' : 'ghost'}
      className="h-8 w-8 shrink-0"
      aria-pressed={locked}
      aria-label={locked ? `Отключи чело ${index + 1}` : `Застопори чело ${index + 1}`}
      title={locked ? 'Застопорено: остава така при „Разпредели поравно“' : 'Застопори височината на това чело'}
      onClick={onToggle}
    >
      {locked ? <Lock className="h-4 w-4" /> : <LockOpen className="h-4 w-4" />}
    </Button>
  )
}
