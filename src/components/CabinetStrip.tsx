import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { CabinetCapture } from '@/components/RoomPhoto'
import { SheetBar } from '@/components/ui/sheet-bar'
import type { BoardFinish } from '@/lib/board-finishes'
import type { SceneSolid } from '@/lib/cabinets/scene-solids'
import { createThumbnailMaker, type ThumbnailMaker } from '@/lib/view3d/thumbnail'
import type { CabinetInstance } from '@/types'

export type StripItem = {
  key: string
  name: string
  size: string
  group: string
  /** What is drawn and put in the room. */
  cabinet: CabinetInstance
  /** A column: its cabinets, the lowest first. `cabinet` is then only the two joined, for the picture. */
  column?: CabinetInstance[]
  /** In the project's list and not standing in the room yet: it is placed, not added again. */
  waiting?: boolean
}

/** Kept while the page is open: a cabinet is drawn once. */
const pictures = new Map<string, string>()

/** Draws the missing pictures one after another, so a phone is not stopped by all of them at once. */
function useThumbnails(items: StripItem[]) {
  const [, redraw] = useState(0)
  const pictureKey = (item: StripItem) => JSON.stringify([item.cabinet.typeId, item.cabinet.params, item.column?.map((part) => part.params)])
  const keyed = items.map((item) => ({ item, id: pictureKey(item) }))
  const next = keyed.find((row) => !pictures.has(row.id)) ?? null
  const nextId = next?.id ?? null
  const maker = useRef<ThumbnailMaker | null>(null)
  const timer = useRef(0)
  const idRef = useRef(nextId)
  useEffect(() => {
    idRef.current = nextId
    // Done: the drawer's graphics memory goes back.
    if (nextId === null) {
      maker.current?.dispose()
      maker.current = null
      return
    }
    // A cabinet that gives nothing to draw does not hold up the rest.
    const stuck = window.setTimeout(() => {
      if (!pictures.has(nextId)) pictures.set(nextId, '')
      redraw((n) => n + 1)
    }, 3000)
    return () => window.clearTimeout(stuck)
  }, [nextId])
  useEffect(
    () => () => {
      window.clearTimeout(timer.current)
      maker.current?.dispose()
      maker.current = null
    },
    [],
  )
  const onSolids = useCallback((_id: string, solids: SceneSolid[]) => {
    window.clearTimeout(timer.current)
    if (solids.length === 0) return
    const id = idRef.current
    timer.current = window.setTimeout(() => {
      if (!id || id !== idRef.current) return
      try {
        maker.current ??= createThumbnailMaker()
        pictures.set(id, maker.current.make(solids) ?? '')
      } catch {
        pictures.set(id, '')
      }
      redraw((n) => n + 1)
    }, 40)
  }, [])
  return { next, onSolids, pictureOf: (item: StripItem) => pictures.get(pictureKey(item)) }
}

/**
 * The ready cabinets as small pictures under the room. Pulled up onto the picture one goes where it
 * is let go; tapped, it goes to the next free spot. Sideways the strip itself scrolls.
 */
export function CabinetStrip({
  items,
  cabinets,
  finishes,
  group,
  onGroup,
  onDragOver,
  onDrop,
  onTap,
  onClose,
  actions,
}: {
  items: StripItem[]
  cabinets: CabinetInstance[]
  finishes: BoardFinish[]
  /** The part that is open: base, wall… Unknown or empty: the first one. */
  group: string
  onGroup: (group: string) => void
  /** The finger is over the room (or left it: null), to show where the cabinet would go. */
  onDragOver: (item: StripItem, at: { x: number; y: number } | null) => void
  onDrop: (item: StripItem, at: { x: number; y: number }) => void
  onTap: (item: StripItem) => void
  onClose: () => void
  actions?: ReactNode
}) {
  const [held, setHeld] = useState<{ item: StripItem; x: number; y: number } | null>(null)
  const stop = useRef<(() => void) | null>(null)
  useEffect(() => () => stop.current?.(), [])
  const groups = useMemo(() => {
    const map = new Map<string, StripItem[]>()
    for (const item of items) map.set(item.group, [...(map.get(item.group) ?? []), item])
    return [...map.entries()]
  }, [items])
  const [shownGroup, shown] = groups.find(([name]) => name === group) ?? groups[0] ?? ['', []]
  // The pictures of the open part are drawn first.
  const { next, onSolids, pictureOf } = useThumbnails([...shown, ...items.filter((item) => item.group !== shownGroup)])

  const start = (item: StripItem) => (event: ReactPointerEvent) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return
    stop.current?.()
    const id = event.pointerId
    const from = { x: event.clientX, y: event.clientY }
    let dragging = false
    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== id) return
      if (!dragging && Math.hypot(ev.clientX - from.x, ev.clientY - from.y) < 8) return
      dragging = true
      setHeld({ item, x: ev.clientX, y: ev.clientY })
      onDragOver(item, { x: ev.clientX, y: ev.clientY })
    }
    const clear = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', cancel)
      stop.current = null
      setHeld(null)
      if (dragging) onDragOver(item, null)
    }
    const up = (ev: PointerEvent) => {
      if (ev.pointerId !== id) return
      const dropped = dragging
      clear()
      if (dropped) onDrop(item, { x: ev.clientX, y: ev.clientY })
      else onTap(item)
    }
    // The strip took the finger to scroll sideways.
    const cancel = (ev: PointerEvent) => {
      if (ev.pointerId === id) clear()
    }
    stop.current = clear
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', cancel)
  }

  return (
    <section
      data-sheet
      aria-label="Готови шкафове"
      className="shrink-0 border-t border-[var(--color-border)] bg-[var(--color-card)] px-3 pb-2"
    >
      <SheetBar className="pt-1.5 pb-1" lineClassName="md:hidden" onClose={onClose}>
        <div className="flex items-center gap-2">
          <h3 className="mr-auto text-sm font-semibold">Готови шкафове</h3>
          {actions}
          <button type="button" className="rounded p-1 hover:bg-[var(--color-muted)]" aria-label="Затвори шкафовете" onClick={onClose}>
            <X className="h-5 w-5" />
          </button>
        </div>
        <p className="text-xs text-[var(--color-muted-foreground)]">Дръпни нагоре в стаята или само натисни.</p>
      </SheetBar>
      <div role="group" aria-label="Вид шкафове" className="mb-2 flex flex-wrap gap-1.5">
        {groups.map(([name, list]) => {
          const waiting = list.filter((item) => item.waiting).length
          return (
            <button
              key={name}
              type="button"
              aria-pressed={name === shownGroup}
              className={`h-9 rounded-full border px-3 text-xs font-medium whitespace-nowrap ${
                name === shownGroup
                  ? 'border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-primary-foreground)]'
                  : 'border-[var(--color-border)] hover:bg-[var(--color-muted)]'
              }`}
              onClick={() => onGroup(name)}
            >
              {name}
              {waiting > 0 && (
                <span className="ml-1.5 rounded-full bg-orange-600 px-1.5 py-0.5 text-[10px] text-white" title="Не са в стаята">
                  {waiting}
                </span>
              )}
            </button>
          )
        })}
      </div>
      {/* A list of its own for each part, so nothing of the one before is left in it. */}
      <div key={shownGroup} className="flex gap-2 overflow-x-auto overscroll-x-contain pb-1" style={{ touchAction: 'pan-x' }}>
        {shown.map((item) => {
          const picture = pictureOf(item)
          return (
            <button
              key={item.key}
              type="button"
              className={`flex w-24 shrink-0 cursor-grab flex-col items-center rounded-lg border bg-[var(--color-background)] p-1 text-center select-none ${
                item.waiting ? 'border-orange-500' : 'border-[var(--color-border)]'
              } ${held?.item.key === item.key ? 'opacity-40' : ''}`}
              style={{ touchAction: 'pan-x', WebkitTouchCallout: 'none' }}
              onPointerDown={start(item)}
              onContextMenu={(event) => event.preventDefault()}
              onKeyDown={(event) => {
                if (event.key !== 'Enter' && event.key !== ' ') return
                event.preventDefault()
                onTap(item)
              }}
            >
              {picture ? (
                <img src={picture} alt="" draggable={false} className="pointer-events-none h-16 w-full rounded bg-white object-contain" />
              ) : (
                <span className="h-16 w-full rounded bg-white/80" aria-hidden />
              )}
              <span className="line-clamp-3 min-h-[2.2em] text-[11px] leading-tight font-medium">{item.name}</span>
              <span className="text-[10px] whitespace-nowrap text-[var(--color-muted-foreground)]">{item.size}</span>
              {item.waiting && <span className="text-[10px] font-medium text-orange-600">не е в стаята</span>}
            </button>
          )
        })}
      </div>
      {held && (
        <div
          aria-hidden
          className="pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-[85%]"
          style={{ left: held.x, top: held.y }}
        >
          {pictureOf(held.item) && <img src={pictureOf(held.item)} alt="" className="h-24 w-24 object-contain opacity-85 drop-shadow-lg" />}
        </div>
      )}
      {next && <CabinetCapture key={next.id} cabinet={next.item.cabinet} cabinets={next.item.column ?? cabinets} finishes={finishes} onSolids={onSolids} />}
    </section>
  )
}
