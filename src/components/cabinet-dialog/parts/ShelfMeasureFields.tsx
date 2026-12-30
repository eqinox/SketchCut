import { ButtonChoice } from '@/components/ui/choice'
import { Hint } from '@/components/ui/texts'
import type { PanelFace } from '@/lib/cabinets'
import { formatMm } from '@/lib/utils'
import { shelfDistanceName } from '@/components/cabinet-dialog/logic/movable-shelves'
import { OffsetField } from '@/components/cabinet-dialog/parts/add-fields'

type From = 'bottom' | 'top' | 'middle'

const FACES = [
  ['bottom', 'Долна страна'],
  ['top', 'Горна страна'],
] as const

export function MiddleGapNote({ clearances }: { clearances: { gapIndex: number; count: number; gapMm: number }[] }) {
  const shown = clearances.filter((c) => c.gapMm > 0.05)
  if (shown.length === 0) return null
  const same = shown.every((c) => Math.abs(c.gapMm - shown[0].gapMm) < 0.05)
  const lines = same ? [{ gapMm: shown[0].gapMm, count: shown.reduce((n, c) => n + c.count, 0) }] : shown
  return (
    <>
      {lines.map((c, i) => (
        <p key={i} className="mt-2 text-sm">
          Равни разстояния: <span className="font-medium tabular-nums">{formatMm(c.gapMm)} мм</span>
          {c.count === 1 ? ' отгоре и отдолу' : ' над, между и под рафтовете'}
        </p>
      ))}
    </>
  )
}

/** Where a shelf is measured from, from which side to which side, and the size. */
export function ShelfMeasureFields({
  from,
  fromFace,
  toFace,
  offsetMm,
  fromShelf = null,
  otherShelves,
  noBottom = false,
  noTop = false,
  originHint,
  measureHint,
  offsetId,
  topLabel,
  onMeasureFrom,
  onChange,
}: {
  from: From
  fromFace: PanelFace
  toFace: PanelFace
  offsetMm: string
  fromShelf?: number | null
  /** `only`: it is right over (`top`) or right under, so there is one way from it. `first`: the way tried first. */
  otherShelves: { index: number; label: string; only?: 'top' | 'bottom'; first?: 'top' | 'bottom' }[]
  /** The bottom or the top is behind another shelf: not offered. */
  noBottom?: boolean
  noTop?: boolean
  originHint: string
  measureHint: string
  offsetId: string
  topLabel: string
  onMeasureFrom: (next: { from: From; fromShelf: number | null }) => void
  onChange: (change: { fromFace?: PanelFace; toFace?: PanelFace; offsetMm?: string }) => void
}) {
  const middle = from === 'middle'
  const way = (index: number) => otherShelves.find((shelf) => shelf.index === index)
  const options: [From | number, string][] = [
    ...(noBottom && !(from === 'bottom' && fromShelf == null) ? [] : [['bottom', 'Дъно'] as [From, string]]),
    ...otherShelves.map((shelf): [number, string] => [shelf.index, shelf.label]),
    ...(noTop && !(from === 'top' && fromShelf == null) ? [] : [['top', topLabel] as [From, string]]),
    ['middle', 'По средата'],
  ]
  const caption = middle
    ? 'средата на отвора'
    : fromShelf != null
      ? `рафт ${fromShelf + 1} (${from === 'bottom' ? 'нагоре' : 'надолу'})`
      : shelfDistanceName(from, null, 'Дъно', topLabel)
  return (
    <>
      <Hint>Мери от</Hint>
      <ButtonChoice<From | number>
        className="gap-2"
        label="Мери от"
        again
        value={middle ? from : (fromShelf ?? from)}
        options={options}
        onPick={(place) => onMeasureFrom(typeof place === 'number' ? { from: way(place)?.only ?? way(place)?.first ?? 'bottom', fromShelf: place } : { from: place, fromShelf: null })}
      />
      {fromShelf != null && !middle && !way(fromShelf)?.only && (
        <ButtonChoice
          className="gap-2"
          label="Накъде"
          again
          value={from}
          options={[
            ['bottom', 'Нагоре от него'],
            ['top', 'Надолу от него'],
          ]}
          onPick={(next) => onMeasureFrom({ from: next, fromShelf })}
        />
      )}
      <Hint>От {caption}</Hint>
      {middle && originHint ? <Hint>{originHint}</Hint> : null}
      {!middle && (
        <>
          <ButtonChoice className="gap-2" label="От коя страна" again value={fromFace} options={FACES} onPick={(face) => onChange({ fromFace: face })} />
          <Hint>До рафта</Hint>
          <ButtonChoice className="gap-2" label="До коя страна на рафта" again value={toFace} options={FACES} onPick={(face) => onChange({ toFace: face })} />
          <OffsetField id={offsetId} value={offsetMm} onChange={(value) => onChange({ offsetMm: value })} />
        </>
      )}
      <Hint>{measureHint}</Hint>
    </>
  )
}
