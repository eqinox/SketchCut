import { useRef, useState } from 'react'
import { ImagePlus, Plus, X } from 'lucide-react'
import { addRoomSwatch, photoSwatch, removeRoomSwatch, useRoomSwatches } from '@/lib/room-swatches'
import { cn } from '@/lib/utils'

export type RoomLook = { color: string; image?: string }

/**
 * Colours for a wall, the floor, the ceiling or a bump: the ready ones, the user's own
 * («Мои цветове»), any colour from the picker, and a photo to lay over the surface.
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
  swatches: readonly { name: string; color: string }[]
  /** A photo (wallpaper, tiles, parquet) can be put on the surface, not only a colour. */
  allowPhoto?: boolean
  small?: boolean
  onPick: (look: RoomLook) => void
}) {
  const own = useRoomSwatches()
  const fileRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const box = small ? 'h-6 w-6' : 'h-8 w-8'
  const current = value.toLowerCase()
  const chosen = (color: string, img?: string) => current === color.toLowerCase() && (img ?? '') === (image ?? '')

  const upload = async (file: File | undefined) => {
    if (!file) return
    setBusy(true)
    setNote('')
    try {
      const shot = await photoSwatch(file)
      addRoomSwatch({ name: file.name.replace(/\.[^.]+$/, '').slice(0, 40) || 'Снимка', ...shot })
      onPick(shot)
    } catch (error) {
      setNote(error instanceof Error ? error.message : 'Снимката не се отвори.')
    } finally {
      setBusy(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-1">
      {swatches.map((swatch) => (
        <button
          key={swatch.color}
          type="button"
          title={swatch.name}
          aria-label={`${label}: ${swatch.name}`}
          className={cn(box, 'rounded border border-neutral-400')}
          style={{ background: swatch.color, outline: chosen(swatch.color) ? '2px solid #c2410c' : undefined }}
          onClick={() => onPick({ color: swatch.color })}
        />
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
      {allowPhoto && (
        <>
          <button
            type="button"
            title="Качи снимка: тапет, плочки, паркет или мостра на боя"
            aria-label={`${label}: качи снимка`}
            disabled={busy}
            className={cn(box, 'flex items-center justify-center rounded border border-dashed border-neutral-400 hover:bg-[var(--color-muted)] disabled:opacity-50')}
            onClick={() => fileRef.current?.click()}
          >
            <ImagePlus className="h-4 w-4" />
          </button>
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(event) => void upload(event.target.files?.[0])} />
        </>
      )}
      {note && <p className="w-full text-xs text-[var(--color-destructive)]">{note}</p>}
    </div>
  )
}
