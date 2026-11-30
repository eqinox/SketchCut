import { useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  Blinds,
  DoorClosed,
  DoorOpen,
  Footprints,
  GripHorizontal,
  Lightbulb,
  LightbulbOff,
  Maximize,
  Minimize,
  Moon,
  Palette,
  Rotate3d,
  Sun,
  X,
} from 'lucide-react'
import { RoomPhoto } from '@/components/RoomPhoto'
import { sheetForFinish, type BoardFinish } from '@/lib/board-finishes'
import { formatEur } from '@/lib/cabinets'
import { PULL_CHOICES, pullChoiceFrom, type PullSku } from '@/lib/cabinets/pulls'
import { isCombinationType } from '@/lib/cabinets/compose'
import { applyClientChoices, NO_CHOICES, type ClientChoices } from '@/lib/client-room'
import {
  KRONOSPAN_BOARDS,
  KRONOSPAN_GROUP_ORDER,
  defaultKronospanBoard,
  kronospanBoardId,
  kronospanBoardsFor,
  kronospanCodeFromFinish,
  kronospanPriceLabel,
  resolveBoardFinish,
  type KronospanBoard,
} from '@/lib/kronospan-color'
import { colorsInUse, PLAIN_BOARD, type ColorUse } from '@/lib/project-colors'
import { projectPriceEur } from '@/lib/project-price'
import { asCabinetInstances, fetchRoomShare, loadPreview, type RoomShare } from '@/lib/room-share'
import type { RoomStudio } from '@/lib/view3d/room-photo'
import { walkJustUnlocked } from '@/lib/view3d/walk'
import { cn } from '@/lib/utils'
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

  if (state === 'ready' && share) return <ClientRoom share={share} />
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
  if (share) return <ClientRoom share={share} />
  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-[#e7e1d6] px-4 text-center text-sm text-neutral-900">
      <p>Няма стая за преглед. Натисни «Виж като клиента» в SketchCut.</p>
    </div>
  )
}

type Panel = 'colors' | 'handles' | null

const SWATCHES: KronospanBoard[] = (() => {
  const seen = new Set<string>()
  const out: KronospanBoard[] = []
  for (const board of KRONOSPAN_BOARDS) {
    if (seen.has(board.code) || !board.image) continue
    seen.add(board.code)
    out.push(board)
  }
  return out
})()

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
    if (isCombinationType(cabinet.typeId)) continue
    const sku = pullChoiceFrom(cabinet.params).skuFor('')
    counts.set(sku, (counts.get(sku) ?? 0) + 1)
  }
  let best: PullSku | null = null
  for (const [sku, n] of counts) if (!best || n > (counts.get(best) ?? 0)) best = sku
  return best
}

function priceFor(list: CabinetInstance[], pricing: RoomShare['pricing']): number | null {
  if (!pricing?.hardware || !pricing.assemblyTime) return null
  return projectPriceEur(list, pricing.sheets, { hardware: pricing.hardware, assemblyTime: pricing.assemblyTime }, pricing.dailyRateEur ?? 0)
}

function ClientRoom({ share }: { share: RoomShare }) {
  const base = useMemo(() => asCabinetInstances(share), [share])
  // The project's own colour groups, numbered once. They keep their number whatever the client picks.
  const groups = useMemo(() => colorsInUse(base), [base])
  const [choices, setChoices] = useState<ClientChoices>(NO_CHOICES)
  const [extraFinishes, setExtraFinishes] = useState<BoardFinish[]>([])
  const cabinets = useMemo(() => applyClientChoices(base, choices), [base, choices])
  const finishes = useMemo(() => {
    const known = new Set(share.finishes.map((finish) => finish.id))
    return [...share.finishes, ...extraFinishes.filter((finish) => !known.has(finish.id))]
  }, [share.finishes, extraFinishes])

  const [studio, setStudio] = useState<RoomStudio | null>(null)
  const [walk, setWalk] = useState(true)
  const [lampOn, setLampOn] = useState(true)
  const [night, setNight] = useState(false)
  const [blindsDown, setBlindsDown] = useState(true)
  const [panel, setPanel] = useState<Panel>(null)
  const [openGroup, setOpenGroup] = useState<string | null>(null)
  const [anyOpen, setAnyOpen] = useState(false)
  const [full, setFull] = useState(false)

  const pricing = share.pricing
  const canPrice = share.client.showPrice && !!pricing?.hardware && !!pricing.assemblyTime
  const showBoardPrice = share.client.showBoardPrice && !!pricing
  const basePrice = useMemo(() => priceFor(base, canPrice ? pricing : undefined), [base, canPrice, pricing])
  const price = useMemo(() => priceFor(cabinets, canPrice ? pricing : undefined), [cabinets, canPrice, pricing])
  const boardPrice = (finishId: string) =>
    pricing ? sheetForFinish(pricing.sheets, finishId, [...(pricing.hardware?.boardFinishes ?? []), ...finishes]).priceEur : null

  // Whether any door is open, for the one button that opens or shuts them all.
  useEffect(() => {
    if (!studio) return
    const read = () => setAnyOpen(studio.fronts().some((front) => front.open))
    read()
    return studio.subscribe(read)
  }, [studio])

  useEffect(() => {
    const onChange = () => setFull(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])

  const toggleAll = () => {
    if (!studio) return
    studio.setAllFronts(!anyOpen)
  }

  // Quick keys on a computer: L lamp, N day or night, O doors. Esc closes an open panel.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (target && ['INPUT', 'SELECT', 'TEXTAREA'].includes(target.tagName)) return
      if (event.ctrlKey || event.metaKey || event.altKey) return
      if (event.code === 'KeyL') setLampOn((on) => !on)
      else if (event.code === 'KeyN') setNight((on) => !on)
      else if (event.code === 'KeyO') toggleAll()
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
  const pickHandle = (sku: PullSku | null) => setChoices((now) => ({ ...now, handle: sku }))
  const usual = useMemo(() => usualHandle(base), [base])
  const changed = Object.keys(choices.colors).length > 0 || choices.handle !== null
  const diff = price != null && basePrice != null ? price - basePrice : null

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
      <BarButton on={lampOn} label={lampOn ? 'Лампа' : 'Лампа'} title="Лампата на тавана (L)" onClick={() => setLampOn((on) => !on)}>
        {lampOn ? <Lightbulb className="h-4 w-4" /> : <LightbulbOff className="h-4 w-4" />}
      </BarButton>
      <BarButton on={!night} label={night ? 'Нощ' : 'Ден'} title="Ден или нощ навън (N)" onClick={() => setNight((on) => !on)}>
        {night ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
      </BarButton>
      <BarButton
        on={blindsDown}
        label={blindsDown ? 'Щори: долу' : 'Щори: горе'}
        title="Щорите на всички прозорци. Една по една: кликни прозореца."
        onClick={() => setBlindsDown((down) => !down)}
      >
        <Blinds className="h-4 w-4" />
      </BarButton>
      <BarButton
        on={anyOpen}
        label={anyOpen ? 'Затвори всички' : 'Отвори всички'}
        title="Всички врати и чекмеджета (O). Всяка врата се отваря и с клик или докосване."
        onClick={toggleAll}
      >
        {anyOpen ? <DoorOpen className="h-4 w-4" /> : <DoorClosed className="h-4 w-4" />}
      </BarButton>
      {groups.length > 0 && (
        <BarButton on={panel === 'colors'} label="Цветове" onClick={() => setPanel((now) => (now === 'colors' ? null : 'colors'))}>
          <Palette className="h-4 w-4" />
        </BarButton>
      )}
      <BarButton on={panel === 'handles'} label="Дръжки" onClick={() => setPanel((now) => (now === 'handles' ? null : 'handles'))}>
        <GripHorizontal className="h-4 w-4" />
      </BarButton>
      {canFull && (
        <BarButton on={full} label={full ? 'Изход' : 'Цял екран'} title="Цял екран" onClick={toggleFull}>
          {full ? <Minimize className="h-4 w-4" /> : <Maximize className="h-4 w-4" />}
        </BarButton>
      )}
    </div>
  )

  const priceBox = canPrice && (
    <div className="pointer-events-auto rounded-xl bg-white/90 px-3 py-1.5 text-right text-neutral-900 shadow-lg">
      <p className="text-[11px] leading-tight text-neutral-600">Цена</p>
      <p className="text-base font-semibold tabular-nums leading-tight">{price != null ? formatEur(price) : '—'}</p>
      {diff != null && Math.abs(diff) > 0.005 && basePrice != null && (
        <p className="text-[11px] leading-tight text-neutral-600">
          беше {formatEur(basePrice)} ·{' '}
          <span className={diff > 0 ? 'text-red-600' : 'text-emerald-700'}>
            {diff > 0 ? '+' : '−'}
            {formatEur(Math.abs(diff))}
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
        const surfaces = kronospanBoardsFor(code)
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
                  {KRONOSPAN_GROUP_ORDER.map((kind) => {
                    const items = SWATCHES.filter((swatch) => swatch.group === kind)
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
                                title={`${swatch.code} ${swatch.name}${showBoardPrice ? ` · ${kronospanPriceLabel(board.priceEur)}` : ''}`}
                                aria-label={`${swatch.code} ${swatch.name}`}
                                className={cn(
                                  'h-10 w-10 overflow-hidden rounded border border-neutral-300',
                                  chosen && 'ring-2 ring-neutral-900 ring-offset-1',
                                )}
                                onClick={() => pickColor(group.finishId, boardId)}
                              >
                                <img src={swatch.image} alt="" className="h-full w-full object-cover" loading="lazy" />
                              </button>
                            )
                          })}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}
          </div>
        )
      })}
    </div>
  )

  const handlesPanel = (
    <div className="flex flex-col gap-1.5 text-sm">
      <p className="text-xs text-neutral-600">Една дръжка на всички врати и чекмеджета.</p>
      <ChoiceRow chosen={choices.handle === null} onClick={() => pickHandle(null)}>
        Както е в проекта
      </ChoiceRow>
      {PULL_CHOICES.map((choice) => (
        <ChoiceRow key={choice.sku} chosen={choices.handle === choice.sku} onClick={() => pickHandle(choice.sku)}>
          {choice.name}
          {usual === choice.sku && <span className="ml-1 text-xs text-neutral-500">(в проекта)</span>}
        </ChoiceRow>
      ))}
    </div>
  )

  return (
    <div className="fixed inset-0 flex flex-col bg-[#c9d3dc] text-neutral-900 md:flex-row" role="region" aria-label="Стая">
      <div className="relative min-h-0 min-w-0 flex-1">
        <RoomPhoto
          room={share.room}
          cabinets={cabinets}
          finishes={finishes}
          bare
          heightClass="h-full"
          lighting={{ lamp: lampOn, night, blinds: blindsDown }}
          walk={walk}
          onStudio={setStudio}
          sizes={false}
        />
        <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex flex-wrap items-start justify-between gap-2 p-2 pt-[max(0.5rem,env(safe-area-inset-top))] md:flex-nowrap">
          {bar}
          {priceBox}
        </div>
        {changed && (
          <div className="pointer-events-none absolute right-2 bottom-2 z-10 pb-[env(safe-area-inset-bottom)]">
            <button
              type="button"
              className="pointer-events-auto rounded-lg bg-white/90 px-3 py-1.5 text-xs shadow"
              onClick={() => setChoices(NO_CHOICES)}
            >
              Върни всичко както е в проекта
            </button>
          </div>
        )}
      </div>
      {panel && (
        <aside
          className="max-h-[55dvh] w-full shrink-0 overflow-y-auto border-t border-neutral-300 bg-white p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:max-h-none md:w-80 md:border-t-0 md:border-l"
          aria-label={panel === 'colors' ? 'Цветове' : 'Дръжки'}
        >
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-base font-semibold">{panel === 'colors' ? 'Цветове' : 'Дръжки'}</h2>
            <button type="button" className="rounded p-1 hover:bg-neutral-100" aria-label="Затвори" onClick={() => setPanel(null)}>
              <X className="h-5 w-5" />
            </button>
          </div>
          {panel === 'colors' ? colorsPanel : handlesPanel}
        </aside>
      )}
    </div>
  )
}

function BarButton({
  on,
  label,
  title,
  onClick,
  children,
}: {
  on: boolean
  label: string
  title?: string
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
      )}
      onClick={onClick}
    >
      {children}
      <span>{label}</span>
    </button>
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
