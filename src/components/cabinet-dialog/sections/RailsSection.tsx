import { DraftNumber } from '@/components/DraftNumber'
import { Button } from '@/components/ui/button'
import { ButtonChoice } from '@/components/ui/choice'
import { Label } from '@/components/ui/label'
import { Hint } from '@/components/ui/texts'
import {
  clothesRailLengthMm, clothesRailMeasureLabel, DEFAULT_CLOTHES_RAIL_FROM_TOP_MM, formatEur, MAX_CLOTHES_RAILS,
  MIN_CLOTHES_RAIL_TO_SHELF_MM,
} from '@/lib/cabinets'
import { shortName } from '@/lib/cabinets/compartment-tags'
import { formatMm } from '@/lib/utils'
import { mmNum } from '@/components/cabinet-dialog/logic/mm'
import { type ClothesRailUi, newMiddleRail, railOriginCaptions, railToGroundNote } from '@/components/cabinet-dialog/logic/rails'
import { changeRow, withoutRow } from '@/components/cabinet-dialog/logic/rows'
import type { CabinetForm } from '@/components/cabinet-dialog/logic/use-cabinet-form'
import { zoneOf } from '@/components/cabinet-dialog/logic/zones'
import { FormSection, Help } from '@/components/cabinet-dialog/parts/FormSection'
import { AddButton } from '@/components/cabinet-dialog/parts/add-fields'
import { PartRow } from '@/components/ui/part-row'
import { WherePicker } from '@/components/cabinet-dialog/parts/Pickers'

/** Лостове за дрехи, for the whole cabinet or in each opening. */
export function RailsSection({ form }: { form: CabinetForm }) {
  const {
    bottles, counts, hasSplit, clothesRails, setClothesRails, layout, zoneUi,
    patchZone, pendingAdd, startAdd, setPendingAdd, setZoneUi, applyPending, showCabinetRailParts,
    cabinetRailOpenings, railSplitZoneIds, railGapZoneExtras, params, settings,
  } = form
  const full = counts.clothesRailCount >= MAX_CLOTHES_RAILS * Math.max(1, layout.zones.length)
  const removeAll = () => {
    setPendingAdd(null)
    setClothesRails([])
    setZoneUi((zones) => Object.fromEntries(Object.keys(zones).map((id) => [id, { ...zoneOf(zones, id), clothesRails: [], hasClothesRail: false }])))
  }
  return (
    <FormSection
      defaultOpen={false}
      title="Лост за дрехи"
      disabled={bottles}
      summary={counts.clothesRailCount > 0 ? `${counts.clothesRailCount} бр.` : 'няма'}
    >
      <Help>
        Между страниците. Отгоре обикновено 48 мм от плоскостта над отвора — плот или рафт, не винаги
        плотът на шкафа. „2 лоста на еднакво разстояние“ слага два лоста: разстоянието между тях е колкото
        от долния до пода. Лостът дели отвора: можеш да сложиш рафтове над него, поне{' '}
        {MIN_CLOTHES_RAIL_TO_SHELF_MM} мм над лоста.
      </Help>
      {!hasSplit && <RailRows form={form} zone={layout.zones[0]} rails={clothesRails} onChange={setClothesRails} />}
      {hasSplit &&
        layout.zones.map((zone) => (
          <RailRows
            key={zone.id}
            form={form}
            zone={zone}
            named
            rails={zoneOf(zoneUi, zone.id).clothesRails}
            onChange={(rails) => patchZone(zone.id, { clothesRails: rails, hasClothesRail: rails.length > 0 })}
          />
        ))}
      <div className="mt-2 flex flex-wrap gap-2">
        <AddButton asking={pendingAdd?.kind === 'rail' && !pendingAdd.middle} disabled={full} onClick={() => startAdd({ kind: 'rail' })}>
          Добави лост
        </AddButton>
        <AddButton asking={pendingAdd?.kind === 'rail' && !!pendingAdd.middle} disabled={full} onClick={() => startAdd({ kind: 'rail', middle: true })}>
          По средата
        </AddButton>
        <AddButton asking={pendingAdd?.kind === 'rail-even'} onClick={() => startAdd({ kind: 'rail-even' })}>
          2 лоста на еднакво разстояние
        </AddButton>
        {counts.clothesRailCount > 0 && (
          <Button type="button" size="sm" variant="outline" onClick={removeAll}>
            Без
          </Button>
        )}
      </div>
      {pendingAdd?.kind === 'rail-even' && hasSplit && (
        <WherePicker
          zones={layout.zones}
          allowFull
          hint="Долният лост се слага така, че от него до земята е колкото между двата лоста. Цокълът и дъното влизат. В част над рафт се мери до дъното на частта."
          onPick={applyPending}
          onCancel={() => setPendingAdd(null)}
        />
      )}
      {pendingAdd?.kind === 'rail' && (hasSplit || showCabinetRailParts) && (
        <WherePicker
          zones={
            showCabinetRailParts
              ? cabinetRailOpenings.map((o) => ({
                  id: `rail-gap:${o.index}`,
                  label: o.label,
                }))
              : layout.zones.filter((z) => !railSplitZoneIds.has(z.id))
          }
          extras={hasSplit ? railGapZoneExtras : undefined}
          allowFull={hasSplit}
          hint={
            railGapZoneExtras.length > 0 || showCabinetRailParts
              ? 'Рафтовете и лостът делят отвора. Избери под, над или между тях — „отгоре“ се мери от плоскостта над тази част.'
              : undefined
          }
          onPick={applyPending}
          onCancel={() => setPendingAdd(null)}
        />
      )}
      <Hint className="mt-1">
        {counts.clothesRailCount === 0
          ? 'Без лост.'
          : `${counts.clothesRailCount === 1 ? 'Лост' : `${counts.clothesRailCount} лоста`} ${clothesRailLengthMm(params.width, params.thickness)} мм между страниците · ${formatEur(settings.hardware.clothesRailEurPerM)}/м.`}
      </Hint>
    </FormSection>
  )
}

/** The rails of one opening; `named` when the cabinet has more than one. */
function RailRows({
  form,
  zone,
  named = false,
  rails,
  onChange,
}: {
  form: CabinetForm
  zone: CabinetForm['layout']['zones'][number] | undefined
  named?: boolean
  rails: ClothesRailUi[]
  onChange: (rails: ClothesRailUi[]) => void
}) {
  const { topBoardCaption, floorDropMm } = form
  const place = named && zone ? zone.label : ''
  /** From the bottom, from the top or in the middle; one that was in the middle gets the usual distance. */
  const measureFrom = (i: number, from: ClothesRailUi['from']) =>
    onChange(
      changeRow(rails, i, (row) =>
        from === 'middle'
          ? newMiddleRail(row.gapIndex)
          : {
              from,
              offsetMm: row.from === 'middle' ? String(DEFAULT_CLOTHES_RAIL_FROM_TOP_MM) : row.offsetMm,
              ...(row.gapIndex != null ? { gapIndex: row.gapIndex } : {}),
            },
      ),
    )
  const measured = (rail: ClothesRailUi, i: number) => {
    const caption = railOriginCaptions(zone, i, topBoardCaption)
    const placed = zone?.rails[i]
    const others = withoutRow(zone?.rails ?? [], i).map((other) => other.yTop)
    const ground = rail.from === 'bottom' && placed && (zone?.y0 ?? 0) <= 0.5 ? railToGroundNote(placed.yTop, others, floorDropMm) : ''
    const label = clothesRailMeasureLabel({ from: rail.from, offsetMm: mmNum(rail.offsetMm) }, caption.top, caption.bottom)
    return `${label}${rail.from === 'middle' ? '.' : '. Линията е на 3D изгледа.'}${ground}`
  }
  return rails.map((rail, i) => {
    const id = place ? `rail-off-${zone?.id}-${i}` : `rail-off-${i}`
    return (
      <PartRow
        key={i}
        name={`Лост ${i + 1}${place && ` · ${shortName(place)}`}`}
        summary={rail.from === 'middle' ? 'по средата' : `${formatMm(mmNum(rail.offsetMm))} мм ${rail.from === 'top' ? 'отгоре' : 'отдолу'}`}
        removeLabel={`Премахни лост ${i + 1}${place && ` от ${place}`}`}
        onRemove={() => onChange(withoutRow(rails, i))}
      >
        <ButtonChoice
          className="gap-2"
          label="Мери от"
          value={rail.from}
          options={[
            ['bottom', 'Отдолу'],
            ['top', 'Отгоре'],
            ['middle', 'По средата'],
          ]}
          onPick={(from) => measureFrom(i, from)}
        />
        {rail.from !== 'middle' && (
          <div>
            <Label htmlFor={id} className="text-xs">
              Размер (мм)
            </Label>
            <DraftNumber id={id} value={rail.offsetMm} onCommit={(n) => onChange(changeRow(rails, i, { offsetMm: String(n) }))} />
          </div>
        )}
        <Hint>{measured(rail, i)}</Hint>
      </PartRow>
    )
  })
}
