import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  Blinds,
  ChevronDown,
  FileText,
  Footprints,
  GripHorizontal,
  Layers,
  Lightbulb,
  LightbulbOff,
  Maximize,
  Minimize,
  Moon,
  Palette,
  Rotate3d,
  Settings2,
  Send,
  ShoppingCart,
  Sun,
  X,
  ZoomIn,
} from 'lucide-react'
import { RoomPhoto } from '@/components/RoomPhoto'
import { SheetBar } from '@/components/ui/sheet-bar'
import { sheetForFinish, type BoardFinish } from '@/lib/board-finishes'
import { formatEur } from '@/lib/cabinets'
import { clientTotalEur } from '@/lib/cabinets/estimate'
import { pullChoiceFrom, type PullSku } from '@/lib/cabinets/pulls'
import { isCombinationType } from '@/lib/cabinets/compose'
import { isWorktopType } from '@/lib/cabinets/worktop'
import { isKickType } from '@/lib/cabinets/kick'
import { isFridgeType } from '@/lib/cabinets/fridge'
import { hasWallLed } from '@/lib/room-led'
import { applyClientChoices, NO_CHOICES, sendClientChoices, type ClientChoices } from '@/lib/client-room'
import {
  KRONOSPAN_BOARDS,
  KRONOSPAN_GROUP_ORDER,
  defaultKronospanBoard,
  BOARD_BRANDS,
  boardNeedsPrice,
  kronospanBoardId,
  kronospanBoardsFor,
  kronospanCodeFromFinish,
  kronospanPriceLabel,
  resolveBoardFinish,
  type KronospanBoard,
} from '@/lib/kronospan-color'
import { colorsInUse, PLAIN_BOARD, type ColorUse } from '@/lib/project-colors'
import { applyVariant, variantFinishIds, variantMatches } from '@/lib/color-variants'
import { cabinetPricesEur, projectPriceEur } from '@/lib/project-price'
import { asCabinetInstances, fetchRoomShare, loadPreview, type RoomShare } from '@/lib/room-share'
import { walkJustUnlocked } from '@/lib/view3d/walk'
import type { RoomStudio } from '@/lib/view3d/room-photo'
import { cn } from '@/lib/utils'
import { GraphicsQualityButton } from '@/components/GraphicsQualityButton'
import { ShoppingListView } from '@/components/ShoppingListView'
import { PullBadge, PullCatalog } from '@/components/PullPicker'
import { OfferView } from '@/components/OfferView'
import { generateCabinet, getCabinetType } from '@/lib/cabinets'
import { pullName } from '@/lib/cabinets/pulls'
import type { Motion } from '@/lib/client-room'
import { useGraphicsQuality } from '@/lib/view3d/quality'
import type { CabinetInstance } from '@/types'

/** The shared link: only the 3D room, on the whole screen. */
export function RoomSharePage({ id }: { id: string }) {
  const [share, setShare] = useState<RoomShare | null>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'missing' | 'error'>('loading')

  useEffect(() => {
    let cancel = false
    setState('loading')
    setShare(null)
    void fetchRoomShare(id)
      .then((next) => {
        if (cancel) return
        setShare(next)
        setState(next ? 'ready' : 'missing')
      })
      .catch(() => {
        if (!cancel) setState('error')
      })
    return () => {
      cancel = true
    }
  }, [id])

  if (state === 'ready' && share) return <ClientRoom share={share} linkId={id} />
  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-[#e7e1d6] px-4 text-center text-sm text-neutral-900">
      {state === 'loading' && <p>Зарежда се стаята…</p>}
      {state === 'missing' && <p>Този линк не води към стая.</p>}
      {state === 'error' && <p>Стаята не се зареди. Отвори линка пак след малко.</p>}
    </div>
  )
}

/** What the client will see, opened from this browser's own room before the link is sent. */
export function RoomPreviewPage() {
  const [share] = useState(loadPreview)
  if (share) return <ClientRoom share={share} linkId="preview" />
  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-[#e7e1d6] px-4 text-center text-sm text-neutral-900">
      <p>Няма стая за преглед. Натисни «Виж като клиента» в SketchCut.</p>
    </div>
  )
}

type Panel = 'variants' | 'colors' | 'handles' | 'shopping' | 'offer' | null

const PANEL_TITLE: Record<Exclude<Panel, null>, string> = {
  variants: 'Варианти',
  colors: 'Цветове',
  handles: 'Дръжки, панти, водачи',
  shopping: 'Списък за пазаруване',
  offer: 'Оферта',
}

/**
 * The colours a client may pick: Kronospan decors with a photo, and Kastamonu ones (a plain colour
 * for now). A board the shop gives no price for stays out, so the client never sees a price that
 * leaves it out.
 */
const SWATCHES: KronospanBoard[] = (() => {
  const seen = new Set<string>()
  const out: KronospanBoard[] = []
  for (const board of KRONOSPAN_BOARDS) {
    if (seen.has(board.code)) continue
    if (board.brand === 'kronospan' && !board.image) continue
    const usual = defaultKronospanBoard(board.code)
    if (!usual || boardNeedsPrice(usual)) continue
    seen.add(board.code)
    out.push(board)
  }
  return out
})()

/** A taste of the range for the welcome card: a couple from each family (plain, wood, stone…). */
const INVITE_SWATCHES: KronospanBoard[] = KRONOSPAN_GROUP_ORDER.flatMap((kind) =>
  SWATCHES.filter((swatch) => swatch.group === kind && swatch.image).filter(
    (_, i, all) => i === 0 || i === Math.floor(all.length / 2),
  ),
).slice(0, 10)

function cabinetsWord(n: number): string {
  return n === 1 ? '1 шкаф' : `${n} шкафа`
}

function usesText(use: ColorUse): string {
  const parts: string[] = []
  if (use.carcass > 0) parts.push(`корпус: ${cabinetsWord(use.carcass)}`)
  if (use.fronts > 0) parts.push(`врати и чела: ${cabinetsWord(use.fronts)}`)
  if (use.pieces > 0) parts.push(use.pieces === 1 ? '1 отделен детайл' : `${use.pieces} отделни детайла`)
  return parts.join(' · ')
}

/** The handle the project mostly has, to mark it in the list. */
function usualHandle(cabinets: CabinetInstance[]): PullSku | null {
  const counts = new Map<PullSku, number>()
  for (const cabinet of cabinets) {
    if (isCombinationType(cabinet.typeId) || isWorktopType(cabinet.typeId) || isFridgeType(cabinet.typeId) || isKickType(cabinet.typeId)) continue
    const sku = pullChoiceFrom(cabinet.params).skuFor('')
    counts.set(sku, (counts.get(sku) ?? 0) + 1)
  }
  let best: PullSku | null = null
  for (const [sku, n] of counts) if (!best || n > (counts.get(best) ?? 0)) best = sku
  return best
}

function priceFor(list: CabinetInstance[], pricing: RoomShare['pricing'], round: boolean): number | null {
  if (!pricing?.hardware || !pricing.assemblyTime) return null
  const exact = projectPriceEur(list, pricing.sheets, { hardware: pricing.hardware, assemblyTime: pricing.assemblyTime }, pricing.dailyRateEur ?? 0)
  return exact != null && round ? clientTotalEur(exact) : exact
}

/** Whether this browser has already been asked to try colours on this link. */
function invitedKey(linkId: string) {
  return `sketchcut:colour-invite:${linkId}`
}
function wasInvited(linkId: string): boolean {
  try {
    return localStorage.getItem(invitedKey(linkId)) === '1'
  } catch {
    return false
  }
}
function markInvited(linkId: string) {
  try {
    localStorage.setItem(invitedKey(linkId), '1')
  } catch {
    // Private mode: the card just shows again next time.
  }
}

function ClientRoom({ share, linkId }: { share: RoomShare; linkId: string }) {
  const base = useMemo(() => asCabinetInstances(share), [share])
  const [choices, setChoices] = useState<ClientChoices>(NO_CHOICES)
  // The workshop's ready variants; one that looks just like the project is not offered twice.
  const variants = useMemo(() => (share.room.variants ?? []).filter((variant) => !variantMatches(base, variant)), [share.room.variants, base])
  const variant = choices.variant ? variants.find((item) => item.id === choices.variant) : undefined
  // What the colour groups start from: the project, or the variant the client picked.
  const dressed = useMemo(() => (variant ? applyVariant(base, variant) : base), [base, variant])
  // The colour groups, numbered once for each variant. They keep their number whatever the client picks.
  const groups = useMemo(() => colorsInUse(dressed), [dressed])
  const [extraFinishes, setExtraFinishes] = useState<BoardFinish[]>([])
  const cabinets = useMemo(() => applyClientChoices(base, choices, variants), [base, choices, variants])
  const finishes = useMemo(() => {
    const known = new Set(share.finishes.map((finish) => finish.id))
    return [...share.finishes, ...extraFinishes.filter((finish) => !known.has(finish.id))]
  }, [share.finishes, extraFinishes])

  const [walk, setWalk] = useState(true)
  const [lampOn, setLampOn] = useState(true)
  const [ledOn, setLedOn] = useState(true)
  const hasLed = cabinets.some(hasWallLed)
  // A new quality builds the 3D room again from the start.
  const graphics = useGraphicsQuality()
  const [night, setNight] = useState(false)
  const [menu, setMenu] = useState<'settings' | 'changes' | null>(null)
  const [blindsDown, setBlindsDown] = useState(true)
  const [panel, setPanel] = useState<Panel>(null)
  const [openGroup, setOpenGroup] = useState<string | null>(null)
  const [full, setFull] = useState(false)
  // The welcome card that invites the client to try other colours: once per link on this device
  // (the preview shows it every time, so the owner sees what the client will see).
  const [invite, setInvite] = useState(() => linkId === 'preview' || !wasInvited(linkId))
  // Until the client has opened the colours once, the button glows.
  const [triedColors, setTriedColors] = useState(false)
  // Sending the choice to the person who made the link.
  const canSend = !!share.ownerId && !!share.id
  const [sendOpen, setSendOpen] = useState(false)
  const [clientName, setClientName] = useState('')
  const [clientNote, setClientNote] = useState('')
  const [sendState, setSendState] = useState<'idle' | 'sending' | 'sent'>('idle')
  const [sendError, setSendError] = useState('')

  const pricing = share.pricing
  const canPrice = share.client.showPrice && !!pricing?.hardware && !!pricing.assemblyTime
  const showBoardPrice = share.client.showBoardPrice && !!pricing
  // The final price is a whole 10 €, so it goes without cents.
  const round = share.client.roundTotal === true
  const totalText = (eur: number) => formatEur(eur, round ? 0 : 2)
  const basePrice = useMemo(() => priceFor(base, canPrice ? pricing : undefined, round), [base, canPrice, pricing, round])
  const price = useMemo(() => priceFor(cabinets, canPrice ? pricing : undefined, round), [cabinets, canPrice, pricing, round])
  // Each cabinet's price for one copy, its share of the final price, over it in the 3D room, when the workshop allows it.
  const canCabinetPrice = share.client.showCabinetPrices === true && !!pricing?.hardware && !!pricing.assemblyTime
  const cabinetPrices = useMemo(() => {
    if (!canCabinetPrice) return undefined
    if (!pricing?.hardware || !pricing.assemblyTime) return undefined
    return cabinetPricesEur(
      cabinets,
      pricing.sheets,
      { hardware: pricing.hardware, assemblyTime: pricing.assemblyTime },
      pricing.dailyRateEur ?? 0,
    )
  }, [canCabinetPrice, cabinets, pricing])
  const priceTags = useMemo(() => {
    if (!cabinetPrices) return undefined
    const each = cabinetPrices.each
    const tags: Record<string, string> = {}
    for (const piece of share.room.pieces) {
      const eur = each.get(piece.cabinetId)
      if (eur == null) continue
      const cabinet = cabinets.find((row) => row.id === piece.cabinetId)
      // No price yet, or it comes out of what is left of another worktop: „0 €“ would only confuse.
      if (eur === 0 && cabinet && isWorktopType(cabinet.typeId)) continue
      // Only the kind of cabinet for the client („Нощно шкафче“), not its width.
      const name = cabinet ? (isCombinationType(cabinet.typeId) ? 'Комбинация' : (getCabinetType(cabinet.typeId)?.name ?? cabinet.name)) : ''
      // The client buys the fridge: this is only the price for putting it in place.
      const what = cabinet && isFridgeType(cabinet.typeId) ? `${name}, само слагане` : name
      tags[piece.cabinetId] = name ? `${what} · ${formatEur(eur)}` : formatEur(eur)
    }
    return tags
  }, [cabinetPrices, share.room.pieces, cabinets])
  const boardPrice = (finishId: string) =>
    pricing ? sheetForFinish(pricing.sheets, finishId, [...(pricing.hardware?.boardFinishes ?? []), ...finishes]).priceEur : null

  useEffect(() => {
    const onChange = () => setFull(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])

  // Quick keys on a computer: L lamp, N day or night. Esc closes an open panel.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (target && ['INPUT', 'SELECT', 'TEXTAREA'].includes(target.tagName)) return
      if (event.ctrlKey || event.metaKey || event.altKey) return
      if (event.code === 'KeyL') setLampOn((on) => !on)
      else if (event.code === 'KeyN') setNight((on) => !on)
      else if (event.key === 'Escape' && !document.pointerLockElement && !walkJustUnlocked()) setPanel(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const canFull = typeof document !== 'undefined' && !!document.documentElement.requestFullscreen
  const toggleFull = () => {
    if (document.fullscreenElement) void document.exitFullscreen?.()
    else void document.documentElement.requestFullscreen?.().catch(() => {})
  }

  const pickColor = (from: string, to: string) => {
    const finish = to ? resolveBoardFinish(finishes, to) : undefined
    if (finish && !finishes.some((row) => row.id === finish.id)) setExtraFinishes((rows) => [...rows, finish])
    setChoices((now) => {
      const colors = { ...now.colors }
      if (to === from) delete colors[from]
      else colors[from] = to
      return { ...now, colors }
    })
  }
  const closeInvite = (tryColors: boolean) => {
    setInvite(false)
    markInvited(linkId)
    if (tryColors && variants.length > 0) {
      setPanel('variants')
      setTriedColors(true)
    } else if (tryColors) {
      setPanel('colors')
      setTriedColors(true)
      // The first colour group open at once, so the swatches are right there.
      if (groups.length > 0) setOpenGroup(groups[0]!.finishId)
    }
  }
  const send = async () => {
    if (!share.ownerId || !share.id || sendState === 'sending') return
    if (!clientName.trim()) {
      setSendError('Напишете името си, за да знам от кого е.')
      return
    }
    setSendState('sending')
    setSendError('')
    try {
      await sendClientChoices({
        ownerId: share.ownerId,
        shareId: share.id,
        name: clientName,
        note: clientNote,
        choices,
        price: canPrice ? price : null,
        variantName: variant?.name ?? '',
      })
      setSendState('sent')
    } catch (error) {
      setSendState('idle')
      setSendError(error instanceof Error && error.message ? error.message : 'Не се изпрати. Опитайте пак.')
    }
  }
  const openSend = () => {
    setSendError('')
    if (sendState === 'sent') setSendState('idle')
    setSendOpen(true)
  }
  const [studio, setStudio] = useState<RoomStudio | null>(null)
  const [noticeSlot, setNoticeSlot] = useState<HTMLElement | null>(null)
  const pickHandle = (sku: PullSku | null) => setChoices((now) => ({ ...now, handle: sku }))
  const pickHinges = (motion: Motion | null) => setChoices((now) => ({ ...now, hinges: motion }))
  const pickSlides = (motion: Motion | null) => setChoices((now) => ({ ...now, slides: motion }))
  const usual = useMemo(() => usualHandle(base), [base])
  // Which choices make sense here: hinges only with doors, slides only with drawers.
  const fittings = useMemo(() => projectFittings(base), [base])
  const changed =
    Object.keys(choices.colors).length > 0 ||
    choices.handle !== null ||
    choices.variant !== null ||
    !!choices.hinges ||
    !!choices.slides
  // Another variant: its own colours from the start, the client's swaps begin again; the handle stays.
  const pickVariant = (id: string | null) => {
    setOpenGroup(null)
    setChoices((now) => ({ ...now, variant: id, colors: {} }))
  }
  const diff = price != null && basePrice != null ? price - basePrice : null

  // Opening a side panel from the «Смени» menu also folds the menu away.
  const openPanel = (next: Exclude<Panel, null>) => {
    setMenu(null)
    setPanel((now) => (now === next ? null : next))
  }

  const colourPanels = [
    ...(variants.length > 0 ? [{ id: 'variants', label: 'Варианти', title: 'Готовите варианти на цветовете', Icon: Layers } as const] : []),
    ...(groups.length > 0 ? [{ id: 'colors', label: 'Цветове', title: 'Виж мебелите в други цветове', Icon: Palette } as const] : []),
  ]

  const bar = (
    <div className="pointer-events-auto flex max-w-full flex-wrap items-center gap-1 rounded-xl bg-black/55 p-1 text-white shadow-lg backdrop-blur-sm">
      <BarButton
        on={walk}
        label={walk ? 'Разходка' : 'Отгоре'}
        title={walk ? 'Ходиш из стаята. Натисни, за да я гледаш отгоре и да я въртиш.' : 'Гледаш отгоре. Натисни, за да ходиш из стаята.'}
        onClick={() => setWalk((on) => !on)}
      >
        {walk ? <Footprints className="h-4 w-4" /> : <Rotate3d className="h-4 w-4" />}
      </BarButton>
      <BarMenu
        open={menu === 'settings'}
        onOpenChange={(open) => setMenu(open ? 'settings' : null)}
        label="Настройки"
        title="Лампа, ден или нощ, щори, графика"
        icon={<Settings2 className="h-4 w-4" />}
      >
        <BarButton wide on={lampOn} label="Лампа" title="Лампата на тавана (L)" onClick={() => setLampOn((on) => !on)}>
          {lampOn ? <Lightbulb className="h-4 w-4" /> : <LightbulbOff className="h-4 w-4" />}
        </BarButton>
        {hasLed && (
          <BarButton wide on={ledOn} label="Лед" title="Лед осветлението под горните шкафове" onClick={() => setLedOn((on) => !on)}>
            {ledOn ? <Lightbulb className="h-4 w-4" /> : <LightbulbOff className="h-4 w-4" />}
          </BarButton>
        )}
        <BarButton wide on={!night} label={night ? 'Нощ' : 'Ден'} title="Ден или нощ навън (N)" onClick={() => setNight((on) => !on)}>
          {night ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
        </BarButton>
        <BarButton
          wide
          on={blindsDown}
          label={blindsDown ? 'Щори: долу' : 'Щори: горе'}
          title="Щорите на всички прозорци. Една по една: кликни прозореца."
          onClick={() => setBlindsDown((down) => !down)}
        >
          <Blinds className="h-4 w-4" />
        </BarButton>
        <GraphicsQualityButton className="flex w-full items-center gap-1.5 rounded-lg px-2 py-1.5 text-[13px] whitespace-nowrap text-white hover:bg-white/15 disabled:opacity-60 md:px-2.5 md:py-2 md:text-sm" />
      </BarMenu>
      <BarMenu
        open={menu === 'changes'}
        onOpenChange={(open) => setMenu(open ? 'changes' : null)}
        label="Смени"
        alignRight
        title="Варианти, цветове, дръжки, панти и водачи"
        icon={<Palette className="h-4 w-4" />}
        on={panel === 'variants' || panel === 'colors' || panel === 'handles' || panel === 'shopping'}
        glow={!triedColors && (variants.length > 0 || groups.length > 0) && !panel}
      >
        {colourPanels.map(({ id, label, title, Icon }) => (
          <BarButton
            key={id}
            wide
            on={panel === id}
            label={label}
            title={title}
            onClick={() => {
              setTriedColors(true)
              openPanel(id)
            }}
          >
            <Icon className="h-4 w-4" />
          </BarButton>
        ))}
        <BarButton wide on={panel === 'handles'} label="Дръжки" onClick={() => openPanel('handles')}>
          <GripHorizontal className="h-4 w-4" />
        </BarButton>
        {share.shopping && (
          <BarButton
            wide
            on={panel === 'shopping'}
            label="Материали"
            title="Списък за пазаруване с цените: плочи, кант, фурнитура"
            onClick={() => openPanel('shopping')}
          >
            <ShoppingCart className="h-4 w-4" />
          </BarButton>
        )}
        {canFull && (
          <BarButton wide on={full} label={full ? 'Изход от цял екран' : 'Цял екран'} title="Цял екран" onClick={toggleFull}>
            {full ? <Minimize className="h-4 w-4" /> : <Maximize className="h-4 w-4" />}
          </BarButton>
        )}
      </BarMenu>
      {share.offer && (
        <BarButton
          on={panel === 'offer'}
          label="Оферта"
          title="Офертата: материали, капаро, изработка, крайна цена и срок"
          onClick={() => openPanel('offer')}
        >
          <FileText className="h-4 w-4" />
        </BarButton>
      )}
    </div>
  )

  const priceBox = canPrice && (
    <div className="pointer-events-auto rounded-xl bg-white/90 px-3 py-1.5 text-right text-neutral-900 shadow-lg">
      <p className="text-[11px] leading-tight text-neutral-600">Цена</p>
      <p className="text-base font-semibold tabular-nums leading-tight">{price != null ? totalText(price) : '—'}</p>
      {diff != null && Math.abs(diff) > 0.005 && basePrice != null && (
        <p className="text-[11px] leading-tight text-neutral-600">
          беше {totalText(basePrice)} ·{' '}
          <span className={diff > 0 ? 'text-red-600' : 'text-emerald-700'}>
            {diff > 0 ? '+' : '−'}
            {totalText(Math.abs(diff))}
          </span>
        </p>
      )}
    </div>
  )

  const colorsPanel = (
    <div className="flex flex-col gap-2 text-sm">
      <p className="text-xs text-neutral-600">
        Всеки цвят е група: смениш ли го, сменя се навсякъде, където е в мебелите — корпуси, врати и отделни детайли.
      </p>
      {groups.map((group, index) => {
        const current = choices.colors[group.finishId] ?? group.finishId
        const finish = current ? resolveBoardFinish(finishes, current) : undefined
        const name = current === PLAIN_BOARD ? 'Обикновена плоча' : (finish?.name ?? current)
        const isOpen = openGroup === group.finishId
        const code = kronospanCodeFromFinish({ id: current })
        const surfaces = kronospanBoardsFor(code).filter((board) => !boardNeedsPrice(board))
        const original = group.finishId ? resolveBoardFinish(finishes, group.finishId) : undefined
        return (
          <div key={group.finishId || 'plain'} className="rounded-lg border border-neutral-300 p-2">
            <button
              type="button"
              className="flex w-full items-center gap-2 text-left"
              aria-expanded={isOpen}
              onClick={() => setOpenGroup(isOpen ? null : group.finishId)}
            >
              <Swatch finish={finish} />
              <span className="min-w-0 flex-1">
                <span className="block font-medium">
                  Цвят {index + 1}: <span className="font-normal">{name}</span>
                </span>
                <span className="block text-xs text-neutral-600">{usesText(group)}</span>
                {showBoardPrice && (
                  <span className="block text-xs text-neutral-600">Плоча: {kronospanPriceLabel(boardPrice(current) ?? 0)}</span>
                )}
              </span>
              <span className="text-xs text-neutral-600">{isOpen ? 'Скрий' : 'Смени'}</span>
            </button>
            {isOpen && (
              <div className="mt-2">
                {current !== group.finishId && (
                  <button
                    type="button"
                    className="mb-2 flex w-full items-center gap-2 rounded-md border border-neutral-300 px-2 py-1 text-left text-xs"
                    onClick={() => pickColor(group.finishId, group.finishId)}
                  >
                    <Swatch finish={original} small />
                    Върни цвета от проекта
                  </button>
                )}
                {surfaces.length > 1 && (
                  <div className="mb-2 flex flex-wrap gap-1">
                    {surfaces.map((board) => {
                      const boardId = kronospanBoardId(board)
                      return (
                        <button
                          key={boardId}
                          type="button"
                          className={cn('rounded border border-neutral-300 px-2 py-1 text-xs', current === boardId && 'ring-2 ring-neutral-900')}
                          onClick={() => pickColor(group.finishId, boardId)}
                        >
                          {board.surfaceLabel}
                          {showBoardPrice ? ` · ${kronospanPriceLabel(board.priceEur)}` : ''}
                        </button>
                      )
                    })}
                  </div>
                )}
                <div className="max-h-[38vh] overflow-y-auto pr-1">
                  {BOARD_BRANDS.map((brand) => (
                  <div key={brand.id} className="mb-3">
                  <p className="mb-1 text-sm font-semibold text-neutral-900">{brand.name}</p>
                  {KRONOSPAN_GROUP_ORDER.map((kind) => {
                    const items = SWATCHES.filter((swatch) => swatch.brand === brand.id && swatch.group === kind)
                    if (items.length === 0) return null
                    return (
                      <div key={kind} className="mb-2">
                        <p className="mb-1 text-xs font-medium text-neutral-700">{kind}</p>
                        <div className="flex flex-wrap gap-1">
                          {items.map((swatch) => {
                            const board = defaultKronospanBoard(swatch.code) ?? swatch
                            const boardId = kronospanBoardId(board)
                            const chosen = code === swatch.code
                            return (
                              <button
                                key={swatch.code}
                                type="button"
                                title={`${brand.name} ${swatch.code} ${swatch.name}${showBoardPrice ? ` · ${kronospanPriceLabel(board.priceEur)}` : ''}`}
                                aria-label={`${brand.name} ${swatch.code} ${swatch.name}`}
                                className={cn(
                                  'h-10 w-10 overflow-hidden rounded border border-neutral-300',
                                  chosen && 'ring-2 ring-neutral-900 ring-offset-1',
                                )}
                                onClick={() => pickColor(group.finishId, boardId)}
                              >
                                {swatch.image ? (
                                  <img src={swatch.image} alt="" className="h-full w-full object-cover" loading="lazy" />
                                ) : (
                                  <span className="block h-full w-full" style={{ background: swatch.color }} />
                                )}
                              </button>
                            )
                          })}
                        </div>
                      </div>
                    )
                  })}
                  </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )
      })}
    </div>
  )

  const variantRow = (id: string | null, name: string, finishIds: string[], list: CabinetInstance[]) => {
    const rowPrice = canPrice ? priceFor(list, pricing, round) : null
    const chosen = choices.variant === id
    return (
      <button
        key={id ?? 'project'}
        type="button"
        aria-pressed={chosen}
        className={cn(
          'flex w-full items-center gap-2 rounded-lg border p-2 text-left',
          chosen ? 'border-neutral-900 ring-2 ring-neutral-900' : 'border-neutral-300 hover:bg-neutral-50',
        )}
        onClick={() => pickVariant(id)}
      >
        <span className="flex shrink-0 -space-x-1.5">
          {finishIds.slice(0, 4).map((finishId) => (
            <Swatch key={finishId} finish={resolveBoardFinish(finishes, finishId)} />
          ))}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-medium">{name}</span>
          {rowPrice != null && <span className="block text-xs text-neutral-600 tabular-nums">{totalText(rowPrice)}</span>}
        </span>
        {chosen && <span className="text-xs">✓</span>}
      </button>
    )
  }
  const variantsPanel = (
    <div className="flex flex-col gap-2 text-sm">
      <p className="text-xs text-neutral-600">
        Готови варианти на цветовете. Изберете един и после, ако искате, сменете още цветове от «Цветове».
      </p>
      {variantRow(
        null,
        'Както е в проекта',
        colorsInUse(base).map((use) => use.finishId).filter(Boolean),
        base,
      )}
      {variants.map((item) => variantRow(item.id, item.name, variantFinishIds(item), applyVariant(base, item)))}
    </div>
  )

  const motionRow = (label: string, value: Motion | null, project: Motion | null, onPick: (m: Motion | null) => void) => (
    <div className="flex flex-col gap-1.5">
      <p className="font-medium">{label}</p>
      <ChoiceRow chosen={value === null} onClick={() => onPick(null)}>
        Както е в проекта{project ? ` (${project === 'soft' ? 'с плавно прибиране' : 'обикновени'})` : ''}
      </ChoiceRow>
      <ChoiceRow chosen={value === 'soft'} onClick={() => onPick('soft')}>
        С плавно прибиране <span className="text-xs opacity-70">— затварят се тихо, без удар</span>
      </ChoiceRow>
      <ChoiceRow chosen={value === 'normal'} onClick={() => onPick('normal')}>
        Обикновени <span className="text-xs opacity-70">— по-евтини</span>
      </ChoiceRow>
    </div>
  )

  const handlesPanel = (
    <div className="flex flex-col gap-4 text-sm">
      <div className="flex flex-col gap-1.5">
        <p className="font-medium">Дръжка</p>
        <p className="text-xs text-neutral-600">Една дръжка на всички врати и чекмеджета.</p>
        {studio && (
          <button
            type="button"
            className="flex items-center justify-center gap-1.5 rounded-lg border border-neutral-300 px-3 py-2 font-medium hover:bg-neutral-50"
            onClick={() => studio.showPull()}
          >
            <ZoomIn className="h-4 w-4" />
            Виж дръжката отблизо на мебелите
          </button>
        )}
        <ChoiceRow chosen={choices.handle === null} onClick={() => pickHandle(null)}>
          {usual ? (
            <span className="flex items-center gap-1">
              Както е в проекта: <PullBadge sku={usual} showPrice={false} />
            </span>
          ) : (
            'Както е в проекта'
          )}
        </ChoiceRow>
        <PullCatalog value={choices.handle} showPrices={canPrice} onPick={(sku) => pickHandle(sku)} />
      </div>
      {fittings.doors && motionRow('Панти на вратите', choices.hinges ?? null, fittings.hinges, pickHinges)}
      {fittings.drawers && motionRow('Водачи на чекмеджетата', choices.slides ?? null, fittings.slides, pickSlides)}
    </div>
  )

  return (
    <div className="fixed inset-0 flex flex-col bg-[#c9d3dc] text-neutral-900 md:flex-row" role="region" aria-label="Стая">
      <div className="relative min-h-0 min-w-0 flex-1">
        <RoomPhoto
          key={graphics}
          room={share.room}
          cabinets={cabinets}
          finishes={finishes}
          bare
          heightClass="h-full"
          lighting={{ lamp: lampOn, night, blinds: blindsDown, led: ledOn }}
          walk={walk}
          sizes={false}
          photoButton={false}
          tags={priceTags}
          onStudio={setStudio}
          noticeSlot={noticeSlot}
        />
        <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex flex-col gap-2 p-2 pt-[max(0.5rem,env(safe-area-inset-top))]">
          <div className="relative z-10 flex flex-wrap items-start justify-between gap-2 md:flex-nowrap">
            {bar}
            {priceBox}
          </div>
          <div ref={setNoticeSlot} />
        </div>
        {invite && groups.length > 0 && (
          <div className="absolute inset-0 z-20 flex items-end justify-center bg-black/25 p-3 pb-[max(1rem,env(safe-area-inset-bottom))] md:items-center">
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="colour-invite-title"
              className="w-full max-w-sm rounded-2xl bg-white p-4 text-neutral-900 shadow-2xl"
            >
              <div className="mb-2 flex items-center gap-2">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-amber-100 text-amber-800">
                  <Palette className="h-5 w-5" />
                </span>
                <h2 id="colour-invite-title" className="text-base font-semibold">
                  Това са вашите мебели
                </h2>
              </div>
              <p className="text-sm text-neutral-700">
                Разходете се из стаята, отворете вратите и чекмеджетата. Искате ли да ги видите и в други цветове? Изберете
                цвят и той се сменя веднага навсякъде, където е{canPrice ? ', а цената отгоре се обновява' : ''}.
                {variants.length > 0 &&
                  ` Подготвил съм ${variants.length === 1 ? 'още един вариант' : `${variants.length} варианта`} — в бутона «Варианти».`}
                {canSend && ' Като харесате нещо, натиснете «Изпрати избора» долу вдясно и ще видя избора ви.'}
              </p>
              <div className="mt-3 flex flex-wrap gap-1" aria-hidden>
                {INVITE_SWATCHES.map((swatch) => (
                  <span key={swatch.code} className="h-7 w-7 overflow-hidden rounded border border-neutral-300">
                    <img src={swatch.image} alt="" className="h-full w-full object-cover" />
                  </span>
                ))}
              </div>
              <div className="mt-4 flex flex-col gap-2 sm:flex-row-reverse">
                <button
                  type="button"
                  autoFocus
                  className="flex-1 rounded-lg bg-neutral-900 px-3 py-2 text-sm font-medium text-white"
                  onClick={() => closeInvite(true)}
                >
                  Пробвай други цветове
                </button>
                <button
                  type="button"
                  className="flex-1 rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                  onClick={() => closeInvite(false)}
                >
                  Само да разгледам
                </button>
              </div>
              <p className="mt-2 text-center text-[11px] text-neutral-500">Винаги може от бутона «Цветове» горе.</p>
            </div>
          </div>
        )}
        <div className="pointer-events-none absolute right-2 bottom-2 z-10 flex flex-col items-end gap-1.5 pb-[env(safe-area-inset-bottom)]">
          {changed && (
            <button
              type="button"
              className="pointer-events-auto rounded-lg bg-white/90 px-3 py-1.5 text-xs shadow"
              onClick={() => setChoices(NO_CHOICES)}
            >
              Върни всичко както е в проекта
            </button>
          )}
          <button
            type="button"
            className={cn(
              'pointer-events-auto flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium shadow-lg',
              changed ? 'bg-amber-500 text-neutral-950' : 'bg-neutral-900/85 text-white',
            )}
            onClick={openSend}
          >
            <Send className="h-4 w-4" />
            {sendState === 'sent' ? 'Изпратено ✓' : 'Изпрати избора'}
          </button>
        </div>
        {sendOpen && (
          <div className="absolute inset-0 z-30 flex items-end justify-center bg-black/30 p-3 pb-[max(1rem,env(safe-area-inset-bottom))] md:items-center">
            <div role="dialog" aria-modal="true" aria-labelledby="send-title" data-sheet className="max-h-full w-full max-w-sm overflow-y-auto rounded-2xl bg-white px-4 pb-4 text-neutral-900 shadow-2xl">
              <SheetBar className="-mx-4 mb-2 bg-white px-4 pt-2" lineClassName="md:hidden" onClose={() => setSendOpen(false)}>
              <div className="flex items-center justify-between">
                <h2 id="send-title" className="text-base font-semibold">
                  {sendState === 'sent' ? 'Изпратено' : 'Изпрати избора'}
                </h2>
                <button type="button" className="rounded p-1 hover:bg-neutral-100" aria-label="Затвори" onClick={() => setSendOpen(false)}>
                  <X className="h-5 w-5" />
                </button>
              </div>
              </SheetBar>
              {sendState === 'sent' ? (
                <>
                  <p className="text-sm text-neutral-700">Благодаря! Изборът ви е получен. Ако смените нещо, може да изпратите пак.</p>
                  <button type="button" className="mt-4 w-full rounded-lg bg-neutral-900 px-3 py-2 text-sm font-medium text-white" onClick={() => setSendOpen(false)}>
                    Добре
                  </button>
                </>
              ) : (
                <>
                  <ul className="mb-3 space-y-1 text-sm text-neutral-700">
                    {variant && <li>Вариант: <span className="font-medium">{variant.name}</span></li>}
                    {Object.keys(choices.colors).length === 0 && <li>Цветовете: {variant ? 'както са във варианта' : 'както са в проекта'}</li>}
                    {Object.entries(choices.colors).map(([from, to]) => (
                      <li key={from} className="flex items-center gap-1.5">
                        <Swatch finish={from ? resolveBoardFinish(finishes, from) : undefined} small />
                        <span>→</span>
                        <Swatch finish={to ? resolveBoardFinish(finishes, to) : undefined} small />
                        <span className="min-w-0 truncate">{to === PLAIN_BOARD ? 'Обикновена плоча' : (resolveBoardFinish(finishes, to)?.name ?? to)}</span>
                      </li>
                    ))}
                    <li>Дръжки: {choices.handle ? pullName(choices.handle) : 'както са в проекта'}</li>
                    {choices.hinges && <li>Панти: {choices.hinges === 'soft' ? 'с плавно прибиране' : 'обикновени'}</li>}
                    {choices.slides && <li>Водачи: {choices.slides === 'soft' ? 'с плавно прибиране' : 'обикновени'}</li>}
                    {canPrice && price != null && <li>Цена: {totalText(price)}</li>}
                  </ul>
                  <label className="block text-sm">
                    Вашето име
                    <input
                      value={clientName}
                      maxLength={80}
                      autoComplete="name"
                      className="mt-1 w-full rounded-md border border-neutral-300 px-2 py-1.5 text-sm"
                      onChange={(event) => setClientName(event.target.value)}
                    />
                  </label>
                  <label className="mt-2 block text-sm">
                    Бележка (по желание)
                    <textarea
                      value={clientNote}
                      maxLength={1000}
                      rows={3}
                      placeholder="Например: харесва ми, но искам по-светли врати"
                      className="mt-1 w-full rounded-md border border-neutral-300 px-2 py-1.5 text-sm"
                      onChange={(event) => setClientNote(event.target.value)}
                    />
                  </label>
                  {!canSend && <p className="mt-2 text-xs text-neutral-600">Това е прегледът: от тук не се праща. Клиентът ще може от своя линк.</p>}
                  {sendError && <p className="mt-2 text-sm text-red-700">{sendError}</p>}
                  <button
                    type="button"
                    disabled={!canSend || sendState === 'sending'}
                    className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg bg-neutral-900 px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
                    onClick={() => void send()}
                  >
                    <Send className="h-4 w-4" />
                    {sendState === 'sending' ? 'Изпраща се…' : 'Изпрати'}
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </div>
      {panel && (
        <aside
          data-sheet
          className="max-h-[55dvh] w-full shrink-0 overflow-y-auto border-t border-neutral-300 bg-white px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:max-h-none md:w-80 md:border-t-0 md:border-l"
          aria-label={PANEL_TITLE[panel]}
        >
          {/* Stays on top while the list scrolls; on a phone it is pulled down to close the panel. */}
          <SheetBar className="-mx-3 mb-2 bg-white px-3 pt-2 pb-1 shadow-[0_1px_0_#e5e5e5]" lineClassName="md:hidden" onClose={() => setPanel(null)}>
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">{PANEL_TITLE[panel]}</h2>
              <button type="button" className="-mr-1.5 rounded p-2 hover:bg-neutral-100" aria-label="Затвори" onClick={() => setPanel(null)}>
                <X className="h-5 w-5" />
              </button>
            </div>
          </SheetBar>
          {panel === 'variants'
            ? variantsPanel
            : panel === 'colors'
              ? colorsPanel
              : panel === 'offer' && share.offer
                ? <OfferView offer={share.offer} linkId={linkId} />
              : panel === 'shopping' && share.shopping
                ? <ShoppingListView list={share.shopping} />
                : handlesPanel}
        </aside>
      )}
    </div>
  )
}

function BarButton({
  on,
  label,
  title,
  glow = false,
  wide = false,
  onClick,
  children,
}: {
  on: boolean
  label: string
  /** A row inside a «Настройки»/«Смени» menu: as wide as the menu. */
  wide?: boolean
  title?: string
  /** Draws the eye: a soft pulsing ring, for something the client has not tried yet. */
  glow?: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      title={title ?? label}
      className={cn(
        'flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[13px] whitespace-nowrap md:px-2.5 md:py-2 md:text-sm',
        on ? 'bg-white text-neutral-900' : 'text-white hover:bg-white/15',
        glow && 'bg-amber-500/80 ring-2 ring-amber-300 motion-safe:animate-pulse',
        wide && 'w-full',
      )}
      onClick={onClick}
    >
      {children}
      <span>{label}</span>
    </button>
  )
}

/**
 * A bar button that folds a few others away: «Настройки» and «Смени». Its rows stay mounted while
 * it is closed (only hidden), so a photo being taken or the graphics menu are not cut off.
 */
function BarMenu({
  open,
  onOpenChange,
  label,
  title,
  icon,
  on = false,
  glow = false,
  alignRight = false,
  children,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  label: string
  title?: string
  icon: ReactNode
  /** Something inside it is showing (a side panel), so the button is lit too. */
  on?: boolean
  glow?: boolean
  /** Opens to the left of the button's right edge, for a button near the screen's right side. */
  alignRight?: boolean
  children: ReactNode
}) {
  const boxRef = useRef<HTMLDivElement>(null)
  // A tap anywhere else closes it; not a tap in a menu or window one of its rows opened.
  useEffect(() => {
    if (!open) return
    const away = (event: PointerEvent) => {
      const target = event.target as Element | null
      if (!target || boxRef.current?.contains(target)) return
      if (target.closest?.('[role="menu"], [role="dialog"]')) return
      onOpenChange(false)
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onOpenChange(false)
    }
    document.addEventListener('pointerdown', away)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', away)
      document.removeEventListener('keydown', escape)
    }
  }, [open, onOpenChange])

  return (
    <div ref={boxRef} className="relative">
      <button
        type="button"
        aria-haspopup="true"
        aria-expanded={open}
        title={title ?? label}
        className={cn(
          'flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[13px] whitespace-nowrap md:px-2.5 md:py-2 md:text-sm',
          open || on ? 'bg-white text-neutral-900' : 'text-white hover:bg-white/15',
          glow && !open && 'bg-amber-500/80 ring-2 ring-amber-300 motion-safe:animate-pulse',
        )}
        onClick={() => onOpenChange(!open)}
      >
        {icon}
        <span>{label}</span>
        <ChevronDown className={cn('h-3.5 w-3.5 opacity-70 transition-transform', open && 'rotate-180')} />
      </button>
      <div
        className={cn(
          'absolute top-full z-30 mt-1 flex min-w-44 flex-col gap-0.5 rounded-xl bg-neutral-900/90 p-1 text-white shadow-xl',
          alignRight ? 'right-0' : 'left-0',
          !open && 'hidden',
        )}
      >
        {children}
      </div>
    </div>
  )
}

function ChoiceRow({ chosen, onClick, children }: { chosen: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={chosen}
      className={cn(
        'rounded-lg border px-3 py-2 text-left',
        chosen ? 'border-neutral-900 bg-neutral-900 text-white' : 'border-neutral-300 hover:bg-neutral-50',
      )}
      onClick={onClick}
    >
      {children}
    </button>
  )
}

function Swatch({ finish, small = false }: { finish: BoardFinish | undefined; small?: boolean }) {
  return (
    <span
      aria-hidden
      className={cn('shrink-0 overflow-hidden rounded border border-neutral-300', small ? 'h-5 w-5' : 'h-9 w-9')}
      style={{ background: finish?.color ?? '#c4a574' }}
    >
      {finish?.image ? <img src={finish.image} alt="" className="h-full w-full object-cover" /> : null}
    </span>
  )
}

/** Whether the project has doors and drawers, and which hinges and slides it has now. */
function projectFittings(cabinets: CabinetInstance[]): { doors: boolean; drawers: boolean; hinges: Motion | null; slides: Motion | null } {
  let hingeSoft = 0
  let hingeNormal = 0
  let slideSoft = 0
  let slideNormal = 0
  for (const cabinet of cabinets) {
    try {
      for (const item of generateCabinet(cabinet.typeId, cabinet.params, undefined, cabinets).hardware) {
        const id = item.id ?? ''
        if (/^hinge/.test(id)) {
          if (/normal/.test(id)) hingeNormal += item.quantity
          else hingeSoft += item.quantity
        } else if (id.startsWith('slide-')) {
          if (id.startsWith('slide-soft')) slideSoft += item.quantity
          else slideNormal += item.quantity
        }
      }
    } catch {
      // A cabinet that cannot be built has nothing to choose.
    }
  }
  const most = (soft: number, normal: number): Motion | null => (soft + normal === 0 ? null : soft >= normal ? 'soft' : 'normal')
  return {
    doors: hingeSoft + hingeNormal > 0,
    drawers: slideSoft + slideNormal > 0,
    hinges: most(hingeSoft, hingeNormal),
    slides: most(slideSoft, slideNormal),
  }
}
