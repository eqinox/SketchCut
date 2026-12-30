import type { RoomModel } from '@/components/room-plan/logic/use-room-plan'
import type { Top } from '@/components/room-plan/logic/worktop-actions'
import { SplashEditor } from '@/components/room-plan/sections/SplashEditor'
import { ColorRow } from '@/components/KitchenColors'
import { StripPrice, StripRow } from '@/components/StripPicker'
import { PickedBox } from '@/components/ui/boxes'
import { Button } from '@/components/ui/button'
import { ButtonChoice, LabeledChoice, PickButton } from '@/components/ui/choice'
import { Label } from '@/components/ui/label'
import { PartRow } from '@/components/ui/part-row'
import { SizeField, StepSize } from '@/components/ui/size-field'
import { Hint, Warning } from '@/components/ui/texts'
import { WorktopPrice, WorktopStockNote } from '@/components/WorktopColors'
import { DEFAULT_WORKTOP_COLOR, STRIP_NAMES, stripLengths, worktopCosts } from '@/lib/cabinets/worktop'
import { itemSize, SINK_COLORS, type WorktopItem } from '@/lib/cabinets/worktop-items'
import { formatMm } from '@/lib/utils'
import { itemWarnings, movedItem } from '@/lib/worktop-place'

/** The picked worktop: its length comes from the cabinets under it. */
export function WorktopEditor({ plan, top: picked }: { plan: RoomModel; top: Top }) {
  const { pricing, cabinets, finishes, selectedRow, resizeSelected, onSetFinish, onWorktopPrice, onWorktopBilling, putItem, removeSelected } = plan
  const { params: top } = picked
  const costs = worktopCosts(top, pricing.hardware, cabinets)
  const resize = (to: { d?: number; h?: number }) => selectedRow && resizeSelected(selectedRow, to)
  return (
    <PickedBox>
      <p className="w-full text-sm font-medium">
        Кухненски плот · {formatMm(top.width)} × {formatMm(top.depth)} × {formatMm(top.height)} мм
      </p>
      <Hint className="w-full">Дължината идва от шкафовете отдолу. Местиш ли ги, плотът тръгва с тях.</Hint>
      <StepSize label="Дълбочина" value={top.depth} onChange={(d) => resize({ d })} />
      <SizeField className="w-24" label="Дебелина" aria-label="Дебелина" value={top.height} onChange={(h) => resize({ h })} />
      <WorktopPrice
        word="плот"
        cost={costs.top}
        deep={top.depth}
        length={top.width}
        eurPerMeter={pricing.hardware.worktopEurPerM}
        onWhole={(billWholeWorktops) => onWorktopBilling({ billWholeWorktops })}
        onPrice={plan.setOwnPrice}
        onMeterPrice={onWorktopPrice}
      />
      <ColorRow
        label="Цвят на плота"
        value={top.finishId}
        finishes={finishes}
        plain="Дъб"
        plainColor={DEFAULT_WORKTOP_COLOR}
        from="worktops"
        note={<WorktopStockNote finishId={top.finishId} thickness={top.height} onThickness={(h) => resize({ h })} />}
        onPick={(id) => onSetFinish([picked.row.cabinetId], 'worktop', id)}
      />
      <SplashEditor plan={plan} top={picked} cost={costs.splash} />
      <WaterStrip plan={plan} top={picked} />
      {top.items.map((item) => (
        <ItemEditor key={item.id} plan={plan} top={picked} item={item} />
      ))}
      {top.items.length > 0 && <Hint className="w-full">В 3D ги хващаш и ги влачиш по плота. Те не са в цената.</Hint>}
      <div className="flex w-full flex-wrap gap-2">
        {!top.items.some((item) => item.kind === 'sink') && (
          <Button type="button" size="sm" variant="outline" onClick={() => putItem(picked, { kind: 'sink', drainer: 'none', color: SINK_COLORS[0].color })}>
            Сложи мивка
          </Button>
        )}
        {!top.items.some((item) => item.kind === 'hob') && (
          <Button type="button" size="sm" variant="outline" onClick={() => putItem(picked, { kind: 'hob', burners: 4 })}>
            Сложи котлони
          </Button>
        )}
      </div>
      <Button type="button" variant="ghost" onClick={removeSelected}>
        Махни плота
      </Button>
    </PickedBox>
  )
}

const SIDES = ['stripBack', 'stripLeft', 'stripRight'] as const

/** The water strip along the wall: on which sides, which one, and what is bought. */
function WaterStrip({ plan, top: picked }: { plan: RoomModel; top: Top }) {
  const { pricing, cabinets, patchTop, pickStrip, onWorktopBilling } = plan
  const { params: top } = picked
  const length = Object.values(stripLengths(top)).reduce((sum, mm) => sum + mm, 0)
  return (
    <PartRow id="water-strip" name="Водобран" summary={length > 0 ? `${formatMm(length)} мм · ${SIDES.filter((side) => top[side]).map((side) => STRIP_NAMES[side]).join(', ')}` : 'без'}>
      <div className="flex flex-wrap gap-1" role="group" aria-label="Водобран">
        {SIDES.map((side) => (
          <PickButton key={side} picked={top[side]} onClick={() => patchTop(picked, { [side]: !top[side] })}>
            {STRIP_NAMES[side][0]!.toUpperCase() + STRIP_NAMES[side].slice(1)}
          </PickButton>
        ))}
      </div>
      {length > 0 && (
        <>
          <StripRow stripId={top.stripId} onPick={pickStrip} />
          <StripPrice
            params={top}
            minutes={pricing.assemblyTime.installStripMinutes}
            hardware={pricing.hardware}
            cabinets={cabinets}
            onWhole={(billWholeStrips) => onWorktopBilling({ billWholeStrips })}
          />
        </>
      )}
    </PartRow>
  )
}

const BURNERS = [
  [2, '2 котлона'],
  [4, '4 котлона'],
] as const
const DRAINERS = [
  ['left', 'Отляво'],
  ['none', 'Без'],
  ['right', 'Отдясно'],
] as const

/** A hob or a sink on the worktop: its kind and its place. */
function ItemEditor({ plan, top, item }: { plan: RoomModel; top: Top; item: WorktopItem }) {
  const { pricing, setItem, setItems, putItem } = plan
  const { params, seat, under } = top
  const wrong = itemWarnings(seat, under, params.items, item)
  const size = itemSize(item)
  const words =
    item.kind === 'hob'
      ? { name: 'Котлони', remove: 'Махни котлоните', minutes: pricing.assemblyTime.installHobMinutes, notInPrice: 'самите котлони не са' }
      : { name: 'Мивка', remove: 'Махни мивката', minutes: pricing.assemblyTime.installSinkMinutes, notInPrice: 'самата мивка не е' }
  return (
    <PartRow
      id={item.kind}
      name={words.name}
      summary={`${formatMm(size.w)} × ${formatMm(size.d)} мм`}
      alert={wrong.length > 0 && <Warning>{wrong.join(' ')}</Warning>}
      removeLabel={words.remove}
      onRemove={() => setItems(top, params.items.filter((other) => other.id !== item.id))}
    >
      <Hint>Слагането е {formatMm(words.minutes)} мин, {words.notInPrice} в цената.</Hint>
      {item.kind === 'hob' ? (
        <ButtonChoice label="Брой котлони" value={item.burners} options={BURNERS} onPick={(burners) => putItem(top, { kind: 'hob', burners }, item)} />
      ) : (
        <>
          <LabeledChoice label="Място за чиниите" value={item.drainer} options={DRAINERS} onPick={(drainer) => putItem(top, { kind: 'sink', drainer, color: item.color }, item)} />
          <div>
            <Label>Цвят на мивката</Label>
            <div className="mt-1 flex flex-wrap gap-2">
              {SINK_COLORS.map(({ name, color }) => (
                <button
                  key={color}
                  type="button"
                  title={name}
                  aria-label={name}
                  aria-pressed={item.color === color}
                  className="h-9 w-9 rounded-md"
                  style={{ background: color, boxShadow: item.color === color ? '0 0 0 2px var(--color-card), 0 0 0 4px #f97316' : '0 0 0 1px var(--color-border)' }}
                  onClick={() => setItem(top, { ...item, color })}
                />
              ))}
            </div>
          </div>
        </>
      )}
      <StepSize
        label="Средата от левия край"
        value={item.at}
        onChange={(at) => {
          const next = movedItem(seat, under, params.items, item, at)
          if (next) setItem(top, next)
        }}
      />
    </PartRow>
  )
}
