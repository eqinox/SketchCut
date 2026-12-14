import { useCallback, useEffect, useState } from 'react'
import type { BoardFinish } from '@/lib/board-finishes'
import { formatEur } from '@/lib/cabinets'
import { pullName } from '@/lib/cabinets/pulls'
import { fetchClientReplies, type ClientChoices, type ClientReply } from '@/lib/client-room'
import { captureVariant, variantFinishIds, variantMatches, type ColorVariant } from '@/lib/color-variants'
import { generateId } from '@/lib/utils'
import { deleteClientReply } from '@/lib/firebase'
import { finishLabel, resolveBoardFinish } from '@/lib/kronospan-color'
import { PLAIN_BOARD } from '@/lib/project-colors'
import { buildRoomShare, publishRoomShare, savePreview, type OwnerPricing } from '@/lib/room-share'
import type { RoomPlan } from '@/lib/room'
import { formatDate, WEEK_DAYS } from '@/lib/lead-time'
import { offerLeadTime } from '@/lib/offer'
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
  onWorkDaysChange,
  onApplyChoices,
  onShowVariant,
  onVariantsChange,
}: {
  room: RoomPlan
  cabinets: CabinetInstance[]
  finishes: BoardFinish[]
  userId: string | null
  /** The workshop's prices. Without them the link cannot show a price. */
  pricing?: OwnerPricing | null
  /** Saves the days the workshop works on orders. */
  onWorkDaysChange?: (workDays: number[]) => void
  /** Puts a client's choice on this project. */
  onApplyChoices?: (choices: ClientChoices) => void
  /** Puts a saved variant back on the project. */
  onShowVariant?: (variant: ColorVariant) => void
  /** Saves the list of variants with the project. */
  onVariantsChange?: (variants: ColorVariant[]) => void
}) {
  const [busy, setBusy] = useState(false)
  const [url, setUrl] = useState('')
  const [note, setNote] = useState('')
  const [showPrice, setShowPrice] = useState(false)
  const [showBoardPrice, setShowBoardPrice] = useState(false)
  const [showShoppingList, setShowShoppingList] = useState(false)
  const [showOffer, setShowOffer] = useState(false)
  const [showCabinetPrices, setShowCabinetPrices] = useState(false)
  const [daysOpen, setDaysOpen] = useState(false)
  const placed = room.pieces.length > 0

  const publish = async () => {
    if (!userId || !placed || busy) return
    setBusy(true)
    setNote('')
    setUrl('')
    try {
      const share = buildRoomShare(room, cabinets, finishes, { showPrice, showBoardPrice, showShoppingList, showOffer, showCabinetPrices }, pricing)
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
      const address = savePreview(buildRoomShare(room, cabinets, finishes, { showPrice, showBoardPrice, showShoppingList, showOffer, showCabinetPrices }, pricing))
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
      {onVariantsChange && (
        <VariantList
          variants={room.variants ?? []}
          cabinets={cabinets}
          finishes={finishes}
          onChange={onVariantsChange}
          onShow={onShowVariant}
        />
      )}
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
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            className="h-4 w-4"
            checked={showCabinetPrices}
            disabled={!pricing}
            onChange={(event) => setShowCabinetPrices(event.target.checked)}
          />
          Клиентът вижда цената на всеки шкаф над него в 3D
        </label>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            className="h-4 w-4"
            checked={showShoppingList}
            disabled={!pricing?.shoppingList}
            onChange={(event) => setShowShoppingList(event.target.checked)}
          />
          Клиентът вижда списъка за пазаруване с цените (плочи, кант, фурнитура)
        </label>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            className="h-4 w-4"
            checked={showOffer}
            disabled={!pricing?.offer}
            onChange={(event) => setShowOffer(event.target.checked)}
          />
          Клиентът вижда оферта: материали, капаро, изработка, крайна цена и срок
        </label>
        {/* Worked out only while the offer is on: it builds the whole project. */}
        {pricing?.offer && showOffer && <OfferLeadTime pricing={pricing} open={daysOpen} onOpen={setDaysOpen} onChange={onWorkDaysChange} />}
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
      {userId && <ClientReplies userId={userId} finishes={finishes} onApply={onApplyChoices} />}
    </div>
  )
}

/**
 * Ready colour variants for the client: the project's colours saved as they are now, then changed
 * (whole colour groups, or one side in another colour) and saved again. They go with the link.
 */
function VariantList({
  variants,
  cabinets,
  finishes,
  onChange,
  onShow,
}: {
  variants: ColorVariant[]
  cabinets: CabinetInstance[]
  finishes: BoardFinish[]
  onChange: (variants: ColorVariant[]) => void
  onShow?: (variant: ColorVariant) => void
}) {
  const [asking, setAsking] = useState<string | null>(null)
  const current = variants.find((variant) => variantMatches(cabinets, variant))
  const full = variants.length >= 8
  const add = () => {
    if (full) return
    onChange([...variants, captureVariant(cabinets, generateId(), `Вариант ${variants.length + 1}`)])
  }
  const patch = (id: string, next: Partial<ColorVariant>) => onChange(variants.map((variant) => (variant.id === id ? { ...variant, ...next } : variant)))
  return (
    <div className="mt-3 rounded-md border border-[var(--color-border)] p-2">
      <h5 className="text-sm font-semibold">Варианти на цветовете за клиента</h5>
      <p className="mt-1 text-xs text-[var(--color-muted-foreground)]">
        Запази цветовете на проекта като вариант. После ги смени — цяла група от «Цветове на проекта» или отделна страница с
        десен бутон в 3D — и запази следващия. Клиентът превключва вариантите от бутона «Варианти» в линка. След промяна
        направи линка наново.
      </p>
      <ul className="mt-2 flex flex-col gap-1.5">
        {variants.map((variant) => {
          const ids = variantFinishIds(variant)
          const isNow = current?.id === variant.id
          return (
            <li key={variant.id} className="rounded-md border border-[var(--color-border)] p-1.5 text-sm">
              <div className="flex flex-wrap items-center gap-1.5">
                <input
                  value={variant.name}
                  maxLength={60}
                  aria-label="Име на варианта"
                  className="min-w-0 flex-1 rounded border border-neutral-300 bg-white px-1.5 py-0.5 text-sm text-neutral-900"
                  onChange={(event) => patch(variant.id, { name: event.target.value })}
                />
                <span className="flex gap-0.5">
                  {ids.slice(0, 6).map((id) => (
                    <FinishDot key={id} finishes={finishes} id={id} />
                  ))}
                </span>
                {isNow && <span className="rounded bg-emerald-100 px-1.5 text-xs text-emerald-900">сега в проекта</span>}
              </div>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {onShow && !isNow && (
                  <button type="button" className="rounded-md border border-neutral-400 bg-white px-2 py-0.5 text-xs text-neutral-900" onClick={() => onShow(variant)}>
                    Покажи в проекта
                  </button>
                )}
                {!isNow && (
                  <button
                    type="button"
                    className="rounded-md border border-neutral-300 px-2 py-0.5 text-xs"
                    title="Този вариант става като цветовете в проекта сега"
                    onClick={() => patch(variant.id, { looks: captureVariant(cabinets, variant.id, variant.name).looks })}
                  >
                    Запиши сегашните цветове тук
                  </button>
                )}
                {asking === variant.id ? (
                  <>
                    <span className="self-center text-xs">Да го изтрия ли?</span>
                    <button
                      type="button"
                      className="rounded-md border border-red-700 bg-red-700 px-2 py-0.5 text-xs text-white"
                      onClick={() => {
                        setAsking(null)
                        onChange(variants.filter((item) => item.id !== variant.id))
                      }}
                    >
                      Да, изтрий
                    </button>
                    <button type="button" className="rounded-md border border-neutral-300 px-2 py-0.5 text-xs" onClick={() => setAsking(null)}>
                      Не
                    </button>
                  </>
                ) : (
                  <button type="button" className="rounded-md border border-neutral-300 px-2 py-0.5 text-xs" onClick={() => setAsking(variant.id)}>
                    Изтрий
                  </button>
                )}
              </div>
            </li>
          )
        })}
      </ul>
      <button
        type="button"
        className="mt-2 rounded-md border border-neutral-400 bg-white px-3 py-1.5 text-sm text-neutral-900 disabled:opacity-50"
        disabled={full || !!current}
        title={current ? `Цветовете сега са като „${current.name}“: смени нещо, за да запазиш нов вариант.` : undefined}
        onClick={add}
      >
        + Запази сегашните цветове като вариант
      </button>
      {current && variants.length > 0 && (
        <p className="mt-1 text-xs text-[var(--color-muted-foreground)]">Смени цветове в проекта, за да запазиш следващ вариант.</p>
      )}
    </div>
  )
}

function finishName(finishes: BoardFinish[], id: string): string {
  if (id === PLAIN_BOARD) return 'Обикновена плоча'
  return resolveBoardFinish(finishes, id)?.name ?? (id || 'без цвят')
}

function FinishDot({ finishes, id }: { finishes: BoardFinish[]; id: string }) {
  const finish = id ? resolveBoardFinish(finishes, id) : undefined
  // The name shows on hover, with the brand in front (Kronospan or Kastamonu).
  const name = finish ? finishLabel(finish) : id ? id : 'Обикновена плоча'
  return (
    <span
      role="img"
      aria-label={name}
      title={name}
      className="inline-block h-4 w-4 shrink-0 overflow-hidden rounded border border-neutral-400 align-middle"
      style={{ background: finish?.color ?? '#c4a574' }}
    >
      {finish?.image ? <img src={finish.image} alt="" className="h-full w-full object-cover" /> : null}
    </span>
  )
}

/** What clients sent from their links («Изпрати избора»): newest first, to put on the project or delete. */
function ClientReplies({
  userId,
  finishes,
  onApply,
}: {
  userId: string
  finishes: BoardFinish[]
  onApply?: (choices: ClientChoices) => void
}) {
  const [replies, setReplies] = useState<ClientReply[] | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  // The reply waiting for a second click to be deleted (asked on the page: some browsers block pop-ups).
  const [asking, setAsking] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      setReplies(await fetchClientReplies(userId))
    } catch (problem) {
      setError(problem instanceof Error && problem.message ? problem.message : 'Изборите не се заредиха.')
    } finally {
      setLoading(false)
    }
  }, [userId])

  useEffect(() => {
    let cancel = false
    fetchClientReplies(userId)
      .then((rows) => {
        if (!cancel) setReplies(rows)
      })
      .catch((problem: unknown) => {
        if (!cancel) setError(problem instanceof Error && problem.message ? problem.message : 'Изборите не се заредиха.')
      })
    return () => {
      cancel = true
    }
  }, [userId])

  const remove = async (id: string) => {
    setAsking(null)
    try {
      await deleteClientReply(userId, id)
      setReplies((rows) => rows?.filter((row) => row.id !== id) ?? null)
    } catch (problem) {
      setError(problem instanceof Error && problem.message ? problem.message : 'Не се изтри.')
    }
  }

  return (
    <div className="mt-4">
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-sm font-semibold">
          Избор от клиенти{replies && replies.length > 0 ? ` (${replies.length})` : ''}
        </h4>
        <button
          type="button"
          className="rounded-md border border-neutral-300 px-2 py-1 text-xs disabled:opacity-50"
          disabled={loading}
          onClick={() => void load()}
        >
          {loading ? 'Зарежда…' : 'Обнови'}
        </button>
      </div>
      <p className="mt-1 text-xs text-[var(--color-muted-foreground)]">
        Каквото клиентът е избрал от своя линк и е натиснал «Изпрати избора». «Сложи в проекта» сменя цветовете, дръжките, пантите и водачите
        в този проект (може да се върне с «Назад»).
      </p>
      {error && <p className="mt-2 text-sm text-[var(--color-destructive)]">{error}</p>}
      {replies && replies.length === 0 && <p className="mt-2 text-sm text-[var(--color-muted-foreground)]">Още няма изпратени избори.</p>}
      <ul className="mt-2 flex flex-col gap-2">
        {replies?.map((reply) => {
          const swaps = Object.entries(reply.choices.colors)
          const handle = reply.choices.handle ? pullName(reply.choices.handle) : null
          const motion = (m: string | null | undefined) => (m === 'soft' ? 'с плавно прибиране' : 'обикновени')
          const nothing = swaps.length === 0 && !handle && !reply.choices.hinges && !reply.choices.slides
          return (
            <li key={reply.id} className="rounded-md border border-[var(--color-border)] p-2 text-sm">
              <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                <span className="font-medium">{reply.name || 'Без име'}</span>
                <span className="text-xs text-[var(--color-muted-foreground)]">
                  {reply.createdAt ? new Date(reply.createdAt).toLocaleString('bg-BG', { dateStyle: 'short', timeStyle: 'short' }) : ''}
                </span>
              </div>
              {reply.choices.variant && <p className="mt-1">Вариант: <span className="font-medium">{reply.variantName || 'без име'}</span></p>}
              {nothing && !reply.choices.variant && <p className="mt-1">Харесва го както е в проекта.</p>}
              {swaps.map(([from, to]) => (
                <p key={from} className="mt-1 flex flex-wrap items-center gap-1">
                  <FinishDot finishes={finishes} id={from} />
                  <span>{finishName(finishes, from)}</span>
                  <span aria-hidden>→</span>
                  <FinishDot finishes={finishes} id={to} />
                  <span className="font-medium">{finishName(finishes, to)}</span>
                </p>
              ))}
              {handle && <p className="mt-1">Дръжки: {handle}</p>}
              {reply.choices.hinges && <p className="mt-1">Панти: {motion(reply.choices.hinges)}</p>}
              {reply.choices.slides && <p className="mt-1">Водачи: {motion(reply.choices.slides)}</p>}
              {reply.price != null && <p className="mt-1">Цена, която видя: {formatEur(reply.price)}</p>}
              {reply.note && <p className="mt-1 rounded bg-[var(--color-muted)] px-2 py-1 whitespace-pre-wrap">{reply.note}</p>}
              <div className="mt-2 flex flex-wrap gap-2">
                {onApply && (!nothing || !!reply.choices.variant) && (
                  <button
                    type="button"
                    className="rounded-md border border-neutral-400 bg-white px-2 py-1 text-xs text-neutral-900"
                    onClick={() => onApply(reply.choices)}
                  >
                    Сложи в проекта
                  </button>
                )}
                {asking === reply.id ? (
                  <>
                    <span className="self-center text-xs">Да го изтрия ли?</span>
                    <button
                      type="button"
                      className="rounded-md border border-red-700 bg-red-700 px-2 py-1 text-xs text-white"
                      onClick={() => void remove(reply.id)}
                    >
                      Да, изтрий
                    </button>
                    <button type="button" className="rounded-md border border-neutral-300 px-2 py-1 text-xs" onClick={() => setAsking(null)}>
                      Не
                    </button>
                  </>
                ) : (
                  <button type="button" className="rounded-md border border-neutral-300 px-2 py-1 text-xs" onClick={() => setAsking(reply.id)}>
                    Изтрий
                  </button>
                )}
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/**
 * How long the work takes, and on which days of the week it is done (asked once, kept in the
 * settings). Saturdays and Sundays unless chosen otherwise.
 */
function OfferLeadTime({
  pricing,
  open,
  onOpen,
  onChange,
}: {
  pricing: OwnerPricing
  open: boolean
  onOpen: (open: boolean) => void
  onChange?: (workDays: number[]) => void
}) {
  const workDays = pricing.hardware.workDays
  const quote = pricing.offer?.()
  const lead = quote ? offerLeadTime({ ...quote, workDays }) : null
  return (
    <div className="ml-6 flex flex-col gap-1.5 text-sm">
      {lead && lead.days > 0 && (
        <p className="text-[var(--color-muted-foreground)]">
          Изработка: <span className="font-medium text-[var(--color-foreground)]">{lead.days} работни дни</span> ({lead.workDays}) + 1 ден резерв
          {lead.finish ? ` · клиентът вижда срок до ${formatDate(lead.finish)} (при капаро днес)` : ''}
        </p>
      )}
      <button
        type="button"
        className="w-fit rounded-md border border-[var(--color-border)] px-2.5 py-1 text-sm"
        aria-expanded={open}
        onClick={() => onOpen(!open)}
      >
        В кои дни работиш: {WEEK_DAYS.filter((_, day) => workDays.includes(day)).join(', ')}
      </button>
      {open && (
        <div className="flex flex-wrap gap-1.5">
          {WEEK_DAYS.map((label, day) => {
            const on = workDays.includes(day)
            return (
              <button
                key={label}
                type="button"
                aria-pressed={on}
                className={`h-9 w-11 rounded-md border text-sm ${on ? 'border-transparent bg-[var(--color-primary)] text-[var(--color-primary-foreground)]' : 'border-[var(--color-border)]'}`}
                onClick={() => {
                  const next = on ? workDays.filter((item) => item !== day) : [...workDays, day].sort()
                  // At least one day: with none the work would never end.
                  if (next.length > 0) onChange?.(next)
                }}
              >
                {label}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
