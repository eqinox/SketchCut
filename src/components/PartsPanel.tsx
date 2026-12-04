import { useRef, useState } from 'react'
import { FoldTitle } from '@/components/PhoneFold'
import { usePhoneFold } from '@/lib/phone-fold'
import { GripVertical, Plus, RotateCw, Trash2 } from 'lucide-react'
import { DraftNumber } from '@/components/DraftNumber'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import type { Part, Sheet } from '@/types'
import type { BoardFinish } from '@/lib/board-finishes'
import { finishById } from '@/lib/board-finishes'
import { KronospanFinishSelect } from '@/components/KronospanColors'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { splitPartLabel } from '@/lib/part-groups'
import { partOnSmoothBoard } from '@/lib/sheet-sync'
import { generateId } from '@/lib/utils'
import { reorderItems } from '@/lib/reorder'
import { groupParts } from '@/lib/part-groups'
import { kronospanCodeFromFinish } from '@/lib/kronospan-color'

const COMBINED_KEY = 'sketchcut:parts-combined'

/** Off, by name and size ('1'), or by size alone ('size'). */
type CombineMode = 'off' | 'name' | 'size'

function readCombined(): CombineMode {
  try {
    const raw = localStorage.getItem(COMBINED_KEY)
    return raw === 'size' ? 'size' : raw === '1' ? 'name' : 'off'
  } catch {
    return 'off'
  }
}

interface PartsPanelProps {
  parts: Part[]
  onChange: (parts: Part[]) => void
  onClear?: () => void
  /** The boards. A part cut from a board without grain may always be turned. */
  sheets?: Sheet[]
  /** Saved colours. A part typed in by hand has to be given one: nothing else can tell which. */
  finishes?: BoardFinish[]
}

/** Short name of a colour: the saved name, the Kronospan code, or the plain board. */
function finishLabel(finishes: BoardFinish[], id: string | undefined): string {
  if (!id) return 'Обикновена плоча'
  return finishById(finishes, id)?.name ?? kronospanCodeFromFinish({ id }) ?? id
}

export function PartsPanel({ parts, onChange, onClear, sheets = [], finishes = [] }: PartsPanelProps) {
  const [width, setWidth] = useState('')
  const [height, setHeight] = useState('')
  const [quantity, setQuantity] = useState('')
  // null until the colour is picked on purpose. It stays for the next part, so a run of one colour is quick.
  const [finishChoice, setFinishChoice] = useState<string | null>(null)
  const [askColor, setAskColor] = useState(false)
  const chooseFinish = (id: string) => {
    setFinishChoice(id)
    setAskColor(false)
  }
  // Colours already in the project, to pick with one tap.
  const projectFinishes = [...new Set(parts.filter((p) => p.kind !== 'hardboard').map((p) => p.finishId ?? ''))]
  const [dragIndex, setDragIndex] = useState<number | null>(null)
  const [dropIndex, setDropIndex] = useState<number | null>(null)
  // Same pieces from different cabinets on one row, with the total count. Remembered on this device.
  const [combineMode, setCombineMode] = useState<CombineMode>(readCombined)
  const setCombined = (mode: CombineMode) => {
    setCombineMode(mode)
    try {
      localStorage.setItem(COMBINED_KEY, mode === 'size' ? 'size' : mode === 'name' ? '1' : '0')
    } catch {
      // Private mode: the switch still works until the page is closed.
    }
  }
  const combined = combineMode !== 'off'
  const groups = combined ? groupParts(parts, combineMode === 'size') : []
  const widthRef = useRef<HTMLInputElement>(null)
  const heightRef = useRef<HTMLInputElement>(null)
  const quantityRef = useRef<HTMLInputElement>(null)

  const allRotatable = parts.length > 0 && parts.every((p) => p.canRotate)

  const focusAndSelect = (ref: React.RefObject<HTMLInputElement | null>) => {
    const el = ref.current
    if (!el) return
    el.focus()
    el.select()
  }

  const addPart = () => {
    const w = parseInt(width, 10)
    const h = parseInt(height, 10)
    const qRaw = quantity.trim()
    const q = qRaw === '' ? 1 : parseInt(qRaw, 10)
    if (!w || !h || w <= 0 || h <= 0 || !q || q <= 0) return
    if (finishChoice === null) {
      setAskColor(true)
      return
    }

    onChange([
      ...parts,
      {
        id: generateId(),
        width: w,
        height: h,
        quantity: q,
        canRotate: false,
        label: `${w}×${h}`,
        ...(finishChoice ? { finishId: finishChoice } : {}),
      },
    ])

    setQuantity('')
    focusAndSelect(widthRef)
  }

  const handleKeyDown = (e: React.KeyboardEvent, field: 'width' | 'height' | 'quantity') => {
    if (e.key === 'Tab' && !e.shiftKey) {
      e.preventDefault()
      if (field === 'width') focusAndSelect(heightRef)
      else if (field === 'height') focusAndSelect(quantityRef)
      else focusAndSelect(widthRef)
    }
    if (e.key === 'Enter') {
      e.preventDefault()
      addPart()
    }
  }

  const toggleRotate = (id: string) => {
    onChange(parts.map((p) => (p.id === id ? { ...p, canRotate: !p.canRotate } : p)))
  }

  const toggleAllRotate = (checked: boolean) => {
    onChange(parts.map((p) => ({ ...p, canRotate: checked })))
  }

  // Deleting always asks first. A piece from a cabinet gets a stronger warning.
  const [pendingDelete, setPendingDelete] = useState<string[] | null>(null)
  const [pendingAll, setPendingAll] = useState(false)
  const askDelete = (ids: string[]) => {
    setPendingAll(false)
    setPendingDelete(ids)
  }
  const askClearAll = () => {
    setPendingAll(true)
    setPendingDelete(parts.map((p) => p.id))
  }
  const confirmDelete = () => {
    if (!pendingDelete) return
    if (pendingAll) {
      if (onClear) onClear()
      else onChange([])
    } else {
      const gone = new Set(pendingDelete)
      onChange(parts.filter((p) => !gone.has(p.id)))
    }
    setPendingDelete(null)
    setPendingAll(false)
  }
  const doomed = pendingDelete ? parts.filter((p) => pendingDelete.includes(p.id)) : []
  const doomedFromCabinets = doomed.filter((p) => p.cabinetId)
  const doomedCabinets = [...new Set(doomedFromCabinets.map((p) => splitPartLabel(p).cabinet).filter(Boolean))]
  const doomedName = (() => {
    const first = doomed[0]
    if (!first) return ''
    const name = splitPartLabel(first).name || 'Детайл'
    const count = doomed.reduce((sum, p) => sum + p.quantity, 0)
    return `${name} ${first.width}×${first.height} мм · ${count} бр.`
  })()

  const updatePart = (id: string, field: 'width' | 'height' | 'quantity', value: number) => {
    if (value <= 0) return
    onChange(
      parts.map((p) => {
        if (p.id !== id) return p
        const updated = { ...p, [field]: value }
        if (field === 'width' || field === 'height') {
          const wasDefault = p.label === `${p.width}×${p.height}`
          if (wasDefault) {
            updated.label = `${updated.width}×${updated.height}`
          }
        }
        return updated
      }),
    )
  }

  const handleDragStart = (index: number) => {
    setDragIndex(index)
  }

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault()
    setDropIndex(index)
  }

  const handleDrop = (index: number) => {
    if (dragIndex === null) return
    onChange(reorderItems(parts, dragIndex, index))
    setDragIndex(null)
    setDropIndex(null)
  }

  const handleDragEnd = () => {
    setDragIndex(null)
    setDropIndex(null)
  }

  const fold = usePhoneFold('parts')
  return (
    <div className="flex h-full flex-col gap-4 rounded-lg border border-[var(--color-border)] bg-[var(--color-card)] p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <FoldTitle fold={fold}>Детайли</FoldTitle>
          <p className="text-xs text-[var(--color-muted-foreground)]">
            Първо дължината по фладера, после широчината · Tab · Enter · влачи
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="shrink-0"
          disabled={parts.length === 0}
          onClick={askClearAll}
        >
          <Trash2 className="h-4 w-4" />
          Изчисти детайлите
        </Button>
      </div>
      <div className={fold.body}>

      <div className="grid grid-cols-3 gap-2">
        <div>
          <Label htmlFor="part-width">Дължина</Label>
          <Input
            id="part-width"
            ref={widthRef}
            type="number"
            inputMode="numeric"
            value={width}
            onChange={(e) => setWidth(e.target.value)}
            onFocus={(e) => e.currentTarget.select()}
            onKeyDown={(e) => handleKeyDown(e, 'width')}
          />
        </div>
        <div>
          <Label htmlFor="part-height">Ширина</Label>
          <Input
            id="part-height"
            ref={heightRef}
            type="number"
            inputMode="numeric"
            value={height}
            onChange={(e) => setHeight(e.target.value)}
            onFocus={(e) => e.currentTarget.select()}
            onKeyDown={(e) => handleKeyDown(e, 'height')}
          />
        </div>
        <div>
          <Label htmlFor="part-qty">Брой</Label>
          <Input
            id="part-qty"
            ref={quantityRef}
            type="number"
            inputMode="numeric"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            onFocus={(e) => e.currentTarget.select()}
            onKeyDown={(e) => handleKeyDown(e, 'quantity')}
          />
        </div>
      </div>

      <div className="flex flex-col gap-1">
        <Label>Цвят на детайла</Label>
        {projectFinishes.length > 0 && (
          <div className="flex flex-wrap gap-1" role="group" aria-label="Цветове от проекта">
            {projectFinishes.map((id) => (
              <Button
                key={id || 'plain'}
                type="button"
                size="sm"
                variant={finishChoice === id ? 'default' : 'outline'}
                aria-pressed={finishChoice === id}
                onClick={() => chooseFinish(id)}
              >
                {finishLabel(finishes, id || undefined)}
              </Button>
            ))}
          </div>
        )}
        <KronospanFinishSelect
          ariaLabel="Цвят на детайла"
          value={finishChoice}
          onChange={chooseFinish}
          finishes={finishes}
          emptyLabel="Обикновена плоча"
          placeholder="— избери цвят —"
        />
        {askColor && (
          <p role="alert" className="text-xs text-[var(--color-destructive)]">
            Избери цвят на детайла. Програмата не може да знае от каква плоча е.
          </p>
        )}
      </div>

      <Button onClick={addPart} className="w-full">
        <Plus className="h-4 w-4" />
        Добави
      </Button>

      {parts.length > 0 && (
        <div className="flex items-center gap-2 rounded-md border border-[var(--color-border)] px-3 py-2">
          <Checkbox
            id="rotate-all"
            checked={allRotatable}
            onCheckedChange={(c) => toggleAllRotate(c === true)}
          />
          <Label htmlFor="rotate-all" className="cursor-pointer text-sm">
            Въртене на всички детайли
          </Label>
        </div>
      )}

      {parts.length > 0 && (
        <div className="flex items-center gap-2 rounded-md border border-[var(--color-border)] px-3 py-2">
          <Checkbox
            id="parts-combined"
            checked={combined}
            onCheckedChange={(c) => setCombined(c === true ? 'name' : 'off')}
          />
          <Label htmlFor="parts-combined" className="cursor-pointer text-sm">
            Обедини еднаквите детайли
          </Label>
          {combined && (
            <span className="ml-auto text-xs text-[var(--color-muted-foreground)]">
              {parts.length} → {groups.length} реда
            </span>
          )}
        </div>
      )}
      {parts.length > 0 && combined && (
        <div className="-mt-2 flex flex-wrap gap-2" role="group" aria-label="Как да се обединяват">
          <Button
            type="button"
            size="sm"
            variant={combineMode === 'name' ? 'default' : 'outline'}
            aria-pressed={combineMode === 'name'}
            onClick={() => setCombined('name')}
          >
            Еднакво име и размер
          </Button>
          <Button
            type="button"
            size="sm"
            variant={combineMode === 'size' ? 'default' : 'outline'}
            aria-pressed={combineMode === 'size'}
            onClick={() => setCombined('size')}
          >
            Само еднакъв размер
          </Button>
        </div>
      )}

      <div className="flex-1 overflow-y-auto">
        {parts.length > 0 && combined ? (
          <>
            <p className="mb-2 text-xs text-[var(--color-muted-foreground)]">
              {combineMode === 'size'
                ? 'Еднакъв размер и плоча на един ред, каквото и да е името (дъно и рафт с един размер са заедно), с общата бройка от всички шкафове.'
                : 'Еднакво име, размер и плоча на един ред, с общата бройка от всички шкафове.'}{' '}
              Кошчето трие целия ред. За да смениш размер, изключи обединяването.
            </p>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[var(--color-border)] text-left text-xs text-[var(--color-muted-foreground)]">
                  <th className="pb-2 pr-1">Име</th>
                  <th className="pb-2 pr-1">Дължина</th>
                  <th className="pb-2 pr-1">Ширина</th>
                  <th className="pb-2 pr-1">Брой</th>
                  <th className="pb-2 pr-1">От</th>
                  <th className="pb-2"></th>
                </tr>
              </thead>
              <tbody>
                {groups.map((group) => {
                  const code = group.finishId ? kronospanCodeFromFinish({ id: group.finishId }) : null
                  const board = [
                    group.kind === 'hardboard' && !/фазер/i.test(group.name) ? 'фазер' : null,
                    code,
                  ]
                    .filter(Boolean)
                    .join(' · ')
                  return (
                    <tr key={group.key} className="border-b border-[var(--color-border)]/50 align-top">
                      <td className="py-2 pr-1 text-xs">
                        <span className="block">{group.name || '—'}</span>
                        {board ? <span className="block text-[var(--color-muted-foreground)]">{board}</span> : null}
                      </td>
                      <td className="py-2 pr-1 tabular-nums">{group.width}</td>
                      <td className="py-2 pr-1 tabular-nums">{group.height}</td>
                      <td className="py-2 pr-1 font-semibold tabular-nums">{group.quantity}</td>
                      <td className="py-2 text-xs text-[var(--color-muted-foreground)]">
                        {group.cabinets.length > 0 ? group.cabinets.join(', ') : 'ръчно'}
                      </td>
                      <td className="py-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          onClick={() => askDelete(group.partIds)}
                          aria-label={`Изтрий ${group.name || 'детайла'} ${group.width}×${group.height}`}
                          title="Изтрий всички от този ред"
                        >
                          <Trash2 className="h-4 w-4 text-[var(--color-destructive)]" />
                        </Button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </>
        ) : parts.length === 0 ? (
          <p className="text-sm text-[var(--color-muted-foreground)]">Няма добавени детайли</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[var(--color-border)] text-left text-xs text-[var(--color-muted-foreground)]">
                <th className="pb-2 w-6"></th>
                <th className="pb-2 pr-1">Име</th>
                <th className="pb-2 pr-1">Дължина</th>
                <th className="pb-2 pr-1">Ширина</th>
                <th className="pb-2 pr-1">Брой</th>
                <th className="pb-2 pr-1">Върти</th>
                <th className="pb-2"></th>
              </tr>
            </thead>
            <tbody>
              {parts.map((part, index) => (
                <tr
                  key={part.id}
                  draggable
                  onDragStart={() => handleDragStart(index)}
                  onDragOver={(e) => handleDragOver(e, index)}
                  onDrop={() => handleDrop(index)}
                  onDragEnd={handleDragEnd}
                  className={`border-b border-[var(--color-border)]/50 ${
                    dragIndex === index ? 'opacity-40' : ''
                  } ${dropIndex === index && dragIndex !== index ? 'border-t-2 border-t-[var(--color-primary)]' : ''}`}
                >
                  <td className="py-2 pr-1">
                    <GripVertical className="h-4 w-4 cursor-grab text-[var(--color-muted-foreground)] active:cursor-grabbing" />
                  </td>
                  <td className="max-w-[5.5rem] truncate py-2 pr-1 text-xs text-[var(--color-muted-foreground)]" title={part.label}>
                    {part.label !== `${part.width}×${part.height}` ? part.label : '—'}
                    {!part.cabinetId && part.kind !== 'hardboard' ? (
                      <span className="block truncate text-[10px]">{finishLabel(finishes, part.finishId)}</span>
                    ) : null}
                  </td>
                  <td className="py-2 pr-1">
                    <DraftNumber
                      className="h-7 w-[4.5rem]"
                      inputMode="numeric"
                      value={part.width}
                      onCommit={(n) => updatePart(part.id, 'width', Math.round(n))}
                    />
                  </td>
                  <td className="py-2 pr-1">
                    <DraftNumber
                      className="h-7 w-[4.5rem]"
                      inputMode="numeric"
                      value={part.height}
                      onCommit={(n) => updatePart(part.id, 'height', Math.round(n))}
                    />
                  </td>
                  <td className="py-2 pr-1">
                    <DraftNumber
                      className="h-7 w-14"
                      inputMode="numeric"
                      value={part.quantity}
                      onCommit={(n) => updatePart(part.id, 'quantity', Math.round(n))}
                    />
                  </td>
                  <td className="py-2 pr-1">
                    {(() => {
                      // Cut from a board without grain it looks the same either way, so it always turns.
                      const smooth = partOnSmoothBoard(part, sheets)
                      const turns = part.canRotate || smooth
                      return (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="relative h-7 w-7"
                      onClick={() => toggleRotate(part.id)}
                      disabled={smooth}
                      aria-label={turns ? 'Може да се върти' : 'Без въртене'}
                      title={smooth ? 'Плочата е без фладер, затова детайлът винаги може да се върти' : part.canRotate ? 'Може да се върти' : 'Без въртене'}
                    >
                      <RotateCw
                        className={`h-4 w-4 ${turns ? 'text-[var(--color-primary)]' : 'text-[var(--color-muted-foreground)]'}`}
                      />
                      {!turns && (
                        <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
                          <span className="h-[2px] w-5 rotate-45 bg-[var(--color-destructive)]" />
                        </span>
                      )}
                    </Button>
                      )
                    })()}
                  </td>
                  <td className="py-2">
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => askDelete([part.id])}
                      aria-label={`Изтрий ${part.label}`}
                      title="Изтрий детайла">
                      <Trash2 className="h-4 w-4 text-[var(--color-destructive)]" />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <p className="text-xs text-[var(--color-muted-foreground)]">
        Общо: {parts.reduce((s, p) => s + p.quantity, 0)} бр.
      </p>
      <Dialog open={pendingDelete !== null} onOpenChange={(open) => !open && setPendingDelete(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {pendingAll ? 'Сигурен ли си, че искаш да изтриеш всички детайли?' : 'Сигурен ли си, че искаш да изтриеш детайла?'}
            </DialogTitle>
            <DialogDescription>
              {pendingAll ? `${doomed.reduce((sum, p) => sum + p.quantity, 0)} бр. в ${doomed.length} реда.` : doomedName}
            </DialogDescription>
          </DialogHeader>
          {doomedFromCabinets.length > 0 ? (
            <div className="rounded-md border border-[var(--color-destructive)]/50 p-3 text-sm">
              <p className="font-medium">
                {pendingAll ? 'Има детайли от шкафове' : 'Детайлът е от шкаф'}
                {doomedCabinets.length > 0 ? ` (${doomedCabinets.join(', ')})` : ''}.
              </p>
              <p className="mt-1 text-[var(--color-muted-foreground)]">
                {pendingAll
                  ? 'Махат се само от разкроя. Шкафовете и цените им остават, а ако после промениш шкаф, детайлите му ще се появят пак.'
                  : 'Ще се махне само от разкроя. Шкафът и цената му остават същите, а ако после промениш шкафа, детайлът ще се появи пак.'}
              </p>
            </div>
          ) : (
            <p className="text-sm text-[var(--color-muted-foreground)]">
              {pendingAll ? 'Всички са добавени на ръка. Махаш ги от разкроя.' : 'Добавен е на ръка. Махаш го от разкроя.'}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setPendingDelete(null)}>
              Откажи
            </Button>
            <Button type="button" variant="destructive" onClick={confirmDelete} autoFocus>
              {pendingAll ? 'Изтрий всички' : 'Изтрий'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      </div>
    </div>
  )
}
