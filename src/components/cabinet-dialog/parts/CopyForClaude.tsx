import { Check, ClipboardCopy } from 'lucide-react'
import { useCopy } from '@/lib/clipboard'
import type { CabinetForm } from '@/components/cabinet-dialog/logic/use-cabinet-form'

/** Copies the cabinet as text for a chat with Claude. */
export function CopyForClaude({ form }: { form: CabinetForm }) {
  const { copied, copy } = useCopy()
  const copyCabinet = async () => {
    if (!(await copy(cabinetText(form)))) window.alert('Не успях да копирам. Опитай пак или от друг браузър.')
  }
  return (
    <button
      type="button"
      className="flex h-8 items-center gap-1.5 rounded-md border border-[var(--color-border)] px-2.5 text-sm"
      onClick={() => void copyCabinet()}
      title="Копира шкафа като текст, който да поставиш в чата с Claude"
    >
      {copied ? <Check className="h-4 w-4" /> : <ClipboardCopy className="h-4 w-4" />}
      {copied ? 'Копирано' : 'Копирай за Claude'}
    </button>
  )
}

/**
 * The cabinet's type and settings (enough to build it again exactly), plus the parts, hardware and
 * assembly steps as they come out now.
 */
function cabinetText({ editing, typeId, qty, params, result }: CabinetForm): string {
  const data = {
    sketchcut: 1,
    name: editing?.name ?? null,
    typeId,
    quantity: qty,
    params,
    panels: (result?.panels ?? []).map((panel) => ({
      name: panel.name,
      role: panel.role,
      w: panel.width,
      h: panel.height,
      qty: panel.quantity,
      edges: panel.edges,
      ...(panel.note ? { note: panel.note } : {}),
      ...(panel.excludeFromCutting ? { excludeFromCutting: true } : {}),
    })),
    hardware: (result?.hardware ?? []).map((item) => ({ name: item.name, qty: item.quantity, ...(item.note ? { note: item.note } : {}) })),
    assemblySteps: (result?.labor.assemblySteps ?? []).map((step) => ({ id: step.id, label: step.label, minutes: step.minutes })),
    notes: result?.notes ?? [],
  }
  return `Шкаф от SketchCut:\n\`\`\`json\n${JSON.stringify(data)}\n\`\`\``
}
