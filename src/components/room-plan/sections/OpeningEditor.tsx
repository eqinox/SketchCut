import { OpeningTick } from '@/components/OpeningFields'
import type { RoomModel } from '@/components/room-plan/logic/use-room-plan'
import { ColorField } from '@/components/room-plan/parts/fields'
import { WindowFramePicker } from '@/components/RoomSwatchPicker'
import { Button } from '@/components/ui/button'
import { ButtonChoice } from '@/components/ui/choice'
import { Label } from '@/components/ui/label'
import { SizeField } from '@/components/ui/size-field'
import {
  HANDLE_CHOICES, OPENING_NAME, openingColor, openingSizes, type RoomOpening, SASH_CHOICES, sashCount, swatchesFor,
  WALL_CHOICES, WALL_NAME, windowFrame,
} from '@/lib/room-openings'

/** The windows, doors, sockets… of the room, one on a row. */
export function OpeningList({ plan }: { plan: RoomModel }) {
  const { madeOpenings, selectedOpening, pickOpening, setPanel, removeOpening } = plan
  if (madeOpenings.length === 0) return null
  return (
    <ul className="mt-3 space-y-2">
      {madeOpenings.map((opening) => (
        <li key={opening.id} className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className={`inline-flex items-center gap-2 text-sm ${opening.id === selectedOpening ? 'font-semibold' : ''}`}
            onClick={() => {
              pickOpening(opening.id)
              setPanel('pick')
            }}
          >
            <span className="inline-block h-4 w-4 rounded border border-neutral-400" style={{ background: openingColor(opening) }} />
            {OPENING_NAME[opening.kind]} · {WALL_NAME[opening.wall]}
          </button>
          <Button type="button" size="sm" variant="ghost" onClick={() => removeOpening(opening.id)}>
            Изтрий
          </Button>
        </li>
      ))}
    </ul>
  )
}

function Choices<T extends string | number>({ word, value, options, onPick }: { word: string; value: T; options: readonly (readonly [T, string])[]; onPick: (value: T) => void }) {
  return (
    <div className="mt-2 flex items-center gap-1 text-sm">
      <span className="mr-1">{word}:</span>
      <ButtonChoice label={word} again value={value} options={options} onPick={onPick} />
    </div>
  )
}

const SIZES = ['pattern', 'width', 'height', 'sill', 'start', 'end', 'depth'] as const

/** The picked window, door, niche… on the screen with the plan: its wall, look, sizes and place. */
export function OpeningEditor({ plan }: { plan: RoomModel }) {
  const { room, openings, pickedOpening: opening, patchOpening, removeOpening } = plan
  if (!opening) return null
  const { kind } = opening
  const patch = (part: Partial<RoomOpening>) => patchOpening(opening.id, part)
  return (
    <div className="mt-3 flex flex-wrap items-end gap-3">
      <p className="w-full text-sm font-medium">
        {OPENING_NAME[kind]} · {WALL_NAME[opening.wall]}
      </p>
      <ButtonChoice className="w-full gap-2" label="Стена" again value={opening.wall} options={WALL_CHOICES} onPick={(wall) => patch({ wall })} />
      <ColorField
        label="Цвят"
        value={openingColor(opening)}
        image={opening.image}
        swatches={swatchesFor(kind)}
        allowPhoto={kind === 'bump'}
        onChange={(color, image) => patch({ color, image })}
      />
      {(kind === 'window' || kind === 'door') && (
        <div>
          <Label>{kind === 'window' ? 'Рамка и перваз' : 'Рамка'}</Label>
          <div className="mt-1">
            <WindowFramePicker value={windowFrame(opening)} onPick={(frame) => patch({ frame })} />
          </div>
          {kind === 'door' ? (
            <OpeningTick checked={opening.terrace === true} onChange={(terrace) => patch({ terrace })}>
              Към тераса (стъклена)
            </OpeningTick>
          ) : (
            <Choices word="Крила" value={sashCount(opening)} options={SASH_CHOICES} onPick={(sashes) => patch({ sashes })} />
          )}
          <Choices word="Дръжка" value={opening.handle ?? 'right'} options={HANDLE_CHOICES} onPick={(handle) => patch({ handle })} />
          {(kind === 'window' || opening.terrace === true) && (
            <OpeningTick checked={opening.blinds !== false} onChange={(blinds) => patch({ blinds })}>
              Щори
            </OpeningTick>
          )}
        </div>
      )}
      {openingSizes(room, opening, openings, SIZES).map(({ label, value, change }) => (
        <SizeField key={label} label={label} value={value} onChange={(n) => patch(change(n))} />
      ))}
      <Button type="button" variant="ghost" onClick={() => removeOpening(opening.id)}>
        Изтрий
      </Button>
    </div>
  )
}
