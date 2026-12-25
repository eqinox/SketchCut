import { useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { DecorReadyContext } from '@/lib/cabinets/decor-ready'
import { DecorSheetContext } from '@/lib/cabinets/draw-3d'
import { PULL_CHOICES, PullChoiceContext, pullName, type PullSku } from '@/lib/cabinets/pulls'
import { PullCatalog } from '@/components/PullPicker'
import { SceneCaptureContext, createCaptureStore, type CaptureStore } from '@/lib/cabinets/scene-solids'
import { CabinetRoom } from '@/components/CabinetRoom'
import { ProjectRoomContext } from '@/lib/project-room'
import { PieceColorChoiceContext } from '@/lib/piece-color-choice'
import { KronospanColorGrid, KronospanFinishSelect } from '@/components/KronospanColors'
import { kronospanBoardId, kronospanCodeFromFinish } from '@/lib/kronospan-color'
import { mountCabinetStudio, type CabinetStudio, type StudioPick } from '@/lib/view3d/studio'
import { AssemblyFilmContext } from '@/lib/assembly-context'
import { AssemblyFilm } from '@/components/AssemblyFilm'
import { GraphicsQualityButton } from '@/components/GraphicsQualityButton'
import { useGraphicsQuality } from '@/lib/view3d/quality'
import { Loading3D, Refreshing3D } from '@/components/Loading3D'
import { useDecorPictures, useFirstLoad, useSteady } from '@/lib/view3d/steady'
import { useTexturesLoading } from '@/lib/view3d/loading'

export function CabinetModel({ store }: { store: CaptureStore }) {
  const solids = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot)
  const sheets = useContext(DecorSheetContext)
  const pulls = useContext(PullChoiceContext)
  const pieceColors = useContext(PieceColorChoiceContext)
  const hostRef = useRef<HTMLDivElement>(null)
  const studioRef = useRef<CabinetStudio | null>(null)
  const [failed, setFailed] = useState(false)
  const [menu, setMenu] = useState<(StudioPick & { left: number; top: number }) | null>(null)
  // The long list of Balkan Yug handles, opened from the menu.
  const [shopOpen, setShopOpen] = useState(false)
  const [opened, setOpened] = useState(false)
  // A mirror lit from behind hides its frame, LED strip and driver; this shows them through the glass.
  const [seeThrough, setSeeThrough] = useState(false)
  const [ledOn, setLedOn] = useState(true)
  const hasLed = solids.some((solid) => solid.kind === 'glow' && solid.under)
  const hasHalo = solids.some((solid) => solid.kind === 'glow' && !solid.under)
  const texturesLoading = useTexturesLoading()
  const pictures = useDecorPictures(sheets)
  const decorsReady = useContext(DecorReadyContext)
  const ready = solids.length > 0 && decorsReady && pictures
  const next = useMemo(() => ({ solids, sheets }), [solids, sheets])
  const shown = useSteady(next, ready)
  const first = useFirstLoad(!!shown && ready, texturesLoading)

  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    let studio: CabinetStudio
    try {
      studio = mountCabinetStudio(host, {
        onGestureStart: () => setMenu(null),
        onPick: (pick) => {
          // Left click opens or closes the door at once. Right click (or a tap) asks what to do.
          // The back has nothing to choose yet.
          if (pick.kind === 'board' && (!pick.piece || pick.piece.startsWith('back'))) return
          if (!pick.menu && !pick.touch && pick.kind !== 'board') {
            studioRef.current?.toggle(pick.animKey)
            setMenu(null)
            return
          }
          const rect = host.getBoundingClientRect()
          const left = Math.min(Math.max(8, pick.clientX - rect.left), Math.max(8, rect.width - 330))
          const top = Math.min(Math.max(8, pick.clientY - rect.top), Math.max(8, rect.height - 470))
          setOpened(pick.open)
          setMenu({ ...pick, left, top })
        },
      })
    } catch {
      setFailed(true)
      return
    }
    studioRef.current = studio
    return () => {
      studio.dispose()
      studioRef.current = null
    }
  }, [])

  useEffect(() => {
    studioRef.current?.setComing(ready ? null : solids)
  }, [ready, solids])

  useEffect(() => {
    if (shown) studioRef.current?.setContent(shown.solids, shown.sheets)
  }, [shown])

  useEffect(() => {
    studioRef.current?.setSeeThroughMirrors(seeThrough && hasHalo)
  }, [seeThrough, hasHalo])

  useEffect(() => {
    studioRef.current?.setLed(ledOn)
  }, [ledOn])

  if (failed) {
    return <p className="py-8 text-center text-sm text-neutral-600">Браузърът не пуска 3D картината.</p>
  }

  const current = menu && menu.kind !== 'board' ? (pulls?.skuFor(menu.pullKey) ?? 'normal') : 'none'
  const ownColor = menu?.piece && pieceColors ? pieceColors.current(menu.piece) : ''
  // A bed's slat frame on a lift mechanism opens like a door but has no handle.
  const isLift = Boolean(menu?.animKey.includes('lift:'))
  // A mirror's light is "closed" when lit, like a door at rest.
  const isLight = Boolean(menu?.animKey.includes('light:'))
  const title = isLight
    ? 'Осветление на огледалото'
    : isLift
    ? 'Подматрачна рамка'
    : menu?.piece && pieceColors
      ? pieceColors.label(menu.piece)
      : menu?.kind === 'drawer'
        ? 'Чекмедже'
        : 'Врата'
  return (
    <div className="relative h-[520px] w-full">
      <div ref={hostRef} className="h-full w-full" />
      <Loading3D show={first} />
      <Refreshing3D show={!first && !ready} />
      {hasLed && (
        <button
          type="button"
          aria-pressed={ledOn}
          className={`absolute right-2 z-10 rounded-md border px-2.5 py-1 text-xs shadow-sm ${hasHalo ? 'top-11' : 'top-2'} ${
            ledOn ? 'border-neutral-900 bg-neutral-900 text-white' : 'border-neutral-300 bg-white text-neutral-900'
          }`}
          onClick={() => setLedOn((on) => !on)}
        >
          {ledOn ? 'Лед: вкл.' : 'Лед: изкл.'}
        </button>
      )}
      {hasHalo && (
        <button
          type="button"
          aria-pressed={seeThrough}
          className={`absolute right-2 top-2 z-10 rounded-md border px-2.5 py-1 text-xs shadow-sm ${
            seeThrough ? 'border-neutral-900 bg-neutral-900 text-white' : 'border-neutral-300 bg-white text-neutral-900'
          }`}
          onClick={() => setSeeThrough((on) => !on)}
        >
          {seeThrough ? 'Огледалото обратно' : 'Покажи зад огледалото'}
        </button>
      )}
      {menu && (
        <div
          role="menu"
          aria-label={title}
          className="absolute z-20 flex w-80 flex-col gap-2 rounded-md border border-neutral-300 bg-white p-2 text-sm text-neutral-900 shadow-lg"
          style={{ left: menu.left, top: menu.top }}
          onPointerDown={(event) => event.stopPropagation()}
          onContextMenu={(event) => event.preventDefault()}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold">{title}</span>
            <button
              type="button"
              aria-label="Затвори менюто"
              className="rounded px-1.5 text-neutral-500 hover:bg-neutral-100"
              onClick={() => setMenu(null)}
            >
              ×
            </button>
          </div>
          {menu.kind !== 'board' && (
            <button
              type="button"
              className="rounded border border-neutral-200 px-2 py-1 text-left hover:bg-neutral-100"
              onClick={() => {
                studioRef.current?.toggle(menu.animKey)
                setMenu(null)
              }}
            >
              {isLight ? (opened ? 'Включи' : 'Изключи') : isLift ? (opened ? 'Свали' : 'Повдигни') : opened ? 'Затвори' : 'Отвори'}
            </button>
          )}
          {menu.kind !== 'board' && !isLift && !isLight && pulls?.choose && (
            <label className="flex flex-col gap-1 text-xs text-neutral-600">
              Дръжка
              <select
                aria-label="Дръжка на тази врата"
                className="h-8 rounded border border-neutral-300 bg-white px-1 text-sm text-neutral-900"
                value={current}
                onChange={(event) => {
                  pulls.choose?.(menu.pullKey, event.target.value as PullSku)
                  setMenu(null)
                }}
              >
                {PULL_CHOICES.map((choice) => (
                  <option key={choice.sku} value={choice.sku}>
                    {choice.name}
                  </option>
                ))}
                {current.startsWith('by-') && <option value={current}>{pullName(current)}</option>}
              </select>
              <button
                type="button"
                className="mt-1 rounded border border-neutral-300 px-2 py-1 text-left text-xs text-neutral-800"
                onClick={() => setShopOpen((on) => !on)}
              >
                {shopOpen ? 'Скрий дръжките от Балкан Юг' : 'Още дръжки от Балкан Юг…'}
              </button>
              {shopOpen && (
                <div className="max-h-[50vh] w-[min(80vw,22rem)] overflow-y-auto rounded border border-neutral-200 bg-neutral-50 p-2">
                  <PullCatalog
                    value={current}
                    onPick={(sku) => {
                      pulls.choose?.(menu.pullKey, sku)
                      setShopOpen(false)
                      setMenu(null)
                    }}
                  />
                </div>
              )}
            </label>
          )}
          {/* The back is always white fibreboard for now, so it has no colour choice. */}
          {menu.piece && pieceColors && !menu.piece.startsWith('back') && (
            <div className="flex flex-col gap-1 text-xs text-neutral-600">
              <span>Цвят само на този детайл</span>
              <KronospanFinishSelect
                ariaLabel="Цвят само на този детайл"
                className="h-8"
                light
                value={ownColor}
                onChange={(id) => {
                  if (menu.piece) pieceColors.choose(menu.piece, id)
                }}
                finishes={pieceColors.finishes}
                emptyLabel="Като останалите"
              />
              <span className="text-[11px] leading-snug">
                {ownColor
                  ? '🔒 Свой цвят: остава такъв, дори да смениш корпуса или вратите.'
                  : 'Избери цвят и той ще остане такъв, дори да смениш корпуса или вратите.'}
              </span>
              {/* The same colour squares as in "Цветове", for this one piece. */}
              <div className="max-h-64 overflow-y-auto rounded border border-neutral-200 p-1.5 text-neutral-900">
                <KronospanColorGrid
                  finishes={pieceColors.finishes}
                  selectedCode={kronospanCodeFromFinish({ id: ownColor })}
                  selectedId={ownColor}
                  onPick={(board) => {
                    if (menu.piece) pieceColors.choose(menu.piece, kronospanBoardId(board))
                  }}
                />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export function CapturedModel({ children }: { children: ReactNode }) {
  // One store for the life of the picture.
  const [store] = useState(createCaptureStore)
  const solids = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot)
  const scene = useContext(ProjectRoomContext)
  const film = useContext(AssemblyFilmContext)
  // A new quality builds the 3D picture again from the start.
  const graphics = useGraphicsQuality()
  return (
    <SceneCaptureContext.Provider value={store}>
      <div className="relative w-full">
        <div className="pointer-events-none absolute h-px w-px overflow-hidden opacity-0" aria-hidden>
          {children}
        </div>
        {film ? (
          <AssemblyFilm store={store} />
        ) : scene ? (
          <CabinetRoom key={graphics} scene={scene} solids={solids} />
        ) : (
          <>
            <CabinetModel key={graphics} store={store} />
            <p className="mt-1 text-center text-[11px] text-neutral-500">
              Размерите се четат и докато въртиш · клик на врата или чекмедже го отваря · десен клик на детайл: дръжка и свой цвят · колелцето приближава
            </p>
          </>
        )}
        {!film && (
          <div className="mt-1 flex justify-center">
            <GraphicsQualityButton className="flex items-center gap-1 rounded-md border border-neutral-300 bg-white px-2 py-1 text-xs text-neutral-900 hover:bg-neutral-100" />
          </div>
        )}
      </div>
    </SceneCaptureContext.Provider>
  )
}
