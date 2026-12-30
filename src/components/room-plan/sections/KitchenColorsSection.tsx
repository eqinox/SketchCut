import type { RoomModel } from '@/components/room-plan/logic/use-room-plan'
import { ColorRow } from '@/components/KitchenColors'
import { KickRow } from '@/components/KickPicker'
import { StripBumps, StripRow } from '@/components/StripPicker'
import { Segmented } from '@/components/ui/choice'
import { Hint } from '@/components/ui/texts'
import { SplashStockNote, WholePrice, WorktopStockNote } from '@/components/WorktopColors'
import { DEFAULT_WORKTOP_COLOR } from '@/lib/cabinets/worktop'
import { PLAIN_BOARD } from '@/lib/project-colors'

const PLAIN = { plain: 'Обикновена плоча', plainColor: '#c4a574' }
const BEFORE = { all: '', upper: 'Горните: ', lower: 'Долните: ' }

/** The kitchen's colours: the cabinets, the worktop and the splashback; the ready plinth and water strip. */
export function KitchenColorsSection({ plan }: { plan: RoomModel }) {
  const { finishes, pricing, kitchenParts, twoParts, pickedPart, setColorPart, kitchenLook: look, columnNote, kitchenTops, splashTops, stripTops, kicks } = plan
  const { onSetFinish, onWorktopBilling, setTopsThickness, pickKick, pickStrip } = plan
  const ids = kitchenParts[pickedPart].map((cabinet) => cabinet.id)
  const before = BEFORE[pickedPart]
  const nameOf = (words: string) => (before ? before + words.toLowerCase() : words)
  const thicknesses = new Set(kitchenTops.map((top) => top.params.height))
  const [top] = kitchenTops
  const [splashed] = splashTops
  const splash = splashed?.params
  return (
    <div className="mb-4 flex flex-col gap-2">
      <h4 className="text-sm font-semibold">Кухня</h4>
      {twoParts && (
        <Segmented
          label="На кои шкафове"
          value={pickedPart}
          options={[
            ['all', `Цялата (${kitchenParts.all.length})`],
            ['upper', `Горни (${kitchenParts.upper.length})`],
            ['lower', `Долни (${kitchenParts.lower.length})`],
          ]}
          onPick={setColorPart}
        />
      )}
      {twoParts && pickedPart !== 'all' && columnNote && <Hint>{columnNote}</Hint>}
      {look && (
        <>
          <ColorRow
            {...PLAIN}
            scope={pickedPart}
            label={before ? `${before}всичко` : 'Цялата кухня'}
            value={look.carcass}
            mixed={!look.oneCarcass || !look.oneFront || look.front !== look.carcass}
            finishes={finishes}
            onPick={(id) => onSetFinish(ids, 'all', id)}
          />
          <ColorRow
            {...PLAIN}
            scope={pickedPart}
            label={nameOf('Вратички и чела')}
            value={look.front}
            mixed={!look.oneFront}
            finishes={finishes}
            plain={look.front || !look.oneFront ? 'Като корпуса' : PLAIN.plain}
            onPick={(id) => onSetFinish(ids, 'front', id)}
          />
          <ColorRow
            {...PLAIN}
            scope={pickedPart}
            label={nameOf('Корпуси')}
            plainNote={look.frontsFollow ? 'Вратите още нямат свой цвят и се сменят заедно с корпуса. Избери им цвят и после корпусът се сменя сам.' : undefined}
            value={look.carcass}
            mixed={!look.oneCarcass}
            finishes={finishes}
            // Fronts that followed a plain carcass keep following it while colours are tried.
            onPick={(id, was) => onSetFinish(ids, was === PLAIN_BOARD && look.frontsFollow ? 'all' : 'carcass', id)}
          />
        </>
      )}
      {top && (
        <ColorRow
          label="Плот"
          value={top.params.finishId}
          mixed={kitchenTops.some((other) => other.params.finishId !== top.params.finishId)}
          finishes={finishes}
          plain="Дъб"
          plainColor={DEFAULT_WORKTOP_COLOR}
          from="worktops"
          note={
            <>
              {thicknesses.size === 1 && <WorktopStockNote finishId={top.params.finishId} thickness={top.params.height} onThickness={setTopsThickness} />}
              <WholePrice word="плот" whole={pricing.hardware.billWholeWorktops} onWhole={(billWholeWorktops) => onWorktopBilling({ billWholeWorktops })} />
            </>
          }
          onPick={(id) => onSetFinish(kitchenTops.map((other) => other.id), 'worktop', id)}
        />
      )}
      {splash && (
        <ColorRow
          label="Гръб"
          value={splash.splashFinishId}
          mixed={splashTops.some((other) => other.params.splashFinishId !== splash.splashFinishId)}
          finishes={finishes}
          plain="Като плота"
          plainColor={splash.color}
          from="panels"
          note={
            <>
              <SplashStockNote finishId={splash.splashFinishId || splash.finishId} height={splash.splashHeight} likeWorktop={!splash.splashFinishId} />
              <WholePrice word="гръб" whole={pricing.hardware.billWholeSplashes} onWhole={(billWholeSplashes) => onWorktopBilling({ billWholeSplashes })} />
            </>
          }
          onPick={(id) => onSetFinish(splashTops.map((other) => other.id), 'splash', id)}
        />
      )}
      {kicks[0] && <KickRow kickId={kicks[0].params.kickId} high={kicks[0].params.height} onPick={pickKick} />}
      {stripTops[0] && <StripRow stripId={stripTops[0].params.stripId} onPick={pickStrip} />}
      {stripTops.map((other) => (
        <StripBumps key={other.id} params={other.params} />
      ))}
    </div>
  )
}
