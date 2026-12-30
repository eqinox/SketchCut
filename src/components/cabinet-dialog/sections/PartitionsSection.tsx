import { ButtonChoice } from '@/components/ui/choice'
import { Hint } from '@/components/ui/texts'
import {
  centerSlidingPartition, defaultPartitionFaces, defaultPartitionOffsetMm, MAX_PARTITIONS, partitionMeasureLabel,
  partitionOriginCaption,
} from '@/lib/cabinets'
import { formatMm } from '@/lib/utils'
import { mmNum } from '@/components/cabinet-dialog/logic/mm'
import { partitionNeedsSide, type PartitionUi } from '@/components/cabinet-dialog/logic/partitions'
import { changeRow } from '@/components/cabinet-dialog/logic/rows'
import type { CabinetForm } from '@/components/cabinet-dialog/logic/use-cabinet-form'
import { FormSection, Help } from '@/components/cabinet-dialog/parts/FormSection'
import { AddButton, OffsetField } from '@/components/cabinet-dialog/parts/add-fields'
import { PartRow } from '@/components/ui/part-row'
import { WherePicker } from '@/components/cabinet-dialog/parts/Pickers'

/** Разделителни страници. */
export function PartitionsSection({ form }: { form: CabinetForm }) {
  const {
    bottles, partitions, danglingPartition, shelfBandsForColumn, setPendingAdd, params, isSlidingCabinet, innerW,
    remapZonesForNewPartition, setPartitions, partitionPlaceChoices, pendingAdd, canAddPartitionMiddle,
    partitionMiddleGaps, addMiddlePartition, setEvenPartitionError, applyPending, evenPartChoices,
    shelfStopForColumn, evenPartitionError, layout,
  } = form

  /** Pages measured from one that is gone are dropped first. */
  const dropDangling = () => {
    const kept = partitions.filter((_, index) => !partitionNeedsSide(partitions, index))
    if (kept.length !== partitions.length) setPartitions(kept)
    return kept
  }
  const addPartition = () => {
    if (partitions.length > 0) {
      if (dropDangling().length < MAX_PARTITIONS && partitionPlaceChoices.length > 0) setPendingAdd({ kind: 'partition-middle' })
      return
    }
    if (shelfBandsForColumn(0).length > 0) {
      setPendingAdd({ kind: 'partition-middle' })
      return
    }
    const center = centerSlidingPartition(params.width, params.thickness)
    const faces = isSlidingCabinet ? { fromFace: center.fromFace ?? 'right', toFace: center.toFace ?? 'right' } : defaultPartitionFaces('left')
    const offset = isSlidingCabinet ? center.offsetMm : defaultPartitionOffsetMm(innerW, params.thickness, 0)
    remapZonesForNewPartition(0)
    setPendingAdd(null)
    setPartitions([{ from: 'left', fromPartition: null, ...faces, offsetMm: String(offset), splitsPath: '' }])
  }
  const addInMiddle = () => {
    const kept = dropDangling()
    const first = partitionMiddleGaps[0]?.index ?? 0
    if (partitionPlaceChoices.length > 0 && (kept.length > 0 || shelfBandsForColumn(first).length > 0)) setPendingAdd({ kind: 'partition-middle' })
    else addMiddlePartition(first)
  }
  const addEven = () => {
    setEvenPartitionError(null)
    setPendingAdd(partitionMiddleGaps.length > 1 ? { kind: 'partition-even' } : { kind: 'partition-even', column: partitionMiddleGaps[0]?.index ?? 0 })
  }

  return (
    <FormSection
      defaultOpen={false}
      title="Разделителна страница"
      disabled={bottles}
      summary={partitions.length > 0 ? `${partitions.length} бр.` : 'няма'}
    >
      <Help>
        Вътрешна страница — сяда на дъното, не на пода. Ако вече има фиксиран рафт, пита се дали страницата да е в горната или в долната част. Тя стига до рафта и рафтът остава цял. Мери се от лявата/дясната страница на корпуса,
        от вече добавена страница, или по средата на отвора. „На равни части“ дели избраната страна на равни отвори: 3 равни са 2 страници. Ако в страната има фиксиран рафт, те стигат до него и рафтът остава цял. До 3 страници — 4 части.
      </Help>
      {partitions.map((part, i) => (
        <PartitionRow key={i} form={form} part={part} i={i} />
      ))}
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <AddButton disabled={partitions.length >= MAX_PARTITIONS && !danglingPartition} onClick={addPartition}>
          Добави разделителна страница
        </AddButton>
        <AddButton asking={pendingAdd?.kind === 'partition-middle'} disabled={!canAddPartitionMiddle} onClick={addInMiddle}>
          По средата
        </AddButton>
        <AddButton asking={pendingAdd?.kind === 'partition-even'} disabled={partitionMiddleGaps.length === 0} onClick={addEven}>
          На равни части
        </AddButton>
      </div>
      {pendingAdd?.kind === 'partition-middle' && (
        <WherePicker
          zones={partitionPlaceChoices.map((g) => ({
            id: g.id,
            label: g.label,
          }))}
          allowFull={false}
          hint={
            partitionPlaceChoices.some((choice) => choice.id.startsWith('part-above') || choice.id.startsWith('part-below'))
              ? 'Фиксираният рафт дели шкафа. Избери горната или долната част. Страницата стига до рафта и рафтът остава цял.'
              : 'Избери страната. „Отдолу до рафта“ слага страницата само под фиксирания рафт — тя не стига до горе на шкафа.'
          }
          onPick={applyPending}
          onCancel={() => setPendingAdd(null)}
        />
      )}
      {pendingAdd?.kind === 'partition-even' && pendingAdd.column == null && (
        <WherePicker
          zones={partitionMiddleGaps.map((g) => ({
            id: `part-even-side:${g.index}`,
            label: g.label,
          }))}
          allowFull={false}
          hint="Избери страната, която да се раздели на равни отвори."
          onPick={applyPending}
          onCancel={() => setPendingAdd(null)}
        />
      )}
      {pendingAdd?.kind === 'partition-even' && pendingAdd.column != null && (
        <WherePicker
          zones={evenPartChoices(pendingAdd.column).map((parts) => ({
            id: `part-even-count:${parts}`,
            label: `${parts} равни`,
          }))}
          allowFull={false}
          hint={
            evenPartChoices(pendingAdd.column).length === 0
              ? 'В тази страна няма място за равни части.'
              : shelfStopForColumn(pendingAdd.column)
                ? '3 равни слагат 2 страници под фиксирания рафт. Стигат до рафта и не продължават до плота. Рафтът остава цял.'
                : '3 равни слагат 2 страници с еднакъв отвор между тях. Страниците, които ограждат страната, си остават.'
          }
          onPick={applyPending}
          onCancel={() => setPendingAdd(null)}
        />
      )}
      {evenPartitionError && (
        <p className="mt-1 text-xs text-[var(--color-destructive)]">{evenPartitionError}</p>
      )}
      {layout.error &&
        (layout.partitions.length > 0 ||
          partitions.some((p) => p.stopsAtShelf != null || p.startsAtShelf != null)) && (
          <p className="mt-1 text-xs text-[var(--color-destructive)]">{layout.error}</p>
        )}
    </FormSection>
  )
}

const FACES = [
  ['left', 'Лява страна'],
  ['right', 'Дясна страна'],
] as const

/** On one line: „800 мм от лявата страница · под рафт 1“. */
const pageSummary = (part: PartitionUi) =>
  [
    part.from === 'middle' ? 'по средата' : `${formatMm(mmNum(part.offsetMm))} мм от ${partitionOriginCaption(part)}`,
    part.stopsAtShelf != null ? `под рафт ${part.stopsAtShelf + 1}` : '',
    part.startsAtShelf != null ? `над рафт ${part.startsAtShelf + 1}` : '',
  ].filter(Boolean).join(' · ')

/** One page: in which side it is and how it is measured. */
function PartitionRow({ form, part, i }: { form: CabinetForm; part: PartitionUi; i: number }) {
  const { partitions, setPartitions, removePartition, measuredPartitionOffset, centerPartitionInCurrentBay } = form
  const change = (next: Partial<PartitionUi> | ((row: PartitionUi) => PartitionUi)) => setPartitions((rows) => changeRow(rows, i, next))
  const measureFrom = (from: 'left' | 'right', fromPartition: number | null) =>
    change((row) => ({
      ...row,
      from,
      fromPartition,
      ...defaultPartitionFaces(from),
      offsetMm: measuredPartitionOffset(row),
      gapIndex: undefined,
    }))
  const free = part.from === 'middle' || part.stopsAtShelf != null || part.startsAtShelf != null
  return (
    <PartRow
      name={`Страница ${i + 1}`}
      summary={pageSummary(part)}
      removeLabel={`Премахни разделителна страница ${i + 1}`}
      onRemove={() => removePartition(i)}
    >
      <Hint>Мери от</Hint>
      <ButtonChoice<PartitionUi['from'] | number>
        className="gap-2"
        label="Мери от"
        again
        value={part.fromPartition ?? part.from}
        options={[
          ['left', 'Лява страница'],
          ...partitions.map((_, j) => [j, `Страница ${j + 1}`] as const).filter(([j]) => j !== i),
          ['right', 'Дясна страница'],
          ['middle', 'По средата'],
        ]}
        onPick={(place) => {
          if (typeof place === 'number') measureFrom('left', place)
          else if (place === 'middle') change((row) => centerPartitionInCurrentBay(i, row))
          else measureFrom(place, null)
        }}
      />
      {part.from !== 'middle' && part.fromPartition != null && (
        <ButtonChoice
          className="gap-2"
          label="Накъде"
          again
          value={part.from}
          options={[
            ['left', 'Надясно от нея'],
            ['right', 'Наляво от нея'],
          ]}
          onPick={(from) => change({ from, ...defaultPartitionFaces(from) })}
        />
      )}
      <Hint>От {partitionOriginCaption(part)}</Hint>
      {part.from !== 'middle' && (
        <>
          <ButtonChoice className="gap-2" label="От коя страна" again value={part.fromFace} options={FACES} onPick={(fromFace) => change({ fromFace })} />
          <Hint>До разделителната страница</Hint>
          <ButtonChoice className="gap-2" label="До коя страна" again value={part.toFace} options={FACES} onPick={(toFace) => change({ toFace })} />
          <OffsetField id={`part-off-${i}`} value={part.offsetMm} onChange={(offsetMm) => change({ offsetMm })} />
        </>
      )}
      <Hint>
        {partitionMeasureLabel({ ...part, offsetMm: mmNum(part.offsetMm) })}
        {free ? '.' : '. На 3D изгледа линията върви между тези две страни.'}
      </Hint>
    </PartRow>
  )
}
