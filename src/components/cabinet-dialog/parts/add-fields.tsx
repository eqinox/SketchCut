import type { ComponentProps } from 'react'
import { Plus } from 'lucide-react'
import { DraftNumber } from '@/components/DraftNumber'
import { PickButton } from '@/components/ui/choice'
import { Label } from '@/components/ui/label'

/** „Размер (мм)“: how far the part is from where it is measured. */
export function OffsetField({ id, value, onChange }: { id: string; value: string; onChange: (value: string) => void }) {
  return (
    <div className="flex items-center gap-2">
      <Label htmlFor={id} className="w-28 shrink-0 text-xs">
        Размер (мм)
      </Label>
      <DraftNumber id={id} inputMode="decimal" value={value} onCommit={(n) => onChange(String(n))} />
    </div>
  )
}

/** „+ Добави …“. Dark while its question „В коя част?“ is open. */
export function AddButton({ asking = false, children, ...rest }: { asking?: boolean } & Omit<ComponentProps<typeof PickButton>, 'picked'>) {
  return (
    <PickButton picked={asking} {...rest}>
      <Plus className="h-4 w-4" />
      {children}
    </PickButton>
  )
}
