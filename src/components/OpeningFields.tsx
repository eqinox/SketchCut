import type { ReactNode } from 'react'
import { DraftNumber } from '@/components/DraftNumber'
import { RoomSwatchPicker, WindowFramePicker } from '@/components/RoomSwatchPicker'
import { Button } from '@/components/ui/button'
import type { RoomPlan } from '@/lib/room'
import {
  fixtureInsert, HANDLE_CHOICES, isFixture, OPENING_NAME, openingColor, openingSizes, openingsIn, type RoomOpening,
  type RoomWall, SASH_CHOICES, sashCount, swatchesFor, WALL_CHOICES, WALL_NAME, windowFrame,
} from '@/lib/room-openings'
import { cn } from '@/lib/utils'

const SIZES = ['start', 'end', 'sill', 'top', 'width', 'height', 'depth', 'sections'] as const

/** Colours for a socket's face or a switch's rocker. */
const INSERT_SWATCHES = [
  { name: 'Тъмен (като на снимката)', color: '#4a463e' },
  { name: 'Като рамката: бял', color: '#f5f5f4' },
  { name: 'Сиво-син', color: '#7f8e98' },
  { name: 'Антрацит', color: '#43474d' },
  { name: 'Черен', color: '#1c1c1f' },
]

/**
 * The picked window, door, niche, socket or switch: how far it is from each wall end, from the
 * floor and from the ceiling, to read and to type in. The same sizes are drawn on the wall in orange.
 */
export function OpeningFields({
  opening,
  room,
  onPatch,
}: SizesProps) {
  const { kind } = opening
  return (
    <div>
      <select
        aria-label="Стена"
        className="mb-2 h-9 w-full rounded-md border border-[var(--color-border)] bg-[var(--color-card)] px-2 text-sm text-[var(--color-foreground)]"
        value={opening.wall}
        onChange={(event) => onPatch({ wall: event.target.value as RoomWall })}
      >
        {WALL_CHOICES.map(([wall, name]) => (
          <option key={wall} value={wall}>
            {name}
          </option>
        ))}
      </select>
      <p className="mb-1 text-[11px] text-[var(--color-muted-foreground)]">Разстояния в мм.</p>
      <SmallSizes room={room} opening={opening} sizes={SIZES} onPatch={onPatch} />
      <div className={kind === 'door' ? 'hidden' : 'mt-2'}>
        <RoomSwatchPicker
          label="Цвят"
          small
          value={openingColor(opening)}
          image={opening.image}
          swatches={swatchesFor(kind)}
          // A bump can wear a pattern photo; the rest take a colour.
          allowPhoto={kind === 'bump'}
          onPick={(look) => onPatch({ color: look.color, image: look.image })}
        />
        <SmallSizes className="mt-1.5" room={room} opening={opening} sizes={['pattern']} onPatch={onPatch} />
        {isFixture(kind) && kind !== 'vent' && (
          <div className="mt-2">
            <p className="mb-1 text-[11px] text-[var(--color-muted-foreground)]">{kind === 'switch' ? 'Клавиш' : 'Вътрешна част'}</p>
            <RoomSwatchPicker
              label={kind === 'switch' ? 'Клавиш' : 'Вътрешна част'}
              small
              value={fixtureInsert(opening)}
              swatches={INSERT_SWATCHES}
              onPick={(look) => onPatch({ insert: look.color })}
            />
          </div>
        )}
        {(kind === 'window' || kind === 'door') && (
          <div className="mt-2">
            <p className="mb-1 text-[11px] text-[var(--color-muted-foreground)]">{kind === 'window' ? 'Рамка и перваз' : 'Рамка'}</p>
            <WindowFramePicker small value={windowFrame(opening)} onPick={(frame) => onPatch({ frame })} />
            {kind === 'door' ? (
              <OpeningTick small checked={opening.terrace === true} onChange={(terrace) => onPatch({ terrace })}>
                Към тераса: стъклена, в дълбочината на стената
              </OpeningTick>
            ) : (
              <SmallChoice words="Крила" value={sashCount(opening)} options={SASH_CHOICES} onPick={(sashes) => onPatch({ sashes })} />
            )}
            <SmallChoice words="Дръжка (гледано от стаята)" value={opening.handle ?? 'right'} options={HANDLE_CHOICES} onPick={(handle) => onPatch({ handle })} />
            {(kind === 'window' || opening.terrace === true) && (
              <OpeningTick small checked={opening.blinds !== false} onChange={(blinds) => onPatch({ blinds })}>
                Щори (кликни го в разходка, за да ги вдигнеш или спуснеш)
              </OpeningTick>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

type SizesProps = { opening: RoomOpening; room: RoomPlan; onPatch: (part: Partial<RoomOpening>) => void }

function SmallSizes({ opening, room, onPatch, sizes, className }: SizesProps & { sizes: Parameters<typeof openingSizes>[3]; className?: string }) {
  const rows = openingSizes(room, opening, openingsIn(room), sizes)
  if (rows.length === 0) return null
  return (
    <div className={cn('grid grid-cols-2 gap-1.5', className)}>
      {rows.map(({ label, value, change }) => (
        <label key={label} className="text-[11px] text-[var(--color-muted-foreground)]">
          {label}
          <DraftNumber className="mt-0.5 h-8 w-full text-sm text-[var(--color-foreground)]" inputMode="numeric" value={Math.round(value)} onCommit={(n) => onPatch(change(n))} />
        </label>
      ))}
    </div>
  )
}

/** Something the opening has or has not. */
export function OpeningTick({ checked, small = false, children, onChange }: { checked: boolean; small?: boolean; children: ReactNode; onChange: (checked: boolean) => void }) {
  return (
    <label className={cn('flex items-center gap-2', small ? 'mt-1.5 text-xs' : 'mt-2 text-sm')}>
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      {children}
    </label>
  )
}

function SmallChoice<T extends string | number>({ words, value, options, onPick }: { words: string; value: T; options: readonly (readonly [T, string])[]; onPick: (value: T) => void }) {
  return (
    <div className="mt-1.5 flex items-center gap-1 text-xs">
      <span className="mr-1 text-[var(--color-muted-foreground)]">{words}:</span>
      {options.map(([id, text]) => (
        <button
          key={id}
          type="button"
          aria-pressed={value === id}
          className={`rounded border px-2 py-0.5 ${
            value === id ? 'border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-primary-foreground)]' : 'border-[var(--color-border)]'
          }`}
          onClick={() => onPick(id)}
        >
          {text}
        </button>
      ))}
    </div>
  )
}

const PAPER_BUTTON = 'border-neutral-400 bg-white text-neutral-900 hover:bg-neutral-100'

/** A button on the white sheet round the 3D picture. */
export function PaperButton({ picked = false, onClick, children }: { picked?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <Button type="button" size="sm" variant="outline" className={picked ? 'border-neutral-900 bg-neutral-900 text-white hover:bg-neutral-800' : PAPER_BUTTON} onClick={onClick}>
      {children}
    </Button>
  )
}

/** The picked window, door or niche under the 3D picture on the screen with the plan. */
export function PhotoOpening({ opening, room, onPatch, onRemove }: SizesProps & { onRemove: () => void }) {
  const color = openingColor(opening)
  return (
    <div className="mt-2 flex flex-wrap items-end gap-2">
      <p className="w-full text-xs font-medium text-neutral-700">
        {OPENING_NAME[opening.kind]} · {WALL_NAME[opening.wall]}
      </p>
      <div className="flex w-full flex-wrap gap-1">
        {WALL_CHOICES.map(([wall, name]) => (
          <PaperButton key={wall} picked={opening.wall === wall} onClick={() => onPatch({ wall })}>
            {name}
          </PaperButton>
        ))}
      </div>
      <label className="text-xs text-neutral-600">
        Цвят
        <span className="mt-1 flex items-center gap-1">
          {swatchesFor(opening.kind).map((swatch) => (
            <button
              key={swatch.color}
              type="button"
              title={swatch.name}
              aria-label={swatch.name}
              className="h-8 w-8 rounded border border-neutral-400"
              style={{ background: swatch.color, outline: color === swatch.color ? '2px solid #c2410c' : undefined }}
              onClick={() => onPatch({ color: swatch.color })}
            />
          ))}
          <input
            type="color"
            aria-label="Цвят — друг цвят"
            value={color}
            onChange={(event) => onPatch({ color: event.target.value })}
            className="h-8 w-10 cursor-pointer bg-transparent"
          />
        </span>
      </label>
      {openingSizes(room, opening, openingsIn(room), ['width', 'height', 'sill', 'start', 'end', 'depth']).map(({ label, value, change }) => (
        <label key={label} className="text-xs text-neutral-600">
          {label}
          <DraftNumber className="mt-1 h-8 w-28" inputMode="numeric" value={value} onCommit={(n) => onPatch(change(n))} />
        </label>
      ))}
      <PaperButton onClick={onRemove}>Изтрий</PaperButton>
    </div>
  )
}
