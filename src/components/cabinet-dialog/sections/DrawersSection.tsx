import { DraftNumber } from '@/components/DraftNumber'
import { Hint } from '@/components/ui/texts'
import { withoutRow } from '@/components/cabinet-dialog/logic/rows'
import { AddButton } from '@/components/cabinet-dialog/parts/add-fields'
import { BinButton } from '@/components/ui/part-row'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { DEFAULT_DRAWER_FRONT_HEIGHT, DOOR_CLEARANCE_TOP, MAX_DRAWERS, zoneStackOpeningHeight } from '@/lib/cabinets'
import { zoneInVanityKnee } from '@/lib/cabinets/vanity'
import { filledDrawerRows, locksWithout } from '@/components/cabinet-dialog/logic/drawer-rows'
import { drawerHint, drawerWidthHint } from '@/components/cabinet-dialog/logic/hints'
import { FULL_CABINET_LABEL } from '@/components/cabinet-dialog/logic/pending-add'
import type { CabinetForm } from '@/components/cabinet-dialog/logic/use-cabinet-form'
import { zoneOf } from '@/components/cabinet-dialog/logic/zones'
import { DrawerLockButton } from '@/components/cabinet-dialog/parts/DrawerLockButton'
import { FormSection } from '@/components/cabinet-dialog/parts/FormSection'
import { OverlayInsetPicker, WherePicker } from '@/components/cabinet-dialog/parts/Pickers'

/** Чекмеджета: how many in each opening and the height of each front. */
export function DrawersSection({ form }: { form: CabinetForm }) {
  const {
    bottles, counts, innerDrawerFronts, setInnerDrawerFronts, innerDrawerSetback, setInnerDrawerSetback,
    drawerFrontHeights, hasSplit, locksOf, setLocks, setDrawerFrontHeights,
    fullDrawerHasDoor, drawerFrontH, drawerBottomGap, layout, zoneUi, isSlidingCabinet, doorSpan, kneeOpening,
    patchZone, innerDoors, pendingAdd, drawerRoomLeft, startAdd, canEqualizeDrawers, equalizeDrawers, applyPending,
    setPendingAdd, fullDrawerNums, doorCount, frontTopExtra, parseDrawerRows, params, effectiveExternalDoors,
    oneLine,
  } = form
  /** The gap over the top front, as it is written under the drawers. */
  const topGap = DOOR_CLEARANCE_TOP + (innerDrawerFronts ? 0 : frontTopExtra)
  type Zone = (typeof layout.zones)[number]
  /** The doors over the drawers of an opening. */
  const doorsIn = (zone: Zone) => (!isSlidingCabinet && doorSpan === 'zones' ? zoneOf(zoneUi, zone.id).doorCount : 0)
  const placeOf = (zone: Zone) => ({
    opening: zoneStackOpeningHeight(zone, innerDrawerFronts, innerDoors),
    bottomGap: zone.y0 <= 0.5 ? drawerBottomGap : 0,
    hangs: zoneInVanityKnee(zone, kneeOpening),
  })
  return (
    <FormSection
      defaultOpen={false}
      title="Чекмеджета"
      disabled={bottles}
      summary={counts.drawerCount > 0 ? `${counts.drawerCount} бр.` : 'няма'}
    >
      <Hint className="mt-0.5">
        Отгоре надолу в избраната част, всяко със своя височина.
      </Hint>
      <OverlayInsetPicker
        title="Чела"
        inset={innerDrawerFronts}
        together={oneLine}
        onChange={setInnerDrawerFronts}
        overlayLabel="Външни"
        insetLabel="Вътрешни"
        overlayHint="Челото покрива канта на страниците. Фуга 1.5 мм отляво и 1.5 мм отдясно (3 мм общо)."
        insetHint="Челото влиза между страниците и е обградено от тях. Вижда се кантът им и челото започва от него — в гардероб от вътрешните страници, в шкаф от страниците. До рафт, плот или дъно започва от този кант. Отгоре и отдолу 3 мм фуга, отстрани 3 мм + 3 мм."
      />
      {innerDrawerFronts && (
        <label className="mt-2 flex flex-col gap-1 text-sm">
          <span>Чекмеджетата почват на … мм от предния кант</span>
          <Input
            type="number"
            min="0"
            step="1"
            inputMode="numeric"
            className="h-9 w-32"
            placeholder="сами"
            aria-label="Чекмеджетата почват на мм от предния кант"
            value={innerDrawerSetback}
            onChange={(event) => setInnerDrawerSetback(event.target.value)}
          />
          <span className="text-xs text-[var(--color-muted-foreground)]">
            Празно: 35 мм, когато чекмеджетата са с дръжка и пред тях има врата, за да не удря дръжката във
            вратата. Иначе на канта. Водачът става най-дългият, който влиза зад челото.
          </span>
        </label>
      )}
      <div className="mt-2 space-y-2">
        {drawerFrontHeights.map((value, i) => (
          <DrawerRow
            key={i}
            form={form}
            zoneId="full"
            i={i}
            value={value}
            place={hasSplit ? FULL_CABINET_LABEL : ''}
            removeLabel={`Премахни чекмедже ${i + 1}`}
            onRemove={() => {
              const locks = locksWithout(locksOf('full'), i)
              setLocks('full', locks)
              setDrawerFrontHeights((rows) => {
                const next = withoutRow(rows, i)
                return fullDrawerHasDoor ? next : filledDrawerRows(drawerFrontH, next.length, false, drawerBottomGap, next, locks)
              })
            }}
          />
        ))}
        {hasSplit &&
          layout.zones.flatMap((zone) =>
            zoneOf(zoneUi, zone.id).drawerFrontHeights.map((value, i) => (
              <DrawerRow
                key={`${zone.id}-${i}`}
                form={form}
                zoneId={zone.id}
                i={i}
                value={value}
                place={zone.label}
                removeLabel={`Премахни чекмедже от ${zone.label}`}
                onRemove={() => {
                  const next = withoutRow(zoneOf(zoneUi, zone.id).drawerFrontHeights, i)
                  const locks = locksWithout(locksOf(zone.id), i)
                  const { opening, bottomGap, hangs } = placeOf(zone)
                  setLocks(zone.id, locks)
                  patchZone(zone.id, {
                    drawerFrontHeights: doorsIn(zone) > 0 || hangs ? next : filledDrawerRows(opening, next.length, false, bottomGap, next, locks),
                  })
                }}
              />
            )),
          )}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <AddButton
          asking={pendingAdd?.kind === 'drawer'}
          disabled={!drawerRoomLeft}
          title={drawerRoomLeft ? undefined : `Във всяко отделение вече има по ${MAX_DRAWERS} чекмеджета`}
          onClick={() => startAdd({ kind: 'drawer' })}
        >
          Добави чекмедже
        </AddButton>
        <Button type="button" size="sm" variant="outline" disabled={!canEqualizeDrawers} onClick={equalizeDrawers}>
          Разпредели поравно
        </Button>
      </div>
      {pendingAdd?.kind === 'drawer' && (
        <WherePicker
          zones={layout.zones}
          allowFull
          onPick={applyPending}
          onCancel={() => setPendingAdd(null)}
        />
      )}
      <Hint className="mt-1">
        {hasSplit
          ? [
              fullDrawerNums.length > 0
                ? drawerHint(drawerFrontH, fullDrawerHasDoor ? doorCount : 0, fullDrawerNums, drawerBottomGap, false, topGap, innerDrawerFronts)
                : null,
              ...layout.zones.map((z) => {
                const heights = parseDrawerRows(zoneOf(zoneUi, z.id).drawerFrontHeights)
                if (heights.length === 0) return null
                const { opening, bottomGap, hangs } = placeOf(z)
                return `${z.label}: ${drawerHint(opening, doorsIn(z), heights, bottomGap, hangs, undefined, innerDrawerFronts)}`
              }),
            ]
              .filter(Boolean)
              .join(' ') ||
            'Добави едно или повече чекмеджета — могат да са с различни височини, с или без врата отдолу.'
          : drawerHint(
              drawerFrontH,
              isSlidingCabinet ? 0 : doorCount,
              (params as { drawerFrontHeights: number[] }).drawerFrontHeights,
              drawerBottomGap,
              false,
              topGap,
              innerDrawerFronts,
            )}
      </Hint>
      {counts.drawerCount > 0 && (
        <Hint className="mt-1">
          {drawerWidthHint(
            params.width,
            params.thickness,
            layout,
            innerDrawerFronts,
            !effectiveExternalDoors,
            DOOR_CLEARANCE_TOP + frontTopExtra,
          )}
        </Hint>
      )}
    </FormSection>
  )
}

/** The height of one front, its lock and its bin. */
function DrawerRow({
  form,
  zoneId,
  i,
  value,
  place,
  removeLabel,
  onRemove,
}: {
  form: CabinetForm
  zoneId: string
  i: number
  value: string
  place: string
  removeLabel: string
  onRemove: () => void
}) {
  const id = `drawer-h-${zoneId}-${i}`
  return (
    <div className="flex items-center gap-2">
      <Label htmlFor={id} className="w-36 shrink-0 text-xs">
        Чело {i + 1}
        {place && ` · ${place}`} (мм)
      </Label>
      <DraftNumber
        id={id}
        inputMode="numeric"
        value={value}
        onCommit={(n) => form.commitDrawerHeight(zoneId, i, n)}
        placeholder={String(DEFAULT_DRAWER_FRONT_HEIGHT)}
      />
      <DrawerLockButton locked={form.locksOf(zoneId).includes(i)} index={i} onToggle={() => form.toggleDrawerLock(zoneId, i)} />
      <BinButton aria-label={removeLabel} onClick={onRemove} />
    </div>
  )
}
