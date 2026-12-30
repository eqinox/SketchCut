import { DraftNumber } from '@/components/DraftNumber'
import { ButtonChoice } from '@/components/ui/choice'
import { Label } from '@/components/ui/label'
import { Hint } from '@/components/ui/texts'
import {
  clothesRailShelfKeepout, evenShelfGap, formatEur, MAX_SHELVES, middleShelfClearances, MIN_CLOTHES_RAIL_TO_SHELF_MM,
  movableShelfMeasureLabel, SHELF_PINS_PER_SHELF,
} from '@/lib/cabinets'
import { shortName } from '@/lib/cabinets/compartment-tags'
import { SHELF_PIN_COLORS } from '@/lib/cabinets/shelf-pins'
import { formatMm } from '@/lib/utils'
import { mmNum } from '@/components/cabinet-dialog/logic/mm'
import {
  displayedMovable, dropMovableShelf, middleClearanceHint, type MovableShelfUi, rowsToSpecs, shelfFromHint, shelfOriginChoice,
  shelfSummary,
} from '@/components/cabinet-dialog/logic/movable-shelves'
import { heightPartCaption } from '@/components/cabinet-dialog/logic/pending-add'
import { changeRow } from '@/components/cabinet-dialog/logic/rows'
import type { CabinetForm } from '@/components/cabinet-dialog/logic/use-cabinet-form'
import { zoneOf } from '@/components/cabinet-dialog/logic/zones'
import { FormSection, Help } from '@/components/cabinet-dialog/parts/FormSection'
import { AddButton } from '@/components/cabinet-dialog/parts/add-fields'
import { PartRow } from '@/components/ui/part-row'
import { WherePicker } from '@/components/cabinet-dialog/parts/Pickers'
import { MiddleGapNote, ShelfMeasureFields } from '@/components/cabinet-dialog/parts/ShelfMeasureFields'

type Zone = CabinetForm['layout']['zones'][number]
type Clearances = ReturnType<typeof middleShelfClearances>

/** Подвижни рафтове, for the whole cabinet or in each opening. */
export function MovableShelvesSection({ form }: { form: CabinetForm }) {
  const {
    innerH, shelfCount, params, bottles, counts, shelfFrontInset, setShelfFrontInset, shelfFromPartition,
    shelfCutDepth, shelfInsetValue, hasSplit, movableShelves, layout, setMovableShelves, setShelfCount,
    topBoardCaption, zoneUi, patchZone, pendingAdd, startAdd, showCabinetPinParts,
    cabinetPlaceablePinOpenings, cabinetPinOpenings, cabinetPinSplitKind, pinSplitZoneIds, middleBetweenExtras,
    pinGapZoneExtras, applyPending, setPendingAdd, settings, shelfPinColorId, setShelfPinColorId,
  } = form
  const shelfGap = evenShelfGap(innerH, shelfCount, params.thickness)
  const full = counts.shelfCount >= MAX_SHELVES * Math.max(1, layout.zones.length)
  const pins = `${counts.shelfCount * SHELF_PINS_PER_SHELF} рафтоносача · ${formatEur(settings.hardware.shelfPinEur)}/бр.`
  return (
    <FormSection
      defaultOpen={false}
      title="Рафтове"
      disabled={bottles}
      summary={counts.shelfCount > 0 ? `${counts.shelfCount} бр.` : 'няма'}
    >
      <div className="mt-1 max-w-[14rem]">
        <Label htmlFor="shelf-front-inset">По-плитки от страниците (мм)</Label>
        <DraftNumber id="shelf-front-inset" inputMode="numeric" value={shelfFrontInset} onCommit={(n) => setShelfFrontInset(String(n))} />
      </div>
      <Hint className="mt-1">
        {shelfFromPartition
          ? `От вътрешната страница, която е по-плитка заради релсата. Рафтът е ${formatMm(shelfCutDepth)} мм.`
          : `Рафтът е ${formatMm(shelfCutDepth)} мм — с ${formatMm(shelfInsetValue)} мм по-къс от страницата и стига дозад.`}
      </Hint>
      <Help>
        Подвижни рафтове с рафтоносачи. Мери се от дъното, от плота, от вече добавен рафт, или по
        средата на отвора. Следващият тръгва от последния. Над лоста трябва да има поне{' '}
        {MIN_CLOTHES_RAIL_TO_SHELF_MM} мм.
      </Help>
      {!hasSplit && (
        <ShelfRows
          form={form}
          zone={layout.zones[0]}
          shelves={movableShelves}
          count={shelfCount}
          innerH={innerH}
          closed={{ closedBottom: false, closedTop: false }}
          above={topBoardCaption}
          below="дъното"
          onChange={(rows) => {
            setMovableShelves(rows)
            setShelfCount(rows.length)
          }}
        />
      )}
      {hasSplit &&
        layout.zones.map((zone) => {
          const { movableShelves: shelves, shelfCount: count } = zoneOf(zoneUi, zone.id)
          return (
            <ShelfRows
              key={zone.id}
              form={form}
              zone={zone}
              named
              shelves={shelves}
              count={count}
              innerH={zone.innerH}
              closed={{ closedBottom: !zone.isFirst, closedTop: !zone.isLast }}
              above={zone.isLast ? topBoardCaption : 'горния рафт'}
              below={zone.isFirst ? 'дъното' : 'долния рафт'}
              onChange={(rows) => patchZone(zone.id, { movableShelves: rows, shelfCount: rows.length })}
            />
          )
        })}
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <AddButton asking={pendingAdd?.kind === 'shelf' && !pendingAdd.middle} disabled={full} onClick={() => startAdd({ kind: 'shelf' })}>
          Добави рафт
        </AddButton>
        <AddButton asking={pendingAdd?.kind === 'shelf' && !!pendingAdd.middle} disabled={full} onClick={() => startAdd({ kind: 'shelf', middle: true })}>
          По средата
        </AddButton>
      </div>
      {pendingAdd?.kind === 'shelf' && (hasSplit || showCabinetPinParts) && (
        <WherePicker
          zones={
            showCabinetPinParts
              ? cabinetPlaceablePinOpenings.map((o) => ({
                  id: `pin-gap:${o.index}`,
                  label: heightPartCaption(o, cabinetPinOpenings.length, cabinetPinSplitKind),
                }))
              : layout.zones.filter((zone) => !pinSplitZoneIds.has(zone.id))
          }
          extras={hasSplit ? [...middleBetweenExtras, ...pinGapZoneExtras] : undefined}
          allowFull={hasSplit && !showCabinetPinParts}
          hint={
            showCabinetPinParts
              ? cabinetPinSplitKind.hasRail && !cabinetPinSplitKind.hasShelf
                ? `Лостът дели шкафа. Рафт над лоста е поне ${MIN_CLOTHES_RAIL_TO_SHELF_MM} мм над него.`
                : 'Рафтът или лостът делят шкафа. Избери в коя част да е новият рафт.'
              : pinGapZoneExtras.length > 0
                ? cabinetPinSplitKind.hasRail
                  ? `Лостът или рафтът делят частта. Над лоста трябва да има поне ${MIN_CLOTHES_RAIL_TO_SHELF_MM} мм.`
                  : 'Рафт на точно разстояние дели частта — избери над или под него.'
                : middleBetweenExtras.length > 0
                  ? '„Между долната и горната“ слага рафта над фиксирания, в отвора до горния рафт.'
                  : undefined
          }
          onPick={applyPending}
          onCancel={() => setPendingAdd(null)}
        />
      )}
      <Hint className="mt-1">
        {counts.shelfCount === 0
          ? 'Без подвижен рафт'
          : hasSplit
            ? pins
            : `${movableShelves.length > 0 ? '' : `Разстояние между рафтовете: ${formatMm(shelfGap)} мм · `}${pins} · дълбочина ${formatMm(shelfCutDepth)} мм`}
      </Hint>
      {counts.shelfCount > 0 && (
        <div className="mt-2">
          <p className="text-sm">Цвят на рафтоносачите</p>
          <ButtonChoice
            className="mt-1 gap-2"
            label="Цвят на рафтоносачите"
            value={shelfPinColorId}
            options={SHELF_PIN_COLORS.map((color) => [
              color.id,
              <>
                <span className="h-3 w-3 rounded-full border border-black/30" style={{ background: color.hex }} aria-hidden />
                {color.label}
              </>,
            ])}
            onPick={setShelfPinColorId}
          />
        </div>
      )}
    </FormSection>
  )
}

/** The shelves of one opening; `named` when the cabinet has more than one. */
function ShelfRows({
  form,
  zone,
  named = false,
  shelves,
  count,
  innerH,
  closed,
  above,
  below,
  onChange,
}: {
  form: CabinetForm
  zone: Zone | undefined
  named?: boolean
  shelves: MovableShelfUi[]
  count: number
  innerH: number
  closed: { closedBottom: boolean; closedTop: boolean }
  /** What is over and under the opening, in words. */
  above: string
  below: string
  onChange: (rows: MovableShelfUi[]) => void
}) {
  const { params, topOriginLabel } = form
  const rows = displayedMovable(shelves, count, innerH, params.thickness)
  const keepout = (zone?.rails ?? []).map((rail) => clothesRailShelfKeepout(rail.yTop - (zone?.y0 ?? 0)))
  const clearances = middleShelfClearances(rowsToSpecs(rows), innerH, params.thickness, closed, keepout)
  const place = named && zone ? zone.label : ''
  return (
    <>
      {!place && <MiddleGapNote clearances={clearances} />}
      {rows.map((shelf, i) => (
        <PartRow
          key={i}
          name={`Рафт ${i + 1}${place && ` · ${shortName(place)}`}`}
          summary={[shelfSummary(shelf, above, below), middleClearanceHint(shelf.from, shelf.gapIndex, clearances)].filter(Boolean).join(' · ')}
          removeLabel={`Премахни рафт ${i + 1}${place && ` от ${place}`}`}
          onRemove={() => onChange(dropMovableShelf(rows, i))}
        >
          <ShelfMeasureFields
            {...shelf}
            otherShelves={rows.map((_, j) => ({ index: j, label: `Рафт ${j + 1}` })).filter((choice) => choice.index !== i)}
            topLabel={topOriginLabel}
            {...shelfWords(shelf, zone?.movable[i], clearances, above, below, place)}
            offsetId={place ? `pin-off-${zone?.id}-${i}` : `pin-off-${i}`}
            onMeasureFrom={(choice) => onChange(changeRow(rows, i, (row) => shelfOriginChoice(row, choice)))}
            onChange={(change) => onChange(changeRow(rows, i, change))}
          />
        </PartRow>
      ))}
    </>
  )
}

/** Where the shelf is measured from, and the size that comes out. */
function shelfWords(shelf: MovableShelfUi, placed: Zone['movable'][number] | undefined, clearances: Clearances, above: string, below: string, place: string) {
  const middle = shelf.from === 'middle'
  const gap = middleClearanceHint(shelf.from, shelf.gapIndex, clearances)
  const spec = placed ?? { from: shelf.from, fromFace: shelf.fromFace, toFace: shelf.toFace, offsetMm: mmNum(shelf.offsetMm), fromShelf: shelf.fromShelf }
  return {
    originHint: !middle
      ? `${shelfFromHint(shelf, above, below)}${place && ` · ${place}`}`
      : gap
        ? `По средата · ${gap}`
        : `По средата на отвора между рафтовете${place ? ` · ${place}` : ' — равни празнини над и под рафта'}`,
    measureHint: `${movableShelfMeasureLabel(spec, above, below)}${middle ? (gap ? ` · ${gap}` : '') : '. Линията е на 3D изгледа.'}`,
  }
}
