import type { RoomModel } from '@/components/room-plan/logic/use-room-plan'
import { PartHead } from '@/components/room-plan/parts/fields'
import { PartBox } from '@/components/ui/boxes'
import { Button } from '@/components/ui/button'
import { ButtonChoice, LabeledChoice } from '@/components/ui/choice'
import { PartRow } from '@/components/ui/part-row'
import { StepSize } from '@/components/ui/size-field'
import { Hint, Warning } from '@/components/ui/texts'
import { builtInHoodHole, type KitchenWallParams, parseKitchenWallParams, wallBottomHole } from '@/lib/cabinets/kitchen-wall'
import { hoodDepthOf, hoodSeat } from '@/lib/hood-seat'
import type { RoomPiece } from '@/lib/room'
import { pipeFromLeft, wallsAround } from '@/lib/room-duct'
import { formatMm } from '@/lib/utils'
import type { CabinetInstance } from '@/types'

/** Hoods are made to hang at least this far over an electric and over a gas hob. */
const HOOD_OVER_HOB_MM = { electric: 650, gas: 750 }

const KINDS = [
  ['none', 'Без'],
  ['round', 'Под шкафа'],
  ['rect', 'За вграждане'],
] as const
const MOTORS = [
  [1, 'Единичен'],
  [2, 'Двоен'],
] as const
const PIPES = [120, 150].map((mm) => [mm, `Ø${mm}`] as const)

const Alarm = (props: { children: React.ReactNode }) => <p className="w-full text-xs font-medium text-amber-600" {...props} />

/** Puts a cooker hood under a wall cabinet: the opening in its bottom and shelves, and the time to fit it. */
export function HoodEditor({ plan, cabinet }: { plan: RoomModel; cabinet: CabinetInstance }) {
  const { standing, pickedStanding, kitchen, pricing, setHood, setHoodDepth, otherDepths, evenDepths } = plan
  const p = parseKitchenWallParams(cabinet.params)
  const builtIn = p.hoodShape === 'rect'
  const hole = wallBottomHole(p, p.width - p.thickness * 2, p.depth)
  const patch = (next: Partial<KitchenWallParams>) => setHood(cabinet, next)
  // From the worktop to the hood. Null: there is no worktop under it.
  const seat = pickedStanding ? hoodSeat(pickedStanding, standing, kitchen.kitchenSplashMm) : null
  const over = seat && seat.over - seat.up
  const pick = (kind: (typeof KINDS)[number][0]) =>
    patch(kind === 'none' ? { hasHood: false } : { hasHood: true, hoodShape: kind, ...(kind === 'rect' ? builtInHoodHole(p) : {}) })
  const alerts = p.hasHood && (
    <>
      {!hole && <Alarm>Отворът не се събира в дъното. Намали го или увеличи шкафа.</Alarm>}
      {seat && over != null && over < HOOD_OVER_HOB_MM.gas && (
        <Alarm>
          {seat.up > 0 ? 'От нивото на другите плотове' : 'От плота'} до абсорбатора има {formatMm(over)} мм. {builtIn ? 'Шкафът' : 'Уредът'} винаги стъпва на гърба: за повече направи гърба по-висок. Повечето абсорбатори искат поне {HOOD_OVER_HOB_MM.electric} мм над ток и {HOOD_OVER_HOB_MM.gas} мм над газ: виж в упътването.
        </Alarm>
      )}
    </>
  )
  return (
    <PartRow
      id="hood"
      name="Абсорбатор"
      summary={p.hasHood ? `${builtIn ? 'за вграждане' : 'под шкафа'} · ${p.hoodMotors === 2 ? 'двоен' : 'единичен'}` : 'без'}
      alert={alerts}
    >
      <div className="flex flex-wrap items-end gap-3">
      <LabeledChoice label="Абсорбатор" value={p.hasHood ? p.hoodShape : 'none'} options={KINDS} onPick={pick} />
      {p.hasHood && (
        <>
          <LabeledChoice label="Мотори" value={p.hoodMotors} options={MOTORS} onPick={(hoodMotors) => patch({ hoodMotors })} />
          <LabeledChoice label="Тръба" value={p.hoodDiameter} options={PIPES} onPick={(hoodDiameter) => patch({ hoodDiameter })} />
          {builtIn ? (
            <>
              <StepSize label="Изрез, ширина" value={p.hoodRectW} onChange={(mm) => mm > 0 && patch({ hoodRectW: mm })} />
              <StepSize label="Изрез, дълбочина" value={p.hoodRectD} onChange={(mm) => mm > 0 && patch({ hoodRectD: mm })} />
            </>
          ) : (
            <>
              <StepSize label="Дълбочина на уреда" value={hoodDepthOf(cabinet.params)} onChange={(mm) => mm >= 200 && mm <= 700 && setHoodDepth(cabinet, mm)} />
              <StepSize label="Височина на уреда" value={p.hoodHeight} onChange={(mm) => mm >= 20 && mm <= 500 && patch({ hoodHeight: mm })} />
              <Hint className="w-full">Дълбочината на всички горни шкафове върви по уреда: вратите са наравно с предницата му.</Hint>
            </>
          )}
          {builtIn && otherDepths(cabinet).length > 0 && (
            <Button type="button" size="sm" variant="outline" onClick={() => evenDepths(cabinet)}>
              Всички горни дълбоки {formatMm(p.depth)}
            </Button>
          )}
          <Hint className="w-full">
            {builtIn
              ? `Отвор ${formatMm(p.hoodRectW)} × ${formatMm(p.hoodRectD)} мм в дъното${p.shelfCount > 0 && !p.duct ? ` и Ø${formatMm(p.hoodDiameter)} мм в рафтовете` : ''}`
              : `Отвор Ø${formatMm(p.hoodDiameter)} мм в дъното${p.shelfCount > 0 && !p.duct ? ' и в рафтовете' : ''}`}
            . Слагането е {formatMm(pricing.assemblyTime.installHoodMinutes)} мин, самият абсорбатор не е в цената.
          </Hint>
          {plan.ownDuct(cabinet) && pickedStanding && <DuctEditor plan={plan} turn={pickedStanding.turn} />}
        </>
      )}
      </div>
    </PartRow>
  )
}

/** The hole in the wall for the hood's pipe, and how the pipe gets to it. */
function DuctEditor({ plan, turn }: { plan: RoomModel; turn: RoomPiece['turn'] }) {
  const { room, vent, duct, setPipe, nameOfCabinet } = plan
  if (!vent) {
    return (
      <Button type="button" size="sm" variant="outline" onClick={() => setPipe({})}>
        Избери къде е тръбата на стената
      </Button>
    )
  }
  const { behind, left, right } = wallsAround(turn)
  const walls = [
    [left, 'Лявата стена'],
    [behind, 'Зад шкафа'],
    [right, 'Дясната стена'],
  ] as const
  return (
    <PartBox>
      <PartHead removeLabel="Махни тръбата" onRemove={() => setPipe(null)}>
        Тръба на стената
      </PartHead>
      <ButtonChoice label="Стена на тръбата" value={vent.wall} options={walls} onPick={(wall) => setPipe({ wall })} />
      <div className="flex flex-wrap gap-3">
        <StepSize label="От левия край на стената" value={Math.round(pipeFromLeft(room, vent))} onChange={(mm) => setPipe({ left: mm })} />
        <StepSize label="От пода" value={Math.round(vent.sill + vent.height / 2)} onChange={(mm) => setPipe({ up: mm })} />
      </div>
      <Hint>Мери се до средата на тръбата, гледано с лице към стената.</Hint>
      {duct?.problem ? (
        <Warning>{duct.problem}</Warning>
      ) : (
        <p className="text-sm">
          {duct && duct.through.length > 0 ? `Въздуховодът минава през ${duct.through.map(nameOfCabinet).join(', ')}.` : 'Въздуховодът стига до тръбата.'} Дупките са в бележките на шкафовете.
        </p>
      )}
      {duct?.warnings.map((text) => (
        <Warning key={text}>{text}</Warning>
      ))}
    </PartBox>
  )
}
