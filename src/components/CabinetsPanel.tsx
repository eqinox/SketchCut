import { useState } from 'react'
import { FoldTitle } from '@/components/PhoneFold'
import { usePhoneFold } from '@/lib/phone-fold'
import { Box, ChevronDown, ChevronUp, ClipboardCopy, Copy, Link2, Pencil, Plus, Power, PowerOff, Printer, Trash2 } from 'lucide-react'
import { CabinetDrawingsPrint } from '@/components/CabinetDrawingsPrint'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import { CabinetDialog } from '@/components/CabinetDialog'
import { CabinetSizeBadge } from '@/components/CabinetSizeBadge'
import { PriceBreakdownView } from '@/components/PriceBreakdown'
import {
  WORK_HOURS_PER_DAY,
  cabinetPrice,
  explainCabinetPrice,
  explainCabinetsPrice,
  formatEur,
  shownCabinetPriceEur,
  generateCabinet,
  getCabinetType,
  collectBuyoutDoorOrderList,
  hourlyRateEur,
  parseKitchenBaseParams,
  parseKitchenWallParams,
  fittingsCountsFromParams,
  scaleCabinetResult,
  repriceShelfPins,
  shelfPinSpots,
  switchedOffCabinetIds,
  type CabinetInstance,
} from '@/lib/cabinets'
import { isCombinationType, paramsWithSpanHinges, parseCombination, type AttachedCabinet } from '@/lib/cabinets/compose'
import { isFillerType } from '@/lib/cabinets/filler'
import { isKickType } from '@/lib/cabinets/kick'
import { isWorktopType } from '@/lib/cabinets/worktop'
import { dishwasherLegsMm, isDishwasherType, isRoomMadeType, parseDishwasherParams } from '@/lib/cabinets/dishwasher'
import type { SavedCabinetGroup } from '@/lib/cabinets/apply'
import type { HardwareSettings } from '@/lib/settings'
import { DEFAULT_HARDWARE_SETTINGS } from '@/lib/settings'
import type { AssemblyTimeSettings } from '@/lib/assembly-time'
import { DEFAULT_ASSEMBLY_TIME_SETTINGS } from '@/lib/assembly-time'
import type { RoomPlan } from '@/lib/room'
import type { PackingResult, Sheet } from '@/types'

interface CabinetsPanelProps {
  cabinets: CabinetInstance[]
  sheets: Sheet[]
  dailyRateEur: number
  settings?: { hardware: HardwareSettings; assemblyTime: AssemblyTimeSettings }
  onDailyRateChange: (value: number) => void
  onHardwareSettingsChange?: (settings: HardwareSettings) => void
  applyAdd: (input: { typeId: string; params: Record<string, unknown>; quantity: number }) => void
  applyUpdate: (
    cabinetId: string,
    input: { typeId: string; params: Record<string, unknown>; quantity: number },
  ) => void
  applyRemove: (cabinetId: string) => void
  /** Switches a cabinet off for a test, or back on. */
  onToggleOff?: (cabinetId: string) => void
  onSaveGroup?: (group: SavedCabinetGroup) => void
  onClear?: () => void
  room: RoomPlan
  /** Opens the form for this cabinet. A new nonce opens it again. */
  editRequest?: { cabinetId: string; nonce: number } | null
  /** Prints the list of everything to buy for the project on one A4 page. */
  onPrintShoppingList?: (withPrices: boolean) => void
  /** The shopping list and how its sheet counts came about, for „Копирай за Claude“. */
  getShoppingCheck?: () => unknown
  /** The cutting plans, when made: the deposit buys as many sheets as they use. */
  cuttingPlans?: { chipboard: PackingResult | null; hardboard: PackingResult | null }
}

/** Whether the printed shopping list shows the prices; kept on this device. */
const LIST_PRICES_KEY = 'sketchcut:shopping-list-prices'

export function CabinetsPanel({
  cabinets,
  sheets,
  dailyRateEur,
  settings = { hardware: DEFAULT_HARDWARE_SETTINGS, assemblyTime: DEFAULT_ASSEMBLY_TIME_SETTINGS },
  onDailyRateChange,
  onHardwareSettingsChange,
  applyAdd,
  applyUpdate,
  applyRemove,
  onToggleOff,
  onSaveGroup,
  onClear,
  room,
  editRequest = null,
  onPrintShoppingList,
  getShoppingCheck,
  cuttingPlans,
}: CabinetsPanelProps) {
  const [open, setOpen] = useState(false)
  const [copiedPrice, setCopiedPrice] = useState(false)
  const [listPrices, setListPrices] = useState(() => {
    try {
      return localStorage.getItem(LIST_PRICES_KEY) === '1'
    } catch {
      return false
    }
  })
  const [editing, setEditing] = useState<CabinetInstance | null>(null)
  const [formKey, setFormKey] = useState(0)
  const [startAttached, setStartAttached] = useState<AttachedCabinet[]>([])
  const [joinOpen, setJoinOpen] = useState(false)
  const [joinHost, setJoinHost] = useState('')
  const [joinGuest, setJoinGuest] = useState('')
  const [openCabinetId, setOpenCabinetId] = useState<string | null>(null)
  const hourly = hourlyRateEur(dailyRateEur)
  // Shelf pins at a spot an earlier cabinet already marked go quicker.
  const pinSpots = new Set<string>()
  // Switched-off cabinets stay in the list but get no price and are not counted anywhere.
  const offIds = switchedOffCabinetIds(cabinets)
  const built = cabinets.filter((c) => !offIds.has(c.id)).flatMap((c) => {
    try {
      const alone = scaleCabinetResult(generateCabinet(c.typeId, paramsWithSpanHinges(c, cabinets), settings, cabinets), c.quantity)
      const result = repriceShelfPins(alone, pinSpots)
      for (const key of shelfPinSpots(result)) pinSpots.add(key)
      // The cabinet's own price takes its work alone, so it never moves with the other cabinets.
      return [{ cabinet: c, result, ownLabor: alone.labor }]
    } catch {
      return []
    }
  })
  // The boards of the doors over two cabinets are counted with the main cabinet's boards. The
  // combination keeps only what is nowhere else: the mirrors, hinges, handles and screws.
  for (const item of built) {
    if (!isCombinationType(item.cabinet.typeId) || item.result.panels.length === 0) continue
    const hostId = parseCombination(item.cabinet.params)?.hostId
    const host = built.find((other) => other.cabinet.id === hostId)
    if (!host) continue
    host.result = { ...host.result, panels: [...host.result.panels, ...item.result.panels] }
    item.result = { ...item.result, panels: [] }
  }
  const priced = built.flatMap(({ cabinet: c, result, ownLabor }) => {
    try {
      const perCabinetHardware = { ...settings.hardware, billWholeSheets: false, billWholeHardboardSheets: false }
      const price = cabinetPrice(result.hardware, ownLabor, dailyRateEur, result.panels, sheets, perCabinetHardware)
      return [
        {
          cabinet: c,
          result,
          price,
          shownEur: shownCabinetPriceEur(price.totalEur, c.quantity),
          breakdown: explainCabinetPrice({
            panels: result.panels,
            hardware: result.hardware,
            assemblyMinutes: ownLabor.assemblyMinutes,
            assemblySteps: ownLabor.assemblySteps,
            dailyRateEur,
            sheets,
            settings: perCabinetHardware,
          }),
        },
      ]
    } catch {
      return []
    }
  })
  /** The "Повече информация" button and what it opens: where each euro of the price comes from. */
  const cabinetDetails = (id: string, index: number, details: (typeof priced)[number]['breakdown']) => (
    <div className="mt-2">
      <Button
        type="button"
        variant="outline"
        size="sm"
        aria-expanded={openCabinetId === id}
        aria-label={openCabinetId === id ? `Скрий информацията за Ш${index + 1}` : `Повече информация за Ш${index + 1}`}
        onClick={() => setOpenCabinetId((open) => (open === id ? null : id))}
      >
        {openCabinetId === id ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        {openCabinetId === id ? 'Скрий информацията' : 'Повече информация'}
      </Button>
      {openCabinetId === id && (
        <div className="mt-2">
          <PriceBreakdownView breakdown={details} showSummary={false} />
        </div>
      )}
    </div>
  )

  const breakdown =
    priced.length > 0
      ? explainCabinetsPrice(
          priced.map((row) => {
            const type = getCabinetType(row.cabinet.typeId)
            const qty = row.cabinet.quantity > 1 ? ` ×${row.cabinet.quantity}` : ''
            const index = cabinets.findIndex((c) => c.id === row.cabinet.id) + 1
            return {
              label: `Ш${index} · ${isCombinationType(row.cabinet.typeId) ? 'Комбинация (общи врати)' : type?.name ?? row.cabinet.name}${qty}`,
              panels: row.result.panels,
              hardware: row.result.hardware,
              assemblyMinutes: row.result.labor.assemblyMinutes,
              assemblySteps: row.result.labor.assemblySteps,
              shownEur: row.shownEur,
            }
          }),
          dailyRateEur,
          sheets,
          settings.hardware,
          cuttingPlans,
        )
      : null

  // Everything behind the deposit and the shopping list, to compare them line by line.
  const copyPriceForClaude = async () => {
    if (!breakdown) return
    const h = settings.hardware
    const data = {
      sketchcutPrice: 1,
      deposit: breakdown.depositEur,
      total: breakdown.totalEur,
      sections: breakdown.sections.map((section) => ({
        title: section.title,
        subtotal: section.subtotalEur,
        intro: section.intro,
        lines: section.lines.map((line) => [line.label, line.hint ?? '', line.amountEur]),
      })),
      shopping: getShoppingCheck?.() ?? null,
      settings: {
        billWholeSheets: h.billWholeSheets,
        billWholeHardboardSheets: h.billWholeHardboardSheets,
        billWholeWorktops: h.billWholeWorktops,
        billWholeSplashes: h.billWholeSplashes,
        billWholeKicks: h.billWholeKicks,
        skipBoardAndEdgeCost: h.skipBoardAndEdgeCost,
        edgeMm2Eur: h.edgeMm2Eur,
        edgeMm05Eur: h.edgeMm05Eur,
        externalDoors: h.externalDoors,
      },
      sheets,
      cabinets: cabinets.filter((cabinet) => !offIds.has(cabinet.id)).map((cabinet) => ({
        name: cabinet.name,
        typeId: cabinet.typeId,
        quantity: cabinet.quantity,
        params: cabinet.params,
      })),
    }
    const text = `Капаро и списък за пазаруване от SketchCut:\n\`\`\`json\n${JSON.stringify(data)}\n\`\`\``
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      // Older phones: through a hidden text box.
      const area = document.createElement('textarea')
      area.value = text
      document.body.appendChild(area)
      area.select()
      document.execCommand('copy')
      area.remove()
    }
    setCopiedPrice(true)
    window.setTimeout(() => setCopiedPrice(false), 2000)
  }

  const buyoutOrder = collectBuyoutDoorOrderList(
    priced.map((row) => ({
      label: `Ш${cabinets.findIndex((c) => c.id === row.cabinet.id) + 1}`,
      panels: row.result.panels,
    })),
  )
  const buyoutOrderQty = buyoutOrder.reduce((s, r) => s + r.quantity, 0)

  const joinable = cabinets.filter((cabinet) => !isCombinationType(cabinet.typeId) && !isRoomMadeType(cabinet.typeId))

  const openAdd = () => {
    setEditing(null)
    setStartAttached([])
    setFormKey((k) => k + 1)
    setOpen(true)
  }

  const openEdit = (cabinet: CabinetInstance) => {
    setEditing(cabinet)
    setStartAttached([])
    setFormKey((k) => k + 1)
    setOpen(true)
  }

  // The room asks for a cabinet by id: open its form, as the edit button in the list does.
  // Adjusting state while rendering is React's own pattern for reacting to a changed prop.
  const [handledNonce, setHandledNonce] = useState<number | null>(null)
  if (editRequest && editRequest.nonce !== handledNonce) {
    setHandledNonce(editRequest.nonce)
    const cabinet = cabinets.find((item) => item.id === editRequest.cabinetId)
    if (cabinet) {
      setEditing(cabinet)
      setStartAttached([])
      setFormKey((k) => k + 1)
      setOpen(true)
    }
  }

  const openJoin = () => {
    const first = joinable[0]?.id ?? ''
    const second = joinable.find((cabinet) => cabinet.id !== first)?.id ?? ''
    setJoinHost(first)
    setJoinGuest(second)
    setJoinOpen(true)
  }

  const startJoin = () => {
    const host = joinable.find((cabinet) => cabinet.id === joinHost)
    if (!host || !joinGuest || joinHost === joinGuest) return
    setJoinOpen(false)
    setEditing(host)
    setStartAttached([{ cabinetId: joinGuest, place: 'right', joinScrews: false, spanDoor: false, spanDoorCount: 0 }])
    setFormKey((k) => k + 1)
    setOpen(true)
  }

  const copyCabinet = (cabinet: CabinetInstance) => {
    applyAdd({
      typeId: cabinet.typeId,
      params: structuredClone(cabinet.params),
      quantity: 1,
    })
  }

  const setCabinetQuantity = (cabinet: CabinetInstance, raw: string) => {
    const n = parseInt(raw, 10)
    if (!Number.isFinite(n) || n < 1) return
    applyUpdate(cabinet.id, {
      typeId: cabinet.typeId,
      params: cabinet.params,
      quantity: n,
    })
  }

  const fold = usePhoneFold('cabinets')
  return (
    <div className="flex flex-col gap-4 rounded-lg border border-[var(--color-border)] bg-[var(--color-card)] p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <FoldTitle fold={fold}>Шкафове</FoldTitle>
          <p className="text-xs text-[var(--color-muted-foreground)]">
            Генерират детайли и кант за разкроя · лесно се добавят нови типове
          </p>
        </div>
        <div className={`flex-wrap items-end gap-3 ${fold.open ? 'flex' : 'hidden'}`}>
          <div>
            <Label htmlFor="daily-rate" className="text-xs">
              Ставка за тази кухня
            </Label>
            <div className="flex items-center gap-2">
              <Input
                id="daily-rate"
                type="number"
                inputMode="decimal"
                min={0}
                step={1}
                className="h-8 w-24"
                value={dailyRateEur || ''}
                placeholder="€"
                onChange={(e) => {
                  const n = parseFloat(e.target.value)
                  onDailyRateChange(Number.isFinite(n) && n >= 0 ? n : 0)
                }}
              />
              <span className="text-xs text-[var(--color-muted-foreground)]">€/ден</span>
            </div>
          </div>
          <p className="pb-1 text-xs text-[var(--color-muted-foreground)]">
            {WORK_HOURS_PER_DAY} ч работа
            {hourly > 0 ? ` · ${formatEur(hourly)}/ч` : ''}
          </p>
          <div className="space-y-2">
            <label className="flex max-w-[16rem] cursor-pointer items-start gap-2 text-xs leading-snug">
              <Checkbox
                className="mt-0.5"
                checked={settings.hardware.billWholeSheets}
                onCheckedChange={(c) =>
                  onHardwareSettingsChange?.({ ...settings.hardware, billWholeSheets: c === true })
                }
              />
              <span>
                Цели закупени плочи ПДЧ
                <span className="mt-0.5 block text-[var(--color-muted-foreground)]">
                  3,5 изразходвани → цена за 4 плочи
                </span>
              </span>
            </label>
            <label className="flex max-w-[16rem] cursor-pointer items-start gap-2 text-xs leading-snug">
              <Checkbox
                className="mt-0.5"
                checked={settings.hardware.billWholeHardboardSheets}
                onCheckedChange={(c) =>
                  onHardwareSettingsChange?.({ ...settings.hardware, billWholeHardboardSheets: c === true })
                }
              />
              <span>
                Цели закупени плочи фазер
                <span className="mt-0.5 block text-[var(--color-muted-foreground)]">
                  3,5 изразходвани → цена за 4 плочи
                </span>
              </span>
            </label>
            {cabinets.some((cabinet) => isWorktopType(cabinet.typeId)) && (
              <label className="flex max-w-[16rem] cursor-pointer items-start gap-2 text-xs leading-snug">
                <Checkbox
                  className="mt-0.5"
                  checked={settings.hardware.billWholeWorktops}
                  onCheckedChange={(c) => onHardwareSettingsChange?.({ ...settings.hardware, billWholeWorktops: c === true })}
                />
                <span>
                  Цял кухненски плот
                  <span className="mt-0.5 block text-[var(--color-muted-foreground)]">2 м от плота → цена за целия</span>
                </span>
              </label>
            )}
            {cabinets.some((cabinet) => isWorktopType(cabinet.typeId) && cabinet.params.splash === true) && (
              <label className="flex max-w-[16rem] cursor-pointer items-start gap-2 text-xs leading-snug">
                <Checkbox
                  className="mt-0.5"
                  checked={settings.hardware.billWholeSplashes}
                  onCheckedChange={(c) => onHardwareSettingsChange?.({ ...settings.hardware, billWholeSplashes: c === true })}
                />
                <span>
                  Цял гръб за кухня
                  <span className="mt-0.5 block text-[var(--color-muted-foreground)]">2 м от гърба → цена за целия</span>
                </span>
              </label>
            )}
            {cabinets.some((cabinet) => isKickType(cabinet.typeId)) && (
              <label className="flex max-w-[16rem] cursor-pointer items-start gap-2 text-xs leading-snug">
                <Checkbox
                  className="mt-0.5"
                  checked={settings.hardware.billWholeKicks}
                  onCheckedChange={(c) => onHardwareSettingsChange?.({ ...settings.hardware, billWholeKicks: c === true })}
                />
                <span>
                  Цял цокъл
                  <span className="mt-0.5 block text-[var(--color-muted-foreground)]">2 м от цокъла → цена за целия</span>
                </span>
              </label>
            )}
            <label className="flex max-w-[16rem] cursor-pointer items-start gap-2 text-xs leading-snug">
              <Checkbox
                className="mt-0.5"
                checked={
                  settings.hardware.skipCuttingEdgingLabor || settings.hardware.skipBoardAndEdgeCost
                }
                disabled={settings.hardware.skipBoardAndEdgeCost}
                onCheckedChange={(c) =>
                  onHardwareSettingsChange?.({
                    ...settings.hardware,
                    skipCuttingEdgingLabor: c === true,
                  })
                }
              />
              <span>
                Без труд за рязане и кантиране
                <span className="mt-0.5 block text-[var(--color-muted-foreground)]">
                  Без рязане, кантиране и обработка на кант
                </span>
              </span>
            </label>
            <label className="flex max-w-[16rem] cursor-pointer items-start gap-2 text-xs leading-snug">
              <Checkbox
                className="mt-0.5"
                checked={settings.hardware.skipBoardAndEdgeCost}
                onCheckedChange={(c) =>
                  onHardwareSettingsChange?.({
                    ...settings.hardware,
                    skipBoardAndEdgeCost: c === true,
                  })
                }
              />
              <span>
                Без цена на плочи и кант
                <span className="mt-0.5 block text-[var(--color-muted-foreground)]">
                  Плочи, кант и трудът за тях не влизат
                </span>
              </span>
            </label>
            <label className="flex max-w-[16rem] cursor-pointer items-start gap-2 text-xs leading-snug">
              <Checkbox
                className="mt-0.5"
                checked={settings.hardware.externalDoors}
                onCheckedChange={(c) =>
                  onHardwareSettingsChange?.({ ...settings.hardware, externalDoors: c === true })
                }
              />
              <span>
                Външни врати и чела
                <span className="mt-0.5 block text-[var(--color-muted-foreground)]">
                  Не влизат в разкроя · само фуги · панти и чела се слагат
                </span>
              </span>
            </label>
          </div>
        </div>
      </div>
      <div className={fold.body}>

      <div className="flex flex-wrap gap-2">
        <Button onClick={openAdd} variant="secondary" className="w-full sm:w-auto">
          <Plus className="h-4 w-4" />
          Добави шкаф
        </Button>
        <Button
          type="button"
          variant="outline"
          className="w-full sm:w-auto"
          disabled={cabinets.length === 0}
          onClick={() => onClear?.()}
        >
          <Trash2 className="h-4 w-4" />
          Изчисти шкафовете
        </Button>
        <Button
          type="button"
          variant="outline"
          className="w-full sm:w-auto"
          disabled={joinable.length < 2}
          onClick={openJoin}
        >
          <Link2 className="h-4 w-4" />
          Съедини шкафове
        </Button>
      </div>

      {joinOpen && (
        <div className="flex flex-wrap items-end gap-2 rounded-md border border-[var(--color-border)] bg-[var(--color-background)] p-3">
          <label className="text-xs">
            Първи шкаф
            <select
              className="mt-1 flex h-8 w-44 rounded-md border border-[var(--color-input)] bg-[var(--color-background)] px-2 text-sm"
              value={joinHost}
              onChange={(event) => {
                const next = event.target.value
                setJoinHost(next)
                if (next === joinGuest) {
                  setJoinGuest(joinable.find((cabinet) => cabinet.id !== next)?.id ?? '')
                }
              }}
            >
              {joinable.map((cabinet) => (
                <option key={cabinet.id} value={cabinet.id}>
                  Ш{cabinets.findIndex((item) => item.id === cabinet.id) + 1} · {cabinet.name || 'Шкаф'}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs">
            Втори шкаф
            <select
              className="mt-1 flex h-8 w-44 rounded-md border border-[var(--color-input)] bg-[var(--color-background)] px-2 text-sm"
              value={joinGuest}
              onChange={(event) => setJoinGuest(event.target.value)}
            >
              {joinable
                .filter((cabinet) => cabinet.id !== joinHost)
                .map((cabinet) => (
                  <option key={cabinet.id} value={cabinet.id}>
                    Ш{cabinets.findIndex((item) => item.id === cabinet.id) + 1} · {cabinet.name || 'Шкаф'}
                  </option>
                ))}
            </select>
          </label>
          <Button type="button" size="sm" disabled={!joinHost || !joinGuest || joinHost === joinGuest} onClick={startJoin}>
            Съедини
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={() => setJoinOpen(false)}>
            Откажи
          </Button>
        </div>
      )}

      {cabinets.length === 0 ? (
        <p className="text-sm text-[var(--color-muted-foreground)]">
          Няма добавени шкафове — започни с долен кухненски на крачета.
        </p>
      ) : (
        <div className="space-y-2">
          <ul className="space-y-2">
            {cabinets.map((c, i) => {
              if (isCombinationType(c.typeId)) {
                const group = parseCombination(c.params)
                const hostName = cabinets.find((item) => item.id === group?.hostId)?.name ?? 'шкаф'
                const guestNames = (group?.members ?? [])
                  .filter((member) => member.place !== 'host')
                  .map((member) => cabinets.find((item) => item.id === member.cabinetId)?.name ?? 'шкаф')
                return (
                  <li
                    key={c.id}
                    className={`rounded-md border border-[var(--color-border)] bg-[var(--color-background)] px-3 py-2${offIds.has(c.id) ? ' border-dashed opacity-60' : ''}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Box className="h-4 w-4 shrink-0 text-[var(--color-primary)]" />
                          <span className="truncate text-sm font-medium">Ш{i + 1} · Комбинация</span>
                          {offIds.has(c.id) && <OffBadge />}
                        </div>
                        {offIds.has(c.id) && <OffNote />}
                        <p className="mt-0.5 text-xs text-[var(--color-muted-foreground)]">
                          {hostName}
                          {guestNames.length > 0 ? ` + ${guestNames.join(' + ')}` : ''}
                        </p>
                        {(() => {
                          // The doors over both cabinets, their hinges, glass and handles. The
                          // cabinets themselves are priced on their own rows.
                          const row = priced.find((r) => r.cabinet.id === c.id)
                          if (!row || row.result.panels.length + row.result.hardware.length === 0) {
                            return <p className="text-xs text-[var(--color-muted-foreground)]">Без общи врати · шкафовете са с отделна цена</p>
                          }
                          return (
                            <p className="mt-0.5 text-xs tabular-nums">
                              <strong>{formatEur(row.shownEur)}</strong>
                              <span className="text-[var(--color-muted-foreground)]">
                                {` (точно ${formatEur(row.price.totalEur)}: материал ${formatEur(row.price.materialEur)} · труд ${row.price.laborEur != null ? formatEur(row.price.laborEur) : '—'}) · огледала, панти и дръжки на общите врати`}
                              </span>
                            </p>
                          )
                        })()}
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <Button variant="ghost" size="icon" className="h-7 w-7" title="Редактирай" onClick={() => openEdit(c)}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          title="Изтрий"
                          onClick={() => applyRemove(c.id)}
                        >
                          <Trash2 className="h-4 w-4 text-[var(--color-destructive)]" />
                        </Button>
                      </div>
                    </div>
                    {(() => {
                      const row = priced.find((r) => r.cabinet.id === c.id)
                      if (!row || row.result.panels.length + row.result.hardware.length === 0) return null
                      return cabinetDetails(c.id, i, row.breakdown)
                    })()}
                  </li>
                )
              }
              const type = getCabinetType(c.typeId)
              // A worktop and a dishwasher have only their size. They are changed in the room.
              const worktop = isRoomMadeType(c.typeId)
              const washer = isDishwasherType(c.typeId) ? parseDishwasherParams(c.params) : null
              const p = c.typeId === 'kitchen-wall' ? parseKitchenWallParams(c.params) : parseKitchenBaseParams(c.params)
              const fit = fittingsCountsFromParams(p)
              const row = priced.find((r) => r.cabinet.id === c.id)
              const wall = c.typeId === 'kitchen-wall' ? parseKitchenWallParams(c.params) : null
              return (
                <li
                  key={c.id}
                  className={`rounded-md border border-[var(--color-border)] bg-[var(--color-background)] px-3 py-2${offIds.has(c.id) ? ' border-dashed opacity-60' : ''}`}
                >
                  <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Box className="h-4 w-4 shrink-0 text-[var(--color-primary)]" />
                      <span className="truncate text-sm font-medium">
                        Ш{i + 1} · {type?.name ?? c.name}
                      </span>
                      {!worktop && <CabinetSizeBadge
                        width={p.width}
                        height={p.height}
                        depth={p.depth}
                        settings={settings.assemblyTime}
                      />}
                      {c.quantity > 1 && (
                        <span className="text-xs text-[var(--color-muted-foreground)]">× {c.quantity}</span>
                      )}
                      {offIds.has(c.id) && <OffBadge />}
                    </div>
                    {offIds.has(c.id) && <OffNote />}
                    {row && (
                      <p className="mt-0.5 text-xs tabular-nums">
                        <strong>{formatEur(row.shownEur)}</strong>
                        <span className="text-[var(--color-muted-foreground)]">
                          {` (точно ${formatEur(row.price.totalEur)}: материал ${formatEur(row.price.materialEur)} · труд ${row.price.laborEur != null ? formatEur(row.price.laborEur) : '—'})`}
                        </span>
                      </p>
                    )}
                    <p className="truncate text-xs text-[var(--color-muted-foreground)]">
                      {p.width} × {p.height} × {isFillerType(c.typeId) || isKickType(c.typeId) ? p.thickness : p.depth} мм
                      {washer ? (washer.builtIn ? ' · за вграждане' : ' · невградена') : ''}
                      {washer && dishwasherLegsMm(c.params) > 0 ? (washer.legLeft && washer.legRight ? ' · 2 крака' : ' · с крак') : ''}
                      {c.typeId === 'kitchen-base' && 'legHeight' in p ? ` · крачета ${p.legHeight} мм` : ''}
                      {wall?.hasHood
                        ? wall.hoodShape === 'rect'
                          ? ` · абсорбатор ${wall.hoodRectW}×${wall.hoodRectD}`
                          : ` · абсорбатор Ø${wall.hoodDiameter}`
                        : ''}
                      {fit.fixedShelves > 0
                        ? ` · ${fit.fixedShelves} ${fit.fixedShelves === 1 ? 'фиксиран рафт' : 'фиксирани рафта'}`
                        : ''}
                      {fit.shelfCount > 0
                        ? ` · ${fit.shelfCount} ${fit.shelfCount === 1 ? 'рафт' : 'рафта'}`
                        : ''}
                      {worktop ? ' · сменя се от стаята' : p.hasBack ? ' · фазер' : ''}
                      {fit.clothesRailCount > 0
                        ? fit.clothesRailCount === 1
                          ? ' · лост'
                          : ` · ${fit.clothesRailCount} лоста`
                        : ''}
                      {fit.doorCount === 1 ? ' · 1 врата' : fit.doorCount > 1 ? ` · ${fit.doorCount} врати` : ''}
                      {fit.drawerCount === 1
                        ? ` · 1 чекмедже · водачи ${p.slideLength}`
                        : fit.drawerCount > 1
                          ? ` · ${fit.drawerCount} чекмеджета · водачи ${p.slideLength}`
                          : ''}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <Input
                      type="number"
                      inputMode="numeric"
                      min={1}
                      step={1}
                      title="Брой еднакви шкафа"
                      aria-label={`Брой еднакви за Ш${i + 1}`}
                      className="h-7 w-12 px-1 text-center"
                      value={c.quantity}
                      onChange={(e) => setCabinetQuantity(c, e.target.value)}
                    />
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      title="Копирай шкафа"
                      aria-label={`Копирай Ш${i + 1}`}
                      onClick={() => copyCabinet(c)}
                    >
                      <Copy className="h-4 w-4" />
                    </Button>
                    {onToggleOff && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        title={c.disabled ? 'Включи шкафа' : 'Изключи шкафа (остава, но не се ползва)'}
                        aria-label={c.disabled ? `Включи Ш${i + 1}` : `Изключи Ш${i + 1}`}
                        aria-pressed={!!c.disabled}
                        onClick={() => onToggleOff(c.id)}
                      >
                        {c.disabled ? <Power className="h-4 w-4 text-emerald-600" /> : <PowerOff className="h-4 w-4" />}
                      </Button>
                    )}
                    {!worktop && (
                      <Button variant="ghost" size="icon" className="h-7 w-7" title="Редактирай" onClick={() => openEdit(c)}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      title="Изтрий"
                      onClick={() => applyRemove(c.id)}
                    >
                      <Trash2 className="h-4 w-4 text-[var(--color-destructive)]" />
                    </Button>
                  </div>
                  </div>
                  {row && cabinetDetails(c.id, i, row.breakdown)}
                </li>
              )
            })}
          </ul>
          {buyoutOrder.length > 0 && (
            <div className="rounded-md border border-amber-500/60 bg-[var(--color-background)] px-3 py-2">
              <p className="text-sm font-medium">Външни врати и чела — поръчай отделно</p>
              <p className="mb-2 text-xs text-[var(--color-muted-foreground)]">
                {buyoutOrderQty} бр. Не влизат в разкроя. Готов размер (само фуги), засега без цена.
              </p>
              <div className="overflow-x-auto">
                <table className="w-full border-separate border-spacing-0 text-sm">
                  <thead>
                    <tr className="text-left text-xs text-[var(--color-muted-foreground)]">
                      <th className="border-b border-[var(--color-border)] px-2 py-1.5">Размер</th>
                      <th className="border-b border-[var(--color-border)] px-2 py-1.5">Детайл</th>
                      <th className="border-b border-[var(--color-border)] px-2 py-1.5">Шкаф</th>
                      <th className="border-b border-[var(--color-border)] px-2 py-1.5 text-right">Бр.</th>
                    </tr>
                  </thead>
                  <tbody>
                    {buyoutOrder.map((r) => (
                      <tr key={`${r.name}-${r.width}-${r.height}`}>
                        <td className="border-b border-[var(--color-border)]/50 px-2 py-1.5 tabular-nums">
                          {r.width} × {r.height} мм
                        </td>
                        <td className="border-b border-[var(--color-border)]/50 px-2 py-1.5">{r.name}</td>
                        <td className="border-b border-[var(--color-border)]/50 px-2 py-1.5 text-[var(--color-muted-foreground)]">
                          {r.cabinets.join(', ')}
                        </td>
                        <td className="border-b border-[var(--color-border)]/50 px-2 py-1.5 text-right tabular-nums">
                          {r.quantity}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
          {breakdown && <PriceBreakdownView breakdown={breakdown} />}
          {onPrintShoppingList && (
            <div className="flex flex-wrap items-center gap-3">
              <Button
                type="button"
                variant="outline"
                className="flex-1"
                onClick={() => onPrintShoppingList(listPrices)}
              >
                <Printer className="h-4 w-4" />
                Списък за пазаруване (A4)
              </Button>
              <label className="flex cursor-pointer items-center gap-2 text-sm">
                <Checkbox
                  checked={listPrices}
                  onCheckedChange={(c) => {
                    const next = c === true
                    setListPrices(next)
                    try {
                      localStorage.setItem(LIST_PRICES_KEY, next ? '1' : '0')
                    } catch {
                      // The choice is only kept for the next time.
                    }
                  }}
                />
                С цени
              </label>
            </div>
          )}
          {breakdown && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="self-start"
              title="Копира капарото, цената по части и списъка за пазаруване, за да ги видя и сравня."
              onClick={() => void copyPriceForClaude()}
            >
              <ClipboardCopy className="h-4 w-4" />
              {copiedPrice ? 'Копирано' : 'Копирай за Claude'}
            </Button>
          )}
          <CabinetDrawingsPrint cabinets={cabinets} finishes={settings?.hardware.boardFinishes} />
        </div>
      )}

      <CabinetDialog
        key={formKey}
        open={open}
        onOpenChange={(next) => {
          setOpen(next)
          if (!next) setStartAttached([])
        }}
        editing={editing}
        startAttached={startAttached}
        projectCabinets={cabinets}
        room={room}
        sheets={sheets}
        dailyRateEur={dailyRateEur}
        settings={settings}
        onHardwareSettingsChange={onHardwareSettingsChange}
        onSave={(input) => {
          if (editing && !isCombinationType(editing.typeId)) applyUpdate(editing.id, input)
          else applyAdd(input)
          setEditing(null)
        }}
        onSaveGroup={(group) => {
          onSaveGroup?.(group)
          setEditing(null)
        }}
      />
      </div>
    </div>
  )
}

/** „Изключен“ next to a switched-off cabinet's name. */
function OffBadge() {
  return (
    <span className="rounded border border-[var(--color-border)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--color-muted-foreground)]">
      Изключен
    </span>
  )
}

function OffNote() {
  return (
    <p className="mt-0.5 text-xs text-[var(--color-muted-foreground)]">
      Не влиза в разкроя, цената, стаята, списъка и офертата. Включи го пак с бутона.
    </p>
  )
}
