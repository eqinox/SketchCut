import type { ReactNode } from 'react'
import { PullSelect } from '@/components/PullPicker'
import { PickButton } from '@/components/ui/choice'
import { Hint } from '@/components/ui/texts'
import { TickRow } from '@/components/ui/tick-row'
import { DOOR_CLEARANCE_TOP, formatEur } from '@/lib/cabinets'
import { mirrorLeavesNoPull } from '@/lib/cabinets/door-hinges'
import { pullDetail, pullName, pullPriceEur } from '@/lib/cabinets/pulls'
import { zoneInsetFrontHeight } from '@/lib/cabinets/zones'
import { formatMm } from '@/lib/utils'
import { doorSizeHint } from '@/components/cabinet-dialog/logic/hints'
import { FULL_CABINET_LABEL } from '@/components/cabinet-dialog/logic/pending-add'
import type { CabinetForm } from '@/components/cabinet-dialog/logic/use-cabinet-form'
import { zoneOf } from '@/components/cabinet-dialog/logic/zones'
import { BinButton } from '@/components/ui/part-row'
import { DoorSourcePicker, OverlayInsetPicker, WherePicker } from '@/components/cabinet-dialog/parts/Pickers'

const doorsText = (count: number) => (count === 1 ? '1 врата' : `${count} врати`)

function DoorRow({ removeLabel, onRemove, children }: { removeLabel: string; onRemove: () => void; children: ReactNode }) {
  return (
    <div className="mt-2 flex items-center gap-2">
      <span className="text-xs">{children}</span>
      <BinButton aria-label={removeLabel} onClick={onRemove} />
    </div>
  )
}

/** Hinged doors: how many in each opening, over the sides or between them, and their handles. */
export function HingedDoorFields({ form }: { form: CabinetForm }) {
  const {
    isSlidingCabinet, doorCount, counts, hasSplit, innerDoors, setInnerDoors, pendingAdd, setPendingAdd,
    setDoorCount, setDoorSpan, clearZoneDoors, startAdd, zoneUi, layout, applyPending, doorSpan, patchZone,
    innerDrawerFronts, params, doorFrontH, drawerFrontHeights, effectiveExternalDoors, frontTopExtra,
    projectExternalDoors, setExternalDoors, oneLine, includeHandles, handleSku, setIncludeHandles, setHandleSku,
    setHandleOverrides, doorMirror, handleOverrides, settings,
  } = form
  /** How many doors are waiting for their opening to be chosen. */
  const asked = pendingAdd?.kind === 'door' ? pendingAdd.count : null
  const hasDoorsForSource = isSlidingCabinet ? doorCount === 2 : counts.doorCount > 0 || counts.drawerCount > 0
  return (
    <>
      <Hint className="mt-0.5">
        {hasSplit
          ? `Могат да са на една част или на целия шкаф. ${innerDoors ? 'Фуга 3 мм горе и долу' : 'Долу на 0, горе фуга 3 мм'}.`
          : innerDoors
            ? 'Вътрешна врата: влиза между страниците до долния край на плота. Фуга 3 мм отгоре, отдолу, отляво и отдясно.'
            : 'Външна врата: покрива канта на страниците. Долу на 0, горе фуга 3 мм, странично 1.5 мм отляво и отдясно.'}
      </Hint>
      <OverlayInsetPicker
        inset={innerDoors}
        together={oneLine}
        onChange={setInnerDoors}
        overlayLabel="Външна"
        insetLabel="Вътрешна"
        overlayHint="Вратата покрива канта на страниците. Фуга 1.5 мм отляво и 1.5 мм отдясно (3 мм общо)."
        insetHint="Вратата влиза между страниците до долния край на плота, после 3 мм фуга горе и 3 мм долу. Отстрани 3 мм + 3 мм."
      />
      <div className="mt-1 flex flex-wrap gap-2">
        <PickButton
          picked={counts.doorCount === 0 && asked == null}
          onClick={() => {
            setPendingAdd(null)
            setDoorCount(0)
            setDoorSpan('full')
            clearZoneDoors()
          }}
        >
          Без
        </PickButton>
        {([1, 2, 3, 4] as const).map((n) => (
          <PickButton key={n} picked={asked === n || (!hasSplit && doorCount === n)} onClick={() => startAdd({ kind: 'door', count: n })}>
            {doorsText(n)}
          </PickButton>
        ))}
      </div>
      {(doorCount >= 3 ||
        (asked ?? 0) >= 3 ||
        Object.values(zoneUi).some((z) => z.doorCount >= 3)) && (
          <Hint className="mt-1">
            Крайната лява е на лявата страница, крайната дясна на дясната. Вътрешните се въртят от ръба към средата.
          </Hint>
        )}
      {asked != null && (
        <WherePicker
          zones={layout.zones}
          allowFull
          onPick={applyPending}
          onCancel={() => setPendingAdd(null)}
        />
      )}
      {hasSplit && doorSpan === 'full' && doorCount > 0 && (
        <DoorRow removeLabel="Премахни вратите на целия шкаф" onRemove={() => setDoorCount(0)}>
          {doorsText(doorCount)} · {FULL_CABINET_LABEL}
        </DoorRow>
      )}
      {hasSplit &&
        layout.zones
          .filter((zone) => zoneOf(zoneUi, zone.id).doorCount > 0)
          .map((zone) => (
            <DoorRow key={zone.id} removeLabel={`Премахни вратите от ${zone.label}`} onRemove={() => patchZone(zone.id, { doorCount: 0 })}>
              {doorsText(zoneOf(zoneUi, zone.id).doorCount)} · {zone.label} · фронт{' '}
              {formatMm(innerDoors ? zoneInsetFrontHeight(zone) : zone.frontHeight)} мм
            </DoorRow>
          ))}
      <Hint className="mt-1">
        {counts.doorCount === 0
          ? counts.drawerCount > 0 && !innerDrawerFronts
            ? 'Без врати. Наложените чела пак седят отпред, затова страниците остават по-плитки.'
            : 'Без врати — страниците са с пълната дълбочина.'
          : doorSizeHint(
            params.width,
            doorFrontH,
            layout,
            drawerFrontHeights,
            doorCount,
            doorSpan,
            !effectiveExternalDoors,
            innerDoors,
            params.thickness,
            DOOR_CLEARANCE_TOP + frontTopExtra,
          )}
      </Hint>
      {hasDoorsForSource && (
        <DoorSourcePicker
          external={effectiveExternalDoors}
          projectForced={projectExternalDoors}
          onChange={setExternalDoors}
        />
      )}
      <TickRow
        className="mt-2"
        checked={includeHandles && handleSku !== 'none'}
        onChange={(on) => {
          setIncludeHandles(on)
          if (on && handleSku === 'none') setHandleSku('normal')
          if (!on) setHandleSku('none')
          setHandleOverrides({})
        }}
      >
        Дръжки в цената
      </TickRow>
      <div className="mt-2 block text-sm">
        <span>Дръжка</span>
        <PullSelect
          className="mt-1"
          value={!includeHandles || handleSku === 'none' ? 'none' : handleSku}
          onChange={(sku) => {
            setHandleSku(sku)
            setIncludeHandles(sku !== 'none')
            setHandleOverrides({})
          }}
        />
      </div>
      <Hint className="mt-1">
        {(() => {
          // Doors with a mirror may go without a handle.
          const bareDoors =
            mirrorLeavesNoPull(doorMirror)
              ? Math.min(counts.doorCount, doorMirror.on ? doorMirror.on.length : counts.doorCount)
              : 0
          const n = counts.doorCount - bareDoors + counts.drawerCount
          const name = pullName(handleSku)
          const detail = handleSku === 'none' ? null : pullDetail(handleSku)
          if (n === 0) {
            return detail ? `${name}: ${detail}.` : 'По 1 обикновена дръжка на врата и на чекмедже.'
          }
          if (!includeHandles && Object.keys(handleOverrides).length === 0) return 'Дръжките не влизат в цената.'
          const unit = handleSku === 'none' ? 0 : pullPriceEur(handleSku, settings.hardware)
          const mixed = Object.keys(handleOverrides).length > 0
          return mixed
            ? 'На някои врати и чекмеджета дръжката е сменена от 3D изгледа.'
            : `${n} бр. ${name} · по 1 на врата и на чекмедже${bareDoors > 0 ? ` (без ${bareDoors} с огледало)` : ''} · ${formatEur(unit)}/бр. = ${formatEur(n * unit)}`
        })()}
      </Hint>
    </>
  )
}
