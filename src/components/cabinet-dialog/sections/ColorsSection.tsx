import { useState } from 'react'
import { KronospanColorGrid, KronospanCombinationRow, KronospanFinishSelect } from '@/components/KronospanColors'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Hint } from '@/components/ui/texts'
import { DEFAULT_PART_COLORS, PART_COLOR_FIELDS } from '@/lib/cabinets'
import { isPlinthBoxType } from '@/lib/cabinets/interior'
import {
  boardFinishFromBoard, finishLabel, kronospanBoardByFinishId, kronospanCodeFromFinish, resolveBoardFinish,
} from '@/lib/kronospan-color'
import { cn } from '@/lib/utils'
import { pieceColorLabel } from '@/components/cabinet-dialog/logic/piece-names'
import type { CabinetForm } from '@/components/cabinet-dialog/logic/use-cabinet-form'
import { FormSection, Help } from '@/components/cabinet-dialog/parts/FormSection'

const COLORED = [
  { part: 'carcass', name: 'Корпус', empty: 'Обикновена плоча' },
  { part: 'front', name: 'Врати и чела', empty: 'Като корпуса' },
] as const

/** The boards of the carcass and the doors, and the colours of the drawing. */
export function ColorsSection({ form }: { form: CabinetForm }) {
  const {
    carcassFinishId, frontFinishId, settings, chooseFinish, onHardwareSettingsChange, pickBoard, pickKronospan,
    pieceFinishes, finishFor, setPieceFinishes, typeId, counts, knee, useLegs, noBase, colors, setColors,
    setPickedPiece,
  } = form
  // What the colour squares below the lists paint: the carcass or the doors.
  const [swatchTarget, setSwatchTarget] = useState<'carcass' | 'front'>('carcass')
  return (
    <FormSection
      defaultOpen={false}
      title="Цветове"
      summary={
        [carcassFinishId, frontFinishId].some((id) => {
          const finish = id ? resolveBoardFinish(settings.hardware.boardFinishes, id) : undefined
          return Boolean(finish && !(finish.sheetPriceEur > 0))
        })
          ? 'Плоча без цена!'
          : undefined
      }
    >
      <Help>
        Корпусът и вратите могат да са от различни плочи. Всеки цвят се реже отделно и има своята цена.
        Кантът на корпуса е цветът на корпуса, кантът на вратите е цветът на вратите.
        Гърбът е бял фазер: бял отвътре, а отзад е с цвета на самия фазер.
      </Help>
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        {COLORED.map(({ part, name, empty }) => (
          <div key={part} className="flex min-w-0 flex-col gap-1 text-xs">
            {name}
            <KronospanFinishSelect
              ariaLabel={name}
              value={part === 'carcass' ? carcassFinishId : frontFinishId}
              onChange={(id) => chooseFinish(id, part)}
              finishes={settings.hardware.boardFinishes}
              emptyLabel={empty}
            />
          </div>
        ))}
        <div className="flex flex-col gap-1 text-xs">
          Гръб
          <span className="flex h-9 items-center rounded-md border border-[var(--color-border)] px-2 text-sm">
            Бял фазер
          </span>
        </div>
      </div>
      {[...new Set([carcassFinishId, frontFinishId].filter(Boolean))].map((id) => {
        // A shop board with no price counts as free until the workshop types the price in.
        const finish = resolveBoardFinish(settings.hardware.boardFinishes, id)
        if (!finish || finish.sheetPriceEur > 0) return null
        return (
          <div key={id} className="mt-2 rounded-md border border-amber-500 bg-amber-500/10 p-2 text-sm">
            <p>
              <span className="font-medium">{finishLabel(finish)}</span> няма цена в магазина. Докато не въведеш цената,
              плочата не влиза в сметката.
            </p>
            <label className="mt-1 flex items-center gap-2 text-xs">
              Цена на плочата
              <Input
                type="number"
                step="0.01"
                min="0"
                inputMode="decimal"
                aria-label={`Цена на плочата ${finishLabel(finish)}`}
                className="h-8 w-28"
                placeholder="€"
                onBlur={(event) => {
                  const price = parseFloat(event.target.value.replace(',', '.'))
                  if (!(price > 0)) return
                  const rows = settings.hardware.boardFinishes
                  const board = kronospanBoardByFinishId(id)
                  const base = rows.some((row) => row.id === id)
                    ? rows
                    : [...rows, board ? boardFinishFromBoard(board) : finish]
                  onHardwareSettingsChange?.({
                    ...settings.hardware,
                    boardFinishes: base.map((row) => (row.id === id ? { ...row, sheetPriceEur: price } : row)),
                  })
                }}
              />
              € · записва се, като излезеш от полето
            </label>
          </div>
        )
      })}
      <div className="mt-3 rounded-md border border-[var(--color-border)] p-2">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="font-medium">Цветът, който избереш отдолу, е за:</span>
          <div role="radiogroup" aria-label="Цветът отдолу е за" className="inline-flex overflow-hidden rounded-md border border-[var(--color-border)]">
            {(
              [
                ['carcass', 'Корпуса'],
                ['front', 'Вратите и челата'],
              ] as const
            ).map(([key, name]) => (
              <button
                key={key}
                type="button"
                role="radio"
                aria-checked={swatchTarget === key}
                onClick={() => setSwatchTarget(key)}
                className={cn(
                  'px-3 py-1 text-sm',
                  swatchTarget === key
                    ? 'bg-[var(--color-foreground)] text-[var(--color-background)]'
                    : 'hover:bg-[var(--color-muted)]',
                )}
              >
                {name}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-2">
          <KronospanColorGrid
            finishes={settings.hardware.boardFinishes}
            selectedCode={kronospanCodeFromFinish({
              id: swatchTarget === 'carcass' ? carcassFinishId : frontFinishId,
            })}
            selectedId={swatchTarget === 'carcass' ? carcassFinishId : frontFinishId}
            onPick={(board) => pickBoard(board, swatchTarget)}
          />
        </div>
        {swatchTarget === 'carcass' && (
          <div className="mt-2">
            <KronospanCombinationRow
              code={kronospanCodeFromFinish({ id: carcassFinishId })}
              hint="Подходящи за вратите. Натисни, за да стане цвят на вратите"
              onPick={(swatch) => pickKronospan(swatch, 'front')}
            />
          </div>
        )}
      </div>
      <div className="mt-3 rounded-md border border-[var(--color-border)] p-2 text-sm">
        <p className="font-medium">Детайли със свой цвят</p>
        <Hint className="mt-0.5">
          В „3D само шкафа“ натисни с десния бутон на страница, врата, дъно или друг детайл и му избери цвят.
          Той остава такъв, дори да смениш цвета на корпуса или вратите.
        </Hint>
        {Object.keys(pieceFinishes).length > 0 && (
          <ul className="mt-2 flex flex-col gap-1">
            {Object.entries(pieceFinishes).map(([piece, id]) => {
              const finish = finishFor(id)
              return (
                <li key={piece} className="flex items-center gap-2">
                  <span aria-hidden className="h-4 w-4 shrink-0 rounded border border-[var(--color-border)]" style={{ background: finish?.color }} />
                  <span className="min-w-0 flex-1 truncate">
                    🔒 {pieceColorLabel(piece)} · {finish?.name ?? id}
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      setPieceFinishes((now) => {
                        const next = { ...now }
                        delete next[piece]
                        return next
                      })
                    }
                  >
                    Като останалите
                  </Button>
                </li>
              )
            })}
          </ul>
        )}
      </div>
      <Hint className="mt-2">
        По подразбиране плоскостите на чертежа са еднакви. Смени само ако трябва да се отличават в сегашния изглед.
      </Hint>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        {PART_COLOR_FIELDS.filter(({ key }) => {
          if (typeId === 'kitchen-wall') {
            if (key === 'leg') return false
            if (key === 'shelf' && counts.shelfCount === 0 && counts.fixedShelves === 0) return false
          }
          if (isPlinthBoxType(typeId)) {
            if (key === 'shelf' && counts.shelfCount === 0 && counts.fixedShelves === 0) return false
            if (key === 'leg' && (typeId === 'section' || typeId === 'wardrobe' || (typeId === 'vanity' && knee !== 'none') || !useLegs || (typeId === 'box' && noBase))) return false
          }
          return true
        }).map(({ key, label }) => (
          <label key={key} className="flex items-center gap-1.5 text-xs">
            <input
              type="color"
              value={colors[key]}
              onChange={(e) => setColors((c) => ({ ...c, [key]: e.target.value }))}
              className="h-7 w-8 cursor-pointer rounded border border-[var(--color-border)] bg-transparent"
              title={label}
            />
            {key === 'rail' && (typeId === 'nightstand' || typeId === 'section' || typeId === 'box' || typeId === 'wardrobe' || typeId === 'kitchen-wall')
              ? 'Плот'
              : label}
          </label>
        ))}
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => {
            setColors({ ...DEFAULT_PART_COLORS })
            setPieceFinishes({})
            setPickedPiece(null)
          }}
        >
          Еднакви
        </Button>
      </div>
    </FormSection>
  )
}
