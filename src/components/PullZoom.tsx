import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { Check, Minus, Plus, X } from 'lucide-react'
import { balkanImage, balkanThumb, type BalkanPull } from '@/lib/cabinets/balkanyug'
import { formatEur } from '@/lib/cabinets/estimate'

const MIN = 1
const MAX = 5

/**
 * One handle's photo on the whole screen, to look at it closely: two fingers (or the wheel) zoom,
 * one finger drags, a double tap goes in and back out. Underneath: code, hole centres, colour,
 * price and a button to choose it.
 */
export function PullZoom({
  pull,
  showPrice,
  chosen,
  onPick,
  onClose,
}: {
  pull: BalkanPull
  showPrice: boolean
  chosen: boolean
  onPick: () => void
  onClose: () => void
}) {
  const [scale, setScale] = useState(1)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [loaded, setLoaded] = useState(false)
  // While a finger is on the picture it follows at once; the buttons and double tap glide.
  const [touching, setTouching] = useState(false)
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const pinch = useRef<{ dist: number; scale: number } | null>(null)
  const lastTap = useRef(0)

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const zoomTo = (next: number) => {
    const s = Math.min(MAX, Math.max(MIN, next))
    setScale(s)
    if (s === 1) setPan({ x: 0, y: 0 })
  }

  const onDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId)
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    setTouching(true)
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()]
      pinch.current = { dist: Math.hypot(a!.x - b!.x, a!.y - b!.y), scale }
    } else {
      const now = Date.now()
      if (now - lastTap.current < 300) zoomTo(scale > 1 ? 1 : 2.5)
      lastTap.current = now
    }
  }
  const onMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const before = pointers.current.get(event.pointerId)
    if (!before) return
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    if (pointers.current.size >= 2 && pinch.current) {
      const [a, b] = [...pointers.current.values()]
      const dist = Math.hypot(a!.x - b!.x, a!.y - b!.y)
      zoomTo((pinch.current.scale * dist) / Math.max(1, pinch.current.dist))
    } else if (scale > 1) {
      setPan((p) => ({ x: p.x + event.clientX - before.x, y: p.y + event.clientY - before.y }))
    }
  }
  const onUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    pointers.current.delete(event.pointerId)
    if (pointers.current.size < 2) pinch.current = null
    if (pointers.current.size === 0) setTouching(false)
  }

  const facts = [pull.code, pull.sizeMm ? `${pull.sizeMm} мм между дупките` : '', pull.color].filter(Boolean).join(' · ')

  return (
    <div role="dialog" aria-modal="true" aria-label={`Дръжка ${pull.name}`} className="fixed inset-0 z-[200] flex flex-col bg-neutral-950 text-white">
      <div className="flex items-center justify-between gap-2 p-2 pt-[max(0.5rem,env(safe-area-inset-top))]">
        <p className="min-w-0 truncate text-sm font-medium">{pull.name}</p>
        <button type="button" aria-label="Затвори" className="rounded-full bg-white/15 p-2 hover:bg-white/25" onClick={onClose}>
          <X className="h-5 w-5" />
        </button>
      </div>
      <div
        className="relative min-h-0 flex-1 touch-none overflow-hidden"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onWheel={(event) => zoomTo(scale * (event.deltaY < 0 ? 1.15 : 1 / 1.15))}
      >
        <div className="absolute inset-0 flex items-center justify-center p-3">
          {/* The small picture shows at once; the shop's full photo takes its place when it has come. */}
          <img
            src={loaded ? balkanImage(pull) : balkanThumb(pull)}
            alt={pull.name}
            draggable={false}
            className="max-h-full max-w-full rounded-lg bg-white object-contain select-none"
            style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${scale})`, transition: touching ? 'none' : 'transform 120ms' }}
          />
          <img src={balkanImage(pull)} alt="" className="hidden" onLoad={() => setLoaded(true)} />
        </div>
        <div className="absolute right-3 bottom-3 flex flex-col gap-2">
          <button type="button" aria-label="Приближи" className="rounded-full bg-white/15 p-2.5 hover:bg-white/25" onClick={() => zoomTo(scale * 1.5)}>
            <Plus className="h-5 w-5" />
          </button>
          <button type="button" aria-label="Отдалечи" className="rounded-full bg-white/15 p-2.5 hover:bg-white/25" onClick={() => zoomTo(scale / 1.5)}>
            <Minus className="h-5 w-5" />
          </button>
        </div>
        {scale === 1 && (
          <p className="pointer-events-none absolute inset-x-0 bottom-3 text-center text-xs text-white/70">
            Приближи с два пръста или с двойно натискане
          </p>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-3 border-t border-white/15 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="min-w-0 flex-1 text-sm">
          <p className="text-white/80">{facts}</p>
          {showPrice && <p className="font-semibold tabular-nums">{formatEur(pull.priceEur)}/бр.</p>}
        </div>
        <button
          type="button"
          className="flex items-center gap-1.5 rounded-lg bg-white px-4 py-2 text-sm font-semibold text-neutral-900"
          onClick={() => {
            onPick()
            onClose()
          }}
        >
          <Check className="h-4 w-4" />
          {chosen ? 'Избрана' : 'Избери тази'}
        </button>
      </div>
    </div>
  )
}
