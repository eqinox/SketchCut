import { useRef, useState, type MouseEvent } from 'react'
import { ImagePlus, Plus, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { addRoomSwatch, canvasTexture, colorAt, photoCanvas, removeRoomSwatch, useRoomSwatches } from '@/lib/room-swatches'
import { cn } from '@/lib/utils'
import { FRAME_SWATCHES, WENGE, WENGE_COLOR, WENGE_TEXTURE } from '@/lib/room-openings'

export type RoomLook = { color: string; image?: string }

/** A photo open for picking a colour from it. */
type Photo = { canvas: HTMLCanvasElement; url: string; name: string }

/**
 * Colours for a wall, the floor, the ceiling, a bump or a socket: the ready ones, the user's own
 * («Мои цветове»), any colour from the picker, and a colour taken from a photo with a pipette
 * (a click on a clean spot of the wall in the photo). Where a picture can go on the surface
 * (`allowPhoto`), the photo itself can also be laid on it, like wallpaper.
 */
export function RoomSwatchPicker({
  label,
  value,
  image,
  swatches,
  allowPhoto = false,
  small = false,
  onPick,
}: {
  label: string
  value: string
  image?: string
  /** Ready choices; one with an `image` lays that picture (a ready decor) on the surface. */
  swatches: readonly { name: string; color: string; image?: string }[]
  /** The photo itself (wallpaper, tiles, parquet) can be put on the surface, not only a colour. */
  allowPhoto?: boolean
  small?: boolean
  onPick: (look: RoomLook) => void
}) {
  const own = useRoomSwatches()
  const fileRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const [photo, setPhoto] = useState<Photo | null>(null)
  const [picked, setPicked] = useState<{ color: string; x: number; y: number } | null>(null)
  const box = small ? 'h-6 w-6' : 'h-8 w-8'
  const current = value.toLowerCase()
  const chosen = (color: string, img?: string) => current === color.toLowerCase() && (img ?? '') === (image ?? '')

  const open = async (file: File | undefined) => {
    if (!file) return
    setBusy(true)
    setNote('')
    try {
      const canvas = await photoCanvas(file)
      setPicked(null)
      setPhoto({ canvas, url: canvas.toDataURL('image/jpeg', 0.9), name: file.name.replace(/\.[^.]+$/, '').slice(0, 40) || 'Снимка' })
    } catch (error) {
      setNote(error instanceof Error ? error.message : 'Снимката не се отвори.')
    } finally {
      setBusy(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  // A click on the photo: the colour of a small circle round that spot.
  const pickAt = (event: MouseEvent<HTMLImageElement>) => {
    if (!photo) return
    const rect = event.currentTarget.getBoundingClientRect()
    const x = ((event.clientX - rect.left) / rect.width) * photo.canvas.width
    const y = ((event.clientY - rect.top) / rect.height) * photo.canvas.height
    const radius = Math.max(4, Math.round(Math.max(photo.canvas.width, photo.canvas.height) / 150))
    setPicked({ color: colorAt(photo.canvas, { x, y }, radius), x: (event.clientX - rect.left) / rect.width, y: (event.clientY - rect.top) / rect.height })
  }
  const photoColor = photo ? (picked?.color ?? colorAt(photo.canvas)) : '#cccccc'

  const useColor = () => {
    if (!photo) return
    addRoomSwatch({ name: photo.name, color: photoColor })
    onPick({ color: photoColor })
    setPhoto(null)
  }
  const useAsWallpaper = () => {
    if (!photo) return
    const texture = canvasTexture(photo.canvas)
    addRoomSwatch({ name: photo.name, color: photoColor, image: texture })
    onPick({ color: photoColor, image: texture })
    setPhoto(null)
  }

  return (
    <div className="flex flex-wrap items-center gap-1">
      {swatches.map((swatch) => (
        <button
          key={`${swatch.color}${swatch.image ?? ''}`}
          type="button"
          title={swatch.name}
          aria-label={`${label}: ${swatch.name}`}
          className={cn(box, 'overflow-hidden rounded border border-neutral-400')}
          style={{ background: swatch.color, outline: chosen(swatch.color, swatch.image) ? '2px solid #c2410c' : undefined }}
          onClick={() => onPick({ color: swatch.color, image: swatch.image })}
        >
          {swatch.image ? <img src={swatch.image} alt="" className="h-full w-full object-cover" /> : null}
        </button>
      ))}
      {own.length > 0 && <span className="mx-0.5 h-5 w-px bg-[var(--color-border)]" aria-hidden />}
      {own
        .filter((swatch) => allowPhoto || !swatch.image)
        .map((swatch) => (
          <span key={swatch.id} className="group relative">
            <button
              type="button"
              title={`${swatch.name} (мой)`}
              aria-label={`${label}: ${swatch.name}, мой цвят`}
              className={cn(box, 'block overflow-hidden rounded border border-neutral-400')}
              style={{ background: swatch.color, outline: chosen(swatch.color, swatch.image) ? '2px solid #c2410c' : undefined }}
              onClick={() => onPick({ color: swatch.color, image: swatch.image })}
            >
              {swatch.image ? <img src={swatch.image} alt="" className="h-full w-full object-cover" /> : null}
            </button>
            <button
              type="button"
              title="Махни от моите цветове"
              aria-label={`Махни ${swatch.name} от моите цветове`}
              className="absolute -top-1.5 -right-1.5 hidden h-4 w-4 items-center justify-center rounded-full bg-neutral-800 text-white group-hover:flex"
              onClick={() => removeRoomSwatch(swatch.id)}
            >
              <X className="h-3 w-3" />
            </button>
          </span>
        ))}
      <input
        type="color"
        aria-label={`${label} — друг цвят`}
        title="Друг цвят"
        value={current}
        onChange={(event) => onPick({ color: event.target.value })}
        className={cn(small ? 'h-6 w-8' : 'h-8 w-10', 'cursor-pointer bg-transparent')}
      />
      <button
        type="button"
        title="Запази този цвят в «Мои цветове»"
        aria-label={`${label}: запази цвета в моите цветове`}
        className={cn(box, 'flex items-center justify-center rounded border border-dashed border-neutral-400 hover:bg-[var(--color-muted)]')}
        onClick={() => addRoomSwatch({ name: current, color: current, ...(image ? { image } : {}) })}
      >
        <Plus className="h-4 w-4" />
      </button>
      <button
        type="button"
        title={allowPhoto ? 'Цвят от снимка (с пипета) или снимката като тапет' : 'Цвят от снимка: качи я и кликни на чисто място'}
        aria-label={`${label}: цвят от снимка`}
        disabled={busy}
        className={cn(box, 'flex items-center justify-center rounded border border-dashed border-neutral-400 hover:bg-[var(--color-muted)] disabled:opacity-50')}
        onClick={() => fileRef.current?.click()}
      >
        <ImagePlus className="h-4 w-4" />
      </button>
      <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(event) => void open(event.target.files?.[0])} />
      {note && <p className="w-full text-xs text-[var(--color-destructive)]">{note}</p>}

      <Dialog open={!!photo} onOpenChange={(next) => !next && setPhoto(null)}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>Цвят от снимка: {label}</DialogTitle>
            <DialogDescription>
              Кликни на чисто място от стената на снимката: без сянка, отблясък или контакт. Цветът се взима от малко кръгче там.
            </DialogDescription>
          </DialogHeader>
          {photo && (
            <div className="relative mx-auto w-fit">
              <img
                src={photo.url}
                alt="Снимката"
                className="max-h-[60vh] max-w-full cursor-crosshair select-none rounded border border-[var(--color-border)]"
                draggable={false}
                onClick={pickAt}
              />
              {picked && (
                <span
                  aria-hidden
                  className="pointer-events-none absolute h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,0.7)]"
                  style={{ left: `${picked.x * 100}%`, top: `${picked.y * 100}%` }}
                />
              )}
            </div>
          )}
          <div className="flex flex-wrap items-center gap-3">
            <span className="h-10 w-16 rounded border border-[var(--color-border)]" style={{ background: photoColor }} aria-hidden />
            <span className="text-sm">
              {picked ? 'Цветът от кликнатото място' : 'Средният цвят на снимката (кликни, за да е точно)'} ·{' '}
              <span className="font-mono">{photoColor}</span>
            </span>
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setPhoto(null)}>
              Отказ
            </Button>
            {allowPhoto && (
              <Button type="button" variant="outline" onClick={useAsWallpaper} title="Снимката се повтаря през 1 метър: за тапет, плочки, паркет">
                Снимката като тапет
              </Button>
            )}
            <Button type="button" onClick={useColor}>
              Само цвета
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}

/** A choice of finish: a colour, or a ready decor shown by its picture. */
export type DecorOption = { name: string; value: string; color: string; image?: string }

/** A row of finishes (white, venge, the photo oak…) plus any colour from the picker. */
export function DecorPicker({
  label,
  value,
  options,
  small = false,
  onPick,
}: {
  label: string
  value: string
  options: readonly DecorOption[]
  small?: boolean
  onPick: (value: string) => void
}) {
  const box = small ? 'h-6 w-6' : 'h-8 w-8'
  const current = options.find((option) => option.value === value)
  return (
    <div className="flex flex-wrap items-center gap-1">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          title={option.name}
          aria-label={`${label}: ${option.name}`}
          className={cn(box, 'overflow-hidden rounded border border-neutral-400')}
          style={{ background: option.color, outline: value === option.value ? '2px solid #c2410c' : undefined }}
          onClick={() => onPick(option.value)}
        >
          {option.image ? <img src={option.image} alt="" className="h-full w-full object-cover" /> : null}
        </button>
      ))}
      <input
        type="color"
        aria-label={`${label} — друг цвят`}
        title="Друг цвят"
        value={current ? current.color : value}
        onChange={(event) => onPick(event.target.value)}
        className={cn(small ? 'h-6 w-8' : 'h-8 w-10', 'cursor-pointer bg-transparent')}
      />
    </div>
  )
}

/** A window's or door's frame: white, a colour, or venge wood (shown with its own photo). */
export function WindowFramePicker({ value, small = false, onPick }: { value: string; small?: boolean; onPick: (frame: string) => void }) {
  return (
    <DecorPicker
      label="Рамка"
      value={value}
      small={small}
      onPick={onPick}
      options={FRAME_SWATCHES.map((swatch) =>
        swatch.color === WENGE
          ? { name: swatch.name, value: WENGE, color: WENGE_COLOR, image: WENGE_TEXTURE }
          : { name: swatch.name, value: swatch.color, color: swatch.color },
      )}
    />
  )
}
