import { Button } from '@/components/ui/button'
import { PickButton } from '@/components/ui/choice'
import { Hint } from '@/components/ui/texts'
import { columnLabel, defaultShelfFaces, fixedShelfMeasureLabel } from '@/lib/cabinets'
import { formatMm } from '@/lib/utils'
import {
  measuredFrom, openingsWithout, placesOfShelf, pressShelfPlace, type ShelfPlace, shelfOrigins, shelfPlaceFull, shelfPlaces,
  shelfWhere,
} from '@/components/cabinet-dialog/logic/fixed-shelf-places'
import { dropFixedShelf, type FixedShelfUi, isSpanShelf, isWholeSideShelf } from '@/components/cabinet-dialog/logic/fixed-shelves'
import { mmNum } from '@/components/cabinet-dialog/logic/mm'
import { shelfFromHint, shelfSummary } from '@/components/cabinet-dialog/logic/movable-shelves'
import { pagesWithoutShelf, shelfCutNote } from '@/components/cabinet-dialog/logic/partitions'
import { FULL_CABINET_LABEL } from '@/components/cabinet-dialog/logic/pending-add'
import { changeRow, withoutRow } from '@/components/cabinet-dialog/logic/rows'
import type { CabinetForm } from '@/components/cabinet-dialog/logic/use-cabinet-form'
import { FormSection, Help } from '@/components/cabinet-dialog/parts/FormSection'
import { AddButton } from '@/components/cabinet-dialog/parts/add-fields'
import { PartRow } from '@/components/ui/part-row'
import { ShelfMeasureFields } from '@/components/cabinet-dialog/parts/ShelfMeasureFields'

/** Фиксирани рафтове. */
export function FixedShelvesSection({ form }: { form: CabinetForm }) {
  const {
    layout, fixedShelves, bottles, shelfInsetValue, shelfFromPartition, shelfCutDepth, pendingAdd, setPendingAdd,
    addFixedShelf, innerH,
  } = form
  const places = shelfPlaces(layout, innerH)
  const asksWhere = places.length > 1
  const canAddShelf = places.some((place) => !shelfPlaceFull(place, fixedShelves, layout.columns))
  const asked = pendingAdd?.kind === 'fixed-shelf' ? pendingAdd : null
  const add = (middle: boolean) => (asksWhere ? setPendingAdd({ kind: 'fixed-shelf', middle }) : addFixedShelf(places, middle))
  return (
    <FormSection defaultOpen={false}
      title="Фиксиран рафт"
      disabled={bottles}
      summary={fixedShelves.length > 0 ? `${fixedShelves.length} бр.` : 'няма'}
    >
      <Help>
        Хваща се с винтове 5×60 през страниците и разделя частта. Дълбочината е същата като на
        подвижните рафтове — с {shelfInsetValue} мм по-плитък от{' '}
        {shelfFromPartition ? 'вътрешната страница' : 'страницата'} ({formatMm(shelfCutDepth)} мм). До 2
        рафта на част. Мери се от дъното, от плота или от вече добавен рафт. „По средата“ слага равни празнини
        над и под него. Което е сложено първо, остава цяло: рафт, добавен след страница, се реже около нея.
        {asksWhere
          ? ' Натисни няколко съседни страни, например 1.1 и 1.2, и един рафт минава през всичките: страницата между тях остава само под него, а отгоре става една обща страна.'
          : ''}
      </Help>
      {fixedShelves.map((shelf, i) => (
        <FixedShelfRow key={i} form={form} shelf={shelf} i={i} />
      ))}
      <div className="mt-2 flex flex-wrap gap-2">
        <AddButton asking={!!asked && !asked.middle} disabled={!canAddShelf} onClick={() => add(false)}>
          Добави фиксиран рафт
        </AddButton>
        <AddButton asking={asked?.middle === true} disabled={!canAddShelf} onClick={() => add(true)}>
          По средата
        </AddButton>
      </div>
      {asked && asksWhere && (
        <NewShelfPlace form={form} places={places} middle={asked.middle === true} picked={places.filter((place) => asked.places?.includes(place.id))} />
      )}
      {layout.error && (layout.shelves.length > 0 || fixedShelves.length > 0) && (
        <p className="mt-1 text-xs text-[var(--color-destructive)]">{layout.error}</p>
      )}
    </FormSection>
  )
}

/** „В коя страна?“ for a new shelf: one side, or several beside each other, and then the shelf goes in. */
function NewShelfPlace({ form, places, picked, middle }: { form: CabinetForm; places: ShelfPlace[]; picked: ShelfPlace[]; middle: boolean }) {
  const { layout, fixedShelves, setPendingAdd, newFixedShelf, addFixedShelf } = form
  const error = picked.length > 0 ? newFixedShelf(picked, middle).error : null
  return (
    <div className="mt-2 rounded-md border border-[var(--color-border)] p-2">
      <p className="text-xs font-medium">В коя страна? Може няколко една до друга.</p>
      <ShelfPlaceButtons
        className="mt-1"
        places={places}
        picked={picked}
        taken={(place) => shelfPlaceFull(place, fixedShelves, layout.columns)}
        onPick={(next) => setPendingAdd({ kind: 'fixed-shelf', middle, places: next.map((place) => place.id) })}
      />
      {picked.length > 1 && !error && (
        <Hint className="mt-1">Един рафт през {picked.length} страни. Страницата между тях остава само под него.</Hint>
      )}
      {middle && <Hint className="mt-1">Рафтът застава по средата — еднакви празнини над и под него.</Hint>}
      {error && <p className="mt-1 text-xs text-[var(--color-destructive)]">{error}</p>}
      <div className="mt-2 flex flex-wrap gap-2">
        <Button type="button" size="sm" disabled={picked.length === 0 || !!error} onClick={() => addFixedShelf(picked, middle)}>
          Сложи рафта
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => setPendingAdd(null)}>
          Отказ
        </Button>
      </div>
    </div>
  )
}

/** The sides as buttons. Pressing one beside a picked one joins the two. */
function ShelfPlaceButtons({
  places,
  picked,
  taken,
  onPick,
  className = '',
}: {
  places: ShelfPlace[]
  picked: ShelfPlace[]
  /** No room for another shelf there. */
  taken: (place: ShelfPlace) => boolean
  onPick: (places: ShelfPlace[]) => void
  className?: string
}) {
  return (
    <div className={`${className} flex flex-wrap gap-2`}>
      {places.map((place) => {
        const on = picked.some((one) => one.id === place.id)
        return (
          <PickButton key={place.id} picked={on} disabled={!on && taken(place)} onClick={() => onPick(pressShelfPlace(picked, place))}>
            {place.label}
          </PickButton>
        )
      })}
    </div>
  )
}

/** One fixed shelf: in which side it is and how it is measured. */
function FixedShelfRow({ form, shelf, i }: { form: CabinetForm; shelf: FixedShelfUi; i: number }) {
  const { layout, commitFixedShelves, fixedShelves, setPartitions, topOriginLabel, topBoardCaption, setFixedShelves, innerH } = form
  const { columns } = layout
  const nameOf = (column: number) => columnLabel(column, columns.length, columns[column]?.path)
  const place = shelfPlaceName(shelf, nameOf)
  const cutNote = shelfCutNote(i, layout)
  const places = shelfPlaces(openingsWithout(layout, i), innerH)
  const picked = placesOfShelf(shelf, places)
  const move = (next: ShelfPlace[]) => {
    if (next.length === 0) return
    commitFixedShelves(changeRow(fixedShelves, i, { bayPath: undefined, opening: undefined, spanPaths: undefined, ...shelfWhere(next) }))
  }
  const origins = shelfOrigins(layout, fixedShelves, i, picked, innerH)
  const { over, under } = origins
  // „Отгоре“ and „отдолу“ of an opening between shelves are those shelves, so they are called by name.
  const edge = shelf.from === 'top' ? over : shelf.from === 'bottom' ? under : undefined
  const isEdge = edge != null && !fixedShelves[edge]!.bayPath && (isWholeSideShelf(fixedShelves[edge]!) || edge < i)
  const shown = shelf.fromShelf == null && isEdge ? { ...shelf, fromShelf: edge } : shelf
  const yOf = (index: number) => layout.shelves.find((one) => one.specIndex === index)?.yBottom ?? 0
  const change = (next: Partial<FixedShelfUi>) => setFixedShelves((rows) => changeRow(rows, i, next))
  return (
    <PartRow
      name={`Рафт ${i + 1}${columns.length > 1 || !isWholeSideShelf(shelf) ? ` · ${place}` : ''}`}
      summary={shelfSummary(shown, topBoardCaption, 'дъното')}
      removeLabel={`Премахни фиксиран рафт ${i + 1}`}
      onRemove={() => {
        commitFixedShelves(dropFixedShelf(fixedShelves, i))
        setPartitions((rows) => pagesWithoutShelf(rows, i))
      }}
    >
      {places.length > 1 && (
        <>
          <Hint>В коя страна (може няколко една до друга)</Hint>
          <ShelfPlaceButtons places={places} picked={picked} taken={(one) => shelfPlaceFull(one, withoutRow(fixedShelves, i), columns)} onPick={move} />
          {picked.length > 1 && <Hint>Един рафт. Страницата между тези страни остава само под него.</Hint>}
        </>
      )}
      {cutNote && <Hint>{cutNote}</Hint>}
      <ShelfMeasureFields
        {...shown}
        topLabel={topOriginLabel}
        otherShelves={[
          ...(over != null ? [{ index: over, label: `Рафт ${over + 1} · над него`, only: 'top' as const }] : []),
          ...(under != null ? [{ index: under, label: `Рафт ${under + 1} · под него`, only: 'bottom' as const }] : []),
          ...origins.others.map((index) => ({ index, label: `Рафт ${index + 1}`, first: yOf(index) > yOf(i) ? ('top' as const) : ('bottom' as const) })),
        ]}
        noBottom={under != null}
        noTop={over != null}
        originHint={shelfFromHint(shown, topBoardCaption, 'дъното')}
        measureHint={`${fixedShelfMeasureLabel({ ...shown, offsetMm: mmNum(shelf.offsetMm) }, topBoardCaption, 'дъното')}. Линията е на 3D изгледа.`}
        offsetId={`fixed-off-${i}`}
        onMeasureFrom={({ from, fromShelf }) => change({ from, fromShelf, offsetMm: measuredFrom(layout, shelf, i, origins, { from, fromShelf }), ...defaultShelfFaces(from) })}
        onChange={change}
      />
    </PartRow>
  )
}

function shelfPlaceName(shelf: FixedShelfUi, nameOf: (column: number) => string) {
  if (isSpanShelf(shelf)) return `Страна ${shelf.spanPaths?.join(' и ')}`
  if (shelf.bayPath) return `Страна ${shelf.bayPath}${shelf.opening === 'top' ? ' горе' : shelf.opening === 'bottom' ? ' долу' : ''}`
  return shelf.columnIndex == null ? FULL_CABINET_LABEL : nameOf(shelf.columnIndex)
}
