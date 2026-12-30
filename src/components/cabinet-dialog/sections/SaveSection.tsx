import { Box } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { CabinetForm } from '@/components/cabinet-dialog/logic/use-cabinet-form'

export function SaveSection({ form }: { form: CabinetForm }) {
  const { isEdit, error, threeDoorCheck, typeId, params, qty, onSave, onOpenChange } = form
  const doorsBlocked = threeDoorCheck != null && threeDoorCheck.issues.length > 0
  const save = () => {
    if (error) return
    onSave({ typeId, params: { ...params }, quantity: qty })
    onOpenChange(false)
  }
  return (
    <>
      {doorsBlocked && (
        <p className="text-xs text-red-300">
          Гардеробът не се записва, докато страните и чекмеджетата не се обслужват при отворени врати.
        </p>
      )}
      <Button className="w-full" onClick={save} disabled={!!error || doorsBlocked}>
        <Box className="h-4 w-4" />
        {isEdit ? 'Запази промените' : 'Добави в разкроя'}
      </Button>
    </>
  )
}
