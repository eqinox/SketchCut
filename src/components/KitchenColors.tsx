import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { KronospanColorGrid, KronospanFinishSelect } from '@/components/KronospanColors'
import type { BoardFinish } from '@/lib/board-finishes'
import { kronospanBoardId, kronospanCodeFromFinish, resolveBoardFinish } from '@/lib/kronospan-color'

/** One colour with its name; „Смени“ opens the list of colours. It stays open, to try one after another. */
export function ColorRow({
  label,
  value,
  mixed = false,
  finishes,
  plain,
  plainColor,
  scope = '',
  plainNote,
  onPick,
}: {
  label: string
  /** The colour's id; '' is the plain one. */
  value: string
  /** The cabinets do not all have the same one. */
  mixed?: boolean
  finishes: BoardFinish[]
  /** What '' is called and how it looks. */
  plain: string
  plainColor: string
  /** Which cabinets the row is about. Another choice of them leaves the list open. */
  scope?: string
  /** Said in the open list when it was opened on the plain colour. */
  plainNote?: string
  /** `was`: the colour when the list was opened. */
  onPick: (finishId: string, was: string) => void
}) {
  const [was, setWas] = useState<string | null>(null)
  const [ofScope, setOfScope] = useState(scope)
  if (ofScope !== scope) {
    setOfScope(scope)
    if (was !== null) setWas(value)
  }
  const open = was !== null
  const finish = value ? resolveBoardFinish(finishes, value) : undefined
  const pick = (id: string) => onPick(id, was ?? value)
  return (
    <div className="w-full rounded-md border border-[var(--color-border)] p-2 text-sm">
      <div className="flex items-center gap-2">
        <span
          aria-hidden
          className="h-8 w-8 shrink-0 overflow-hidden rounded border border-[var(--color-border)]"
          style={{ background: mixed ? 'repeating-linear-gradient(45deg,#c4a574 0 6px,#f1efea 6px 12px)' : (finish?.color ?? plainColor) }}
        >
          {!mixed && finish?.image ? <img src={finish.image} alt="" className="h-full w-full object-cover" /> : null}
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-medium">{label}</p>
          <p className="text-xs text-[var(--color-muted-foreground)]">{mixed ? 'Различни цветове' : value ? (finish?.name ?? value) : plain}</p>
        </div>
        <Button type="button" size="sm" variant={open ? 'default' : 'outline'} aria-expanded={open} aria-label={`Смени: ${label}`} onClick={() => setWas(open ? null : value)}>
          {open ? 'Затвори' : 'Смени'}
        </Button>
      </div>
      {open && (
        <div className="mt-2 flex flex-col gap-2">
          {plainNote && was === '' && <p className="text-xs text-[var(--color-muted-foreground)]">{plainNote}</p>}
          <KronospanFinishSelect ariaLabel={`Нов цвят: ${label}`} value={mixed ? null : value} placeholder="Избери цвят" onChange={pick} finishes={finishes} emptyLabel={plain} />
          <div className="max-h-72 overflow-y-auto rounded border border-[var(--color-border)] p-1.5">
            <KronospanColorGrid
              finishes={finishes}
              selectedCode={value ? kronospanCodeFromFinish({ id: value }) : null}
              selectedId={value}
              onPick={(board) => pick(kronospanBoardId(board))}
            />
          </div>
        </div>
      )}
    </div>
  )
}
