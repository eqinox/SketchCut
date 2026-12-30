import { DraftNumber } from '@/components/DraftNumber'
import { ButtonChoice } from '@/components/ui/choice'
import { Hint } from '@/components/ui/texts'
import { type AttachedCabinet, attachmentTouchesHost, isCombinationType, spanDoorCountOf } from '@/lib/cabinets/compose'
import { isRoomMadeType } from '@/lib/cabinets/dishwasher'
import type { CabinetForm } from '@/components/cabinet-dialog/logic/use-cabinet-form'
import { Help } from '@/components/cabinet-dialog/parts/FormSection'
import { PartRow } from '@/components/ui/part-row'
import { PartRows } from '@/components/ui/part-rows'

const PLACES = [
  ['left', 'Отляво'],
  ['right', 'Отдясно'],
  ['above', 'Отгоре'],
  ['below', 'Отдолу'],
] as const

/** Joining other cabinets of the project to this one, with doors over both. */
export function JoinSection({ form }: { form: CabinetForm }) {
  const { projectCabinets, editing, lockedCabinetIds, attached, attachedGuests, setAttached } = form
  const others = projectCabinets.filter(
    ({ id, typeId }) => id !== editing?.id && !isCombinationType(typeId) && !isRoomMadeType(typeId) && !lockedCabinetIds.includes(id),
  )
  const free = others.filter(({ id }) => !attached.some((row) => row.cabinetId === id))
  const change = (cabinetId: string, next: Partial<AttachedCabinet>) =>
    setAttached((rows) => rows.map((row) => (row.cabinetId === cabinetId ? { ...row, ...next } : row)))
  const setSpanDoors = (cabinetId: string, count: number) => change(cabinetId, { spanDoor: count > 0, spanDoorCount: count })
  return (
    <div id="cabinet-join" className="rounded-md border border-[var(--color-border)] px-3 py-2">
      <p className="text-sm font-medium">Шкафове от проекта</p>
      <Help>
        Като добавиш още един шкаф, минаваш на комбинацията. Тя се записва отделно, без цена, и не ляга върху текущия шкаф. Промените по нея се записват върху оригиналните шкафове.
      </Help>
      {others.length === 0 && attached.length === 0 ? (
        <Hint className="mt-2">Няма друг записан шкаф в проекта.</Hint>
      ) : (
        <>
          <PartRows>
          {attachedGuests.map(({ row, cabinet }, index) => {
            const touches = attachmentTouchesHost(
              attachedGuests.map((item) => item.row),
              index,
            )
            const spanDoors = spanDoorCountOf(row)
            return (
              <PartRow
                key={row.cabinetId}
                name={cabinet.name}
                summary={[
                  PLACES.find(([place]) => place === row.place)?.[1].toLowerCase(),
                  row.joinScrews ? 'с винтчета' : '',
                  touches && spanDoors > 0 ? `общи врати: ${spanDoors}` : '',
                ].filter(Boolean).join(' · ')}
                removeLabel={`Махни ${cabinet.name}`}
                onRemove={() => setAttached((rows) => rows.filter((item) => item.cabinetId !== row.cabinetId))}
              >
                <ButtonChoice
                  className="mt-2 gap-2"
                  label="Къде е"
                  again
                  value={row.place}
                  options={PLACES}
                  onPick={(place) => change(row.cabinetId, { place })}
                />
                <p className="mt-2 text-xs">Да се хване ли с винтчета 4×30?</p>
                <ButtonChoice
                  className="mt-1 gap-2"
                  label="Винтчета 4×30"
                  again
                  value={row.joinScrews}
                  options={[
                    [true, 'Да, с 4×30'],
                    [false, 'Без винтчета'],
                  ]}
                  onPick={(joinScrews) => change(row.cabinetId, { joinScrews })}
                />
                {touches && (
                  <div className="mt-2">
                    <p className="text-xs">Врати отгоре до долу</p>
                    <ButtonChoice
                      className="mt-1 gap-2"
                      label="Врати отгоре до долу"
                      again
                      value={spanDoors}
                      options={[0, 1, 2, 3, 4].map((count) => [count, count === 0 ? 'Без' : String(count)] as const)}
                      onPick={(count) => setSpanDoors(row.cabinetId, count)}
                    />
                    <label className="mt-2 flex items-center gap-2 text-xs">
                      Брой
                      <DraftNumber
                        className="h-8 w-16"
                        inputMode="numeric"
                        value={spanDoors}
                        onCommit={(n) => setSpanDoors(row.cabinetId, Math.max(0, Math.min(12, Math.round(n))))}
                      />
                    </label>
                    {spanDoors > 0 && (
                      <Hint className="mt-1">
                        {spanDoors === 1 ? 'Една врата' : `${spanDoors} врати`} покриват двата шкафа отгоре до долу и се делят по широчина. Вратите на този шкаф не влизат в разкроя. Вратите на другия шкаф си остават в неговия списък.
                      </Hint>
                    )}
                  </div>
                )}
              </PartRow>
            )
          })}
          </PartRows>
          {free.length > 0 && (
            <label className="mt-3 flex items-center gap-2 text-sm">
              Добави
              <select
                className="h-8 min-w-0 flex-1 rounded-md border border-[var(--color-border)] bg-transparent px-2"
                value=""
                onChange={(e) => {
                  const cabinetId = e.target.value
                  if (!cabinetId) return
                  setAttached((rows) =>
                    rows.some((row) => row.cabinetId === cabinetId)
                      ? rows
                      : [...rows, { cabinetId, place: 'right', joinScrews: false, spanDoor: false, spanDoorCount: 0 }],
                  )
                }}
              >
                <option value="">Избери шкаф</option>
                {free.map((cabinet) => (
                  <option key={cabinet.id} value={cabinet.id}>
                    {cabinet.name}
                  </option>
                ))}
              </select>
            </label>
          )}
        </>
      )}
    </div>
  )
}
