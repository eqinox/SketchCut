import { type NewColor, NO_COLOR, type SetNewColor } from '@/components/settings/new-color'
import { Card, NumberField } from '@/components/settings/parts'
import type { Prices } from '@/components/settings/use-prices'
import { KronospanColorGrid, KronospanCombinationRow } from '@/components/KronospanColors'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { LabeledInput } from '@/components/ui/labeled-input'
import { Hint } from '@/components/ui/texts'
import { TickRow } from '@/components/ui/tick-row'
import { type BoardFinish, newBoardFinish } from '@/lib/board-finishes'
import { prepareDecorPhoto } from '@/lib/finish-photo'
import { kronospanCodeFromFinish, withKronospanBoard, withKronospanFinish } from '@/lib/kronospan-color'

const priceOf = (text: string) => {
  const eur = parseFloat(text.replace(',', '.'))
  return Number.isFinite(eur) && eur >= 0 ? eur : 0
}

/** The boards: their prices and colours, and how they are billed. */
export function BoardPrices({ prices, newColor, onNewColor }: { prices: Prices; newColor: NewColor; onNewColor: SetNewColor }) {
  const { now, set } = prices
  const change = (next: (rows: BoardFinish[]) => BoardFinish[]) => set((all) => ({ boardFinishes: next(all.boardFinishes) }))
  const wholeSheets = 'Ако отидат 3,5 плочи, сметката е за 4 — толкова трябва да се купят. Без отметка се брои само изразходваната част.'
  return (
    <Card title="Плочи" className="sm:col-span-2">
      <div className="space-y-4">
        <NumberField
          edits={prices}
          name="chipboardPriceEur"
          label="Цена на ПДЧ (€/плоча)"
          step="0.01"
          hint="Стандартен размер ПДЧ: 2780 × 2040 мм. Това е цената, когато шкафът няма избран цвят."
        />
        <div className="space-y-3 rounded-md border border-[var(--color-border)] p-3">
          <div>
            <h4 className="font-medium">Цветове на плочите</h4>
            <Hint className="mt-1">
              Всеки цвят е отделна плоча със своя цена. Качи снимка на декора — бялото отгоре и отдолу се изрязва само. На цветния чертеж фладерът ляга по дължината на плоскостта, като от една цяла плоча. Без снимка се ползва избраният цвят.
            </Hint>
          </div>
          <KronospanColorGrid finishes={now.boardFinishes} note="После запази настройките за цени." onPick={(board) => change((rows) => withKronospanBoard(rows, board))} />
          {now.boardFinishes.length === 0 ? (
            <Hint>Още няма добавени цветове.</Hint>
          ) : (
            now.boardFinishes.map((finish) => <BoardRow key={finish.id} finish={finish} change={change} />)
          )}
          <AddColor color={newColor} onColor={onNewColor} change={change} />
        </div>
        <NumberField edits={prices} name="hardboardPriceEur" label="Цена на фазер (€/плоча)" step="0.01" hint="Стандартен размер фазер: 2800 × 2070 мм, 3 мм дебелина" />
        <TickRow checked={now.billWholeSheets} hint={wholeSheets} onChange={(billWholeSheets) => set({ billWholeSheets })}>
          Цена за цели закупени плочи ПДЧ
        </TickRow>
        <TickRow checked={now.billWholeHardboardSheets} hint={wholeSheets} onChange={(billWholeHardboardSheets) => set({ billWholeHardboardSheets })}>
          Цена за цели закупени плочи фазер
        </TickRow>
        <TickRow
          checked={now.skipCuttingEdgingLabor || now.skipBoardAndEdgeCost}
          disabled={now.skipBoardAndEdgeCost}
          hint="Рязането, машинното кантиране и обработката на кант не влизат в цената. Остава сглобяването."
          onChange={(skipCuttingEdgingLabor) => set({ skipCuttingEdgingLabor })}
        >
          Без труд за рязане и кантиране
        </TickRow>
        <TickRow
          checked={now.skipBoardAndEdgeCost}
          hint="ПДЧ, фазер, кант и трудът за рязане и кантиране не влизат в сметката."
          onChange={(skipBoardAndEdgeCost) => set({ skipBoardAndEdgeCost })}
        >
          Без цена на плочи и кант
        </TickRow>
        <TickRow
          checked={now.externalDoors}
          hint="Поръчват се отделно: само фуги, без кант, без разкрой. Без ръбчета и фреза — остава пробиване на панти и слагане на чело. Може и по шкаф при създаване."
          onChange={(externalDoors) => set({ externalDoors })}
        >
          Външни врати и чела
        </TickRow>
      </div>
    </Card>
  )
}

type Change = (next: (rows: BoardFinish[]) => BoardFinish[]) => void

/** One colour: its picture, name and price. */
function BoardRow({ finish, change }: { finish: BoardFinish; change: Change }) {
  const patch = (part: Partial<BoardFinish>) => change((rows) => rows.map((row) => (row.id === finish.id ? { ...row, ...part } : row)))
  return (
    <div className="space-y-1">
      <div className="flex flex-wrap items-center gap-2">
        <Picture image={finish.image} />
        <ColorInput label={`Цвят ${finish.name}`} value={finish.color} onChange={(color) => patch({ color })} className="h-8" />
        <Input value={finish.name} aria-label={`Име ${finish.name}`} className="w-40" onChange={(event) => patch({ name: event.target.value })} />
        <Input
          type="number"
          step="0.01"
          min="0"
          value={finish.sheetPriceEur}
          aria-label={`Цена ${finish.name}`}
          className="w-28"
          onChange={(event) => patch({ sheetPriceEur: priceOf(event.target.value) })}
        />
        <span className="text-xs text-[var(--color-muted-foreground)]">€/плоча</span>
        <PhotoPick label={`Снимка ${finish.name}`} onPhoto={patch}>
          Снимка
        </PhotoPick>
        {finish.image && (
          <Button type="button" variant="ghost" size="sm" onClick={() => patch({ image: undefined })}>
            Без снимка
          </Button>
        )}
        <Button type="button" variant="ghost" size="sm" onClick={() => change((rows) => rows.filter((row) => row.id !== finish.id))}>
          Махни
        </Button>
      </div>
      <KronospanCombinationRow code={kronospanCodeFromFinish(finish)} onPick={(swatch) => change((rows) => withKronospanFinish(rows, swatch))} />
    </div>
  )
}

function AddColor({ color, onColor, change }: { color: NewColor; onColor: SetNewColor; change: Change }) {
  const patch = (part: Partial<NewColor>) => onColor((was) => ({ ...was, ...part }))
  const add = () => {
    if (!color.name.trim()) return
    change((rows) => [...rows, newBoardFinish(color.name, color.color, priceOf(color.price), color.image)])
    onColor({ ...NO_COLOR, color: color.color })
  }
  return (
    <div className="flex flex-wrap items-end gap-2">
      <LabeledInput id="finish-name" label="Нов цвят" value={color.name} placeholder="K001 или Бяло гладко" onChange={(event) => patch({ name: event.target.value })} />
      <ColorInput label="Цвят на новата плоча" value={color.color} onChange={(next) => patch({ color: next })} className="mb-0.5 h-9" />
      <LabeledInput id="finish-price" label="€/плоча" type="number" step="0.01" min="0" value={color.price} onChange={(event) => patch({ price: event.target.value })} />
      <PhotoPick label="Снимка на новия цвят" onPhoto={patch}>
        {color.image ? 'Снимката е качена' : 'Снимка'}
      </PhotoPick>
      <Picture image={color.image} />
      <Button type="button" variant="outline" onClick={add}>
        Добави цвят
      </Button>
    </div>
  )
}

const Picture = ({ image }: { image?: string }) =>
  image ? <img src={image} alt="" className="h-8 w-12 rounded border border-[var(--color-border)] object-cover" /> : null

function ColorInput({ label, value, className, onChange }: { label: string; value: string; className: string; onChange: (color: string) => void }) {
  return (
    <input
      type="color"
      value={value}
      aria-label={label}
      className={`${className} w-10 cursor-pointer rounded border border-[var(--color-border)] bg-transparent`}
      onChange={(event) => onChange(event.target.value)}
    />
  )
}

/** A photo from the phone: cut to the decor, with its colour. */
function PhotoPick({ label, onPhoto, children }: { label: string; onPhoto: (photo: { image: string; color: string }) => void; children: string }) {
  return (
    <label className="cursor-pointer text-xs underline">
      {children}
      <input
        type="file"
        accept="image/*"
        className="sr-only"
        aria-label={label}
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = ''
          if (file) void prepareDecorPhoto(file).then(({ image, color }) => onPhoto({ image, color }))
        }}
      />
    </label>
  )
}
