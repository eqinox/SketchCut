import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Check, ChevronDown, Gauge } from 'lucide-react'
import { GRAPHICS_QUALITIES, setGraphicsQuality, useGraphicsQuality } from '@/lib/view3d/quality'

type MenuSpot = { host: HTMLElement; left: number; top?: number; bottom?: number }

/**
 * „Графика: …“ opens a short menu: Лека, Средна, Тежка, each with what it gives. The 3D picture is
 * drawn again with the chosen one. Saved on this device only: a slow phone keeps light graphics,
 * the computer strong ones.
 */
export function GraphicsQualityButton({ className }: { className?: string }) {
  const quality = useGraphicsQuality()
  const now = GRAPHICS_QUALITIES.find((item) => item.id === quality) ?? GRAPHICS_QUALITIES[1]!
  const [open, setOpen] = useState<MenuSpot | null>(null)
  const boxRef = useRef<HTMLDivElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  // A tap anywhere else closes the menu.
  useEffect(() => {
    if (!open) return
    const away = (event: PointerEvent) => {
      const target = event.target as Node
      if (!boxRef.current?.contains(target) && !menuRef.current?.contains(target)) setOpen(null)
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(null)
    }
    document.addEventListener('pointerdown', away)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', away)
      document.removeEventListener('keydown', escape)
    }
  }, [open])

  const place = (button: HTMLElement): MenuSpot => {
    const rect = button.getBoundingClientRect()
    // Inside a dialog the menu stays in it (a tap outside a dialog closes it). The dialog is moved
    // into place with a transform, so the menu is measured from the dialog's own corner.
    const dialog = button.closest<HTMLElement>('[role="dialog"]')
    if (dialog) {
      const frame = dialog.getBoundingClientRect()
      return {
        host: dialog,
        left: Math.max(8, Math.min(rect.left - frame.left, frame.width - 264)) + dialog.scrollLeft,
        top: rect.bottom - frame.top + 4 + dialog.scrollTop,
      }
    }
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - 264))
    return window.innerHeight - rect.bottom > 230
      ? { host: document.body, left, top: rect.bottom + 4 }
      : { host: document.body, left, bottom: window.innerHeight - rect.top + 4 }
  }

  return (
    <div ref={boxRef} className="w-fit">
      <button
        type="button"
        className={className}
        aria-haspopup="menu"
        aria-expanded={!!open}
        title="Колко хубава да е 3D картината. На бавен телефон избери „Лека“."
        onClick={(event) => setOpen(open ? null : place(event.currentTarget))}
      >
        <Gauge className="h-4 w-4" />
        Графика: {now.label}
        <ChevronDown className="h-3.5 w-3.5 opacity-70" />
      </button>
      {open &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            aria-label="Графика"
            // Out of the button's own box: a scrolling bar around it would cut the menu off.
            className={`${open.host === document.body ? 'fixed' : 'absolute'} z-[70] flex w-64 flex-col rounded-md border border-neutral-200 bg-white p-1 text-neutral-900 shadow-lg`}
            style={{ left: open.left, top: open.top, bottom: open.bottom }}
          >
            {GRAPHICS_QUALITIES.map((item) => (
              <button
                key={item.id}
                type="button"
                role="menuitemradio"
                aria-checked={item.id === quality}
                className={`flex items-start gap-2 rounded px-2 py-1.5 text-left hover:bg-neutral-100 ${
                  item.id === quality ? 'bg-neutral-100' : ''
                }`}
                onClick={() => {
                  setOpen(null)
                  if (item.id !== quality) setGraphicsQuality(item.id)
                }}
              >
                <Check className={`mt-0.5 h-4 w-4 shrink-0 ${item.id === quality ? '' : 'invisible'}`} />
                <span className="flex flex-col">
                  <span className="text-sm font-medium">{item.label}</span>
                  <span className="text-xs text-neutral-500">{item.hint}</span>
                </span>
              </button>
            ))}
          </div>,
          open.host,
        )}
    </div>
  )
}
