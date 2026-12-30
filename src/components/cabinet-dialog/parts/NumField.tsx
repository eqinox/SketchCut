import { DraftNumber } from '@/components/DraftNumber'
import { Label } from '@/components/ui/label'

export function NumField({
  id,
  label,
  value,
  onChange,
}: {
  id: string
  label: string
  value: string
  onChange: (v: string) => void
}) {
  return (
    <div>
      <Label htmlFor={id}>{label}</Label>
      <DraftNumber id={id} inputMode="numeric" value={value} onCommit={(n) => onChange(String(n))} />
    </div>
  )
}
