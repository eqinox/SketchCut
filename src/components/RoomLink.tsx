import { useState } from 'react'
import type { BoardFinish } from '@/lib/board-finishes'
import { buildRoomShare, publishRoomShare, savePreview, type OwnerPricing } from '@/lib/room-share'
import type { RoomPlan } from '@/lib/room'
import type { CabinetInstance } from '@/types'

/**
 * The link for a client: it opens only the 3D room, on the whole screen, to walk round as in a
 * game, open the doors, and try other colours and handles. Nothing in the project changes.
 */
export function RoomLink({
  room,
  cabinets,
  finishes,
  userId,
  pricing,
}: {
  room: RoomPlan
  cabinets: CabinetInstance[]
  finishes: BoardFinish[]
  userId: string | null
  /** The workshop's prices. Without them the link cannot show a price. */
  pricing?: OwnerPricing | null
}) {
  const [busy, setBusy] = useState(false)
  const [url, setUrl] = useState('')
  const [note, setNote] = useState('')
  const [showPrice, setShowPrice] = useState(false)
  const [showBoardPrice, setShowBoardPrice] = useState(false)
  const placed = room.pieces.length > 0

  const publish = async () => {
    if (!userId || !placed || busy) return
    setBusy(true)
    setNote('')
    setUrl('')
    try {
      const share = buildRoomShare(room, cabinets, finishes, { showPrice, showBoardPrice }, pricing)
      const result = await publishRoomShare(userId, share)
      setUrl(result.url)
      try {
        await navigator.clipboard.writeText(result.url)
        setNote(result.droppedPhotos ? 'Линкът е копиран. Снимките на декора не влязоха, цветовете са там.' : 'Линкът е копиран.')
      } catch {
        setNote(result.droppedPhotos ? 'Копирай линка отдолу. Снимките на декора не влязоха, цветовете са там.' : 'Копирай линка отдолу.')
      }
    } catch (error) {
      setNote(error instanceof Error && error.message ? error.message : 'Линкът не се записа.')
    } finally {
      setBusy(false)
    }
  }

  // The same view the client gets, from this browser, without saving a link.
  const preview = () => {
    if (!placed) return
    try {
      const address = savePreview(buildRoomShare(room, cabinets, finishes, { showPrice, showBoardPrice }, pricing))
      window.open(address, '_blank', 'noopener')
    } catch {
      setNote('Прегледът не се отвори.')
    }
  }

  return (
    <div className="mt-3">
      <h4 className="text-sm font-semibold">Линк за клиента</h4>
      <p className="mt-1 text-sm text-[var(--color-muted-foreground)]">
        Клиентът отваря само 3D стаята на цял екран. Ходи из нея като в игра, отваря вратите и чекмеджетата, пали лампата,
        сменя ден и нощ, пробва други цветове и дръжки. В твоя проект нищо не се променя.
      </p>
      <div className="mt-2 flex flex-col gap-1.5 text-sm">
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            className="h-4 w-4"
            checked={showPrice}
            disabled={!pricing}
            onChange={(event) => setShowPrice(event.target.checked)}
          />
          Клиентът вижда крайната цена и как се мени с цвета и дръжките
        </label>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            className="h-4 w-4"
            checked={showBoardPrice}
            disabled={!pricing}
            onChange={(event) => setShowBoardPrice(event.target.checked)}
          />
          Клиентът вижда цената на плочата, когато сменя цвета
        </label>
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        {userId && (
          <button
            type="button"
            className="rounded-md border border-neutral-400 bg-white px-3 py-2 text-sm text-neutral-900 disabled:opacity-50"
            disabled={!placed || busy}
            onClick={() => void publish()}
          >
            {busy ? 'Записвам линка…' : 'Направи линк за клиента'}
          </button>
        )}
        <button
          type="button"
          className="rounded-md border border-neutral-300 px-3 py-2 text-sm disabled:opacity-50"
          disabled={!placed}
          onClick={preview}
        >
          Виж като клиента
        </button>
      </div>
      {!userId && (
        <p className="mt-2 text-sm text-[var(--color-muted-foreground)]">Влез в акаунта, за да пратиш линк на някого.</p>
      )}
      {!placed && (
        <p className="mt-2 text-sm text-[var(--color-muted-foreground)]">Сложи мебел в стаята, за да има какво да се разглежда.</p>
      )}
      {note && <p className="mt-2 text-sm">{note}</p>}
      {url && (
        <input
          readOnly
          value={url}
          aria-label="Линк за клиента"
          className="mt-2 w-full rounded-md border border-neutral-300 bg-white px-2 py-1 text-sm text-neutral-900"
          onFocus={(event) => event.currentTarget.select()}
        />
      )}
    </div>
  )
}
