import type { RoomModel } from '@/components/room-plan/logic/use-room-plan'
import type { Top } from '@/components/room-plan/logic/worktop-actions'
import { ColorRow } from '@/components/KitchenColors'
import { Button } from '@/components/ui/button'
import { PartRow } from '@/components/ui/part-row'
import { StepSize } from '@/components/ui/size-field'
import { Hint, Warning } from '@/components/ui/texts'
import { SplashStockNote, WorktopPrice } from '@/components/WorktopColors'
import { splashLength, splashThickness, type WorktopCost } from '@/lib/cabinets/worktop'
import { formatMm } from '@/lib/utils'

/** The board on the wall behind the picked worktop. It is one for the whole row: it may be held by another worktop. */
export function SplashEditor({ plan, top: picked, cost }: { plan: RoomModel; top: Top; cost: WorktopCost | null }) {
  const { pricing, finishes, kitchen, byWall, patchTop, splashNote, splashHolder, setSelected, setOpenPart, onSetFinish, onSplashPrice, onWorktopBilling, setOwnPrice } = plan
  const { params: top } = picked
  const note = splashNote(picked)
  const takeOff = () => patchTop(picked, { splash: false })
  if (!top.splash) {
    return (
      byWall(picked) && (
        <Button type="button" size="sm" variant="outline" onClick={() => patchTop(picked, { splash: true, splashHeight: kitchen.kitchenSplashMm })}>
          Сложи гръб
        </Button>
      )
    )
  }
  if (top.splashBy) {
    return (
      <PartRow id="splash" name="Гръб" summary="общ за целия ред">
        <Hint>
          Гърбът е един за целия ред и минава и тук.{top.splashUp > 0 ? ` Започва ${formatMm(top.splashUp)} мм над този плот, на нивото на останалите.` : ''}
        </Hint>
        <div className="flex flex-wrap gap-2">
          {splashHolder && (
            <Button type="button" size="sm" variant="outline" onClick={() => {
              setOpenPart({ piece: splashHolder.id, part: 'splash' })
              setSelected(splashHolder.id)
            }}>
              Виж гърба
            </Button>
          )}
          <Button type="button" size="sm" variant="ghost" onClick={takeOff}>
            Махни само тук
          </Button>
        </div>
      </PartRow>
    )
  }
  return (
    <PartRow
      id="splash"
      name="Гръб"
      summary={`${formatMm(splashLength(top))} × ${formatMm(top.splashHeight)} × ${formatMm(splashThickness(top))} мм${cost && !cost.from ? ' · без цена' : ''}`}
      alert={note && <Warning>{note}</Warning>}
      removeLabel="Махни гърба"
      onRemove={takeOff}
    >
      {top.splashUp > 0 && <Hint>Започва {formatMm(top.splashUp)} мм над този плот, на нивото на останалите.</Hint>}
      <StepSize label="Височина на гърба" value={top.splashHeight} onChange={(mm) => patchTop(picked, { splashHeight: Math.max(50, Math.min(2000, mm)) })} />
      {cost && (
        <WorktopPrice
          word="гръб"
          cost={cost}
          deep={top.splashHeight}
          length={splashLength(top)}
          eurPerMeter={pricing.hardware.splashEurPerM}
          onWhole={(billWholeSplashes) => onWorktopBilling({ billWholeSplashes })}
          onPrice={setOwnPrice}
          onMeterPrice={onSplashPrice}
        />
      )}
      <ColorRow
        label="Цвят на гърба"
        value={top.splashFinishId}
        finishes={finishes}
        plain="Като плота"
        plainColor={top.color}
        from="panels"
        note={<SplashStockNote finishId={top.splashFinishId || top.finishId} height={top.splashHeight} likeWorktop={!top.splashFinishId} />}
        onPick={(id) => onSetFinish([picked.row.cabinetId], 'splash', id)}
      />
      {top.splashCuts.length > 0 && (
        <Hint>
          {top.splashCuts.length === 1 ? 'Има 1 изрез' : `Има ${top.splashCuts.length} изреза`} за прозорец, контакт или ключ на стената.
        </Hint>
      )}
    </PartRow>
  )
}
