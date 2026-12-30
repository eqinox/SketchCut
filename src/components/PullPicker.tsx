import { useMemo, useState } from 'react'
import { Check, ChevronDown, ChevronUp, ExternalLink, Search, ZoomIn } from 'lucide-react'
import { PullZoom } from '@/components/PullZoom'
import {
  BALKAN_KIND_LABEL,
  BALKAN_PULLS,
  BALKAN_SOURCE,
  BALKAN_SOURCE_URL,
  balkanImage,
  balkanThumb,
  balkanUpdatedLabel,
  balkanUrl,
  type BalkanPull,
  type BalkanPullKind,
} from '@/lib/cabinets/balkanyug'
import { formatEur } from '@/lib/cabinets/estimate'
import { balkanOf, pullName, type PullSku } from '@/lib/cabinets/pulls'
import { useHold } from '@/lib/use-hold'
import { cn } from '@/lib/utils'

const BASE: { sku: PullSku; name: string }[] = [
  { sku: 'normal', name: 'Обикновена' },
  { sku: 'tara-96', name: 'Тара 96/128' },
  { sku: 'tara-160', name: 'Тара 160/192' },
  { sku: 'none', name: 'Без дръжка' },
]

/** The colours most handles come in, first; the rest are found by the search. */
const COLOR_CHIPS = ['Хром', 'Матхром', 'Черен мат', 'Инокс', 'Антик', 'Бакър', 'Бял', 'Злато']
const SIZE_CHIPS = [96, 128, 160, 192, 256, 320]
const PAGE = 36

function colorMatches(pull: BalkanPull, chip: string): boolean {
  const c = pull.color.toLowerCase()
  if (chip === 'Хром') return /хром/.test(c) && !/мат\s*хром|матхром/.test(c)
  if (chip === 'Матхром') return /мат\s*хром|матхром/.test(c)
  if (chip === 'Злато') return /злат|месинг|жълт/.test(c)
  if (chip === 'Бял') return /бял|бяло/.test(c)
  return c.includes(chip.toLowerCase())
}

/**
 * All the handles to choose from: the workshop's own, and Balkan Yug's with photo, code, size and
 * price. Search, kind, colour and hole centres narrow the list.
 */
export function PullCatalog({
  value,
  onPick,
  showPrices = true,
}: {
  /** Null: nothing chosen here yet (the project's own handle stays). */
  value: PullSku | null
  onPick: (sku: PullSku) => void
  /** The client sees the shop's prices only when the link shows prices. */
  showPrices?: boolean
}) {
  const [query, setQuery] = useState('')
  const [kind, setKind] = useState<BalkanPullKind | null>(null)
  const [color, setColor] = useState<string | null>(null)
  const [size, setSize] = useState<number | null>(null)
  const [shown, setShown] = useState(PAGE)
  // The handle whose photo is open on the whole screen.
  const [zoomed, setZoomed] = useState<BalkanPull | null>(null)
  const hold = useHold()
  const kinds = useMemo(
    () => (Object.keys(BALKAN_KIND_LABEL) as BalkanPullKind[]).filter((item) => BALKAN_PULLS.some((pull) => pull.kind === item)),
    [],
  )
  const list = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean)
    return BALKAN_PULLS.filter((pull) => {
      if (kind && pull.kind !== kind) return false
      if (color && !colorMatches(pull, color)) return false
      if (size && pull.sizeMm !== size) return false
      if (words.length === 0) return true
      const text = `${pull.name} ${pull.code} ${pull.color} ${pull.brand} ${pull.sizeMm ?? ''}`.toLowerCase()
      return words.every((word) => text.includes(word))
    })
  }, [query, kind, color, size])
  const chip = (on: boolean) =>
    cn('rounded-full border px-2.5 py-1 text-xs', on ? 'border-neutral-900 bg-neutral-900 text-white' : 'border-neutral-300 bg-white text-neutral-800')

  return (
    <div className="flex flex-col gap-2 text-sm text-neutral-900">
      <div className="flex flex-wrap gap-1.5">
        {BASE.map((item) => (
          <button key={item.sku} type="button" className={chip(value === item.sku)} onClick={() => onPick(item.sku)}>
            {item.name}
          </button>
        ))}
      </div>
      <div className="mt-1 flex flex-wrap items-baseline justify-between gap-x-2">
        <p className="font-semibold">Дръжки от {BALKAN_SOURCE}</p>
        <a href={BALKAN_SOURCE_URL} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-xs text-neutral-500 underline">
          цени от {balkanUpdatedLabel()} <ExternalLink className="h-3 w-3" />
        </a>
      </div>
      <label className="flex items-center gap-2 rounded-md border border-neutral-300 bg-white px-2">
        <Search className="h-4 w-4 text-neutral-500" />
        <input
          value={query}
          onChange={(event) => {
            setQuery(event.target.value)
            setShown(PAGE)
          }}
          placeholder="Търси: код, име, цвят…"
          className="h-9 w-full bg-transparent text-sm outline-none"
        />
      </label>
      <div className="flex flex-wrap gap-1.5">
        <button type="button" className={chip(kind === null)} onClick={() => setKind(null)}>
          Всички
        </button>
        {kinds.map((item) => (
          <button key={item} type="button" className={chip(kind === item)} onClick={() => { setKind(kind === item ? null : item); setShown(PAGE) }}>
            {BALKAN_KIND_LABEL[item]}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {COLOR_CHIPS.map((item) => (
          <button key={item} type="button" className={chip(color === item)} onClick={() => { setColor(color === item ? null : item); setShown(PAGE) }}>
            {item}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-xs text-neutral-500">Междуосие:</span>
        {SIZE_CHIPS.map((item) => (
          <button key={item} type="button" className={chip(size === item)} onClick={() => { setSize(size === item ? null : item); setShown(PAGE) }}>
            {item}
          </button>
        ))}
      </div>
      <p className="text-xs text-neutral-500">{list.length} дръжки · задръжте върху снимката, за да видите дръжката отблизо</p>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {list.slice(0, shown).map((pull) => {
          const sku: PullSku = `by-${pull.code}`
          const chosen = value === sku
          return (
            <li key={pull.code} className="relative">
              <button
                type="button"
                aria-pressed={chosen}
                title={`${pull.name} · ${pull.code}${pull.sizeMm ? ` · ${pull.sizeMm} мм` : ''} · ${pull.color}`}
                className={cn(
                  'relative flex w-full flex-col overflow-hidden rounded-lg border bg-white text-left select-none [-webkit-touch-callout:none]',
                  chosen ? 'border-neutral-900 ring-2 ring-neutral-900' : 'border-neutral-200 hover:border-neutral-400',
                )}
                {...hold(() => onPick(sku), pull.img ? () => setZoomed(pull) : undefined)}
              >
                {/* The shop's own photo, big enough to see the handle before choosing it. */}
                <span className="flex aspect-square w-full items-center justify-center bg-white p-1">
                  <img src={balkanThumb(pull)} alt={pull.name} loading="lazy" draggable={false} className="max-h-full max-w-full object-contain" />
                </span>
                <span className="border-t border-neutral-100 px-1.5 py-1">
                  <span className="line-clamp-2 block text-xs font-medium leading-tight">{pull.name}</span>
                  <span className="block truncate text-[11px] text-neutral-500">
                    {[pull.sizeMm ? `${pull.sizeMm} мм` : '', pull.color].filter(Boolean).join(' · ')}
                  </span>
                  {showPrices && <span className="block text-xs font-semibold tabular-nums">{formatEur(pull.priceEur)}/бр.</span>}
                </span>
                {chosen && (
                  <span className="absolute top-1 right-1 rounded-full bg-neutral-900 p-0.5 text-white">
                    <Check className="h-3.5 w-3.5" />
                  </span>
                )}
              </button>
              {pull.img && (
                <button
                  type="button"
                  aria-label={`Виж отблизо: ${pull.name}`}
                  title="Виж отблизо"
                  className="absolute top-1 left-1 rounded-full border border-neutral-300 bg-white/90 p-1.5 text-neutral-800 shadow-sm hover:bg-white"
                  onClick={() => setZoomed(pull)}
                >
                  <ZoomIn className="h-4 w-4" />
                </button>
              )}
            </li>
          )
        })}
      </ul>
      {zoomed && (
        <PullZoom
          pull={zoomed}
          showPrice={showPrices}
          chosen={value === `by-${zoomed.code}`}
          onPick={() => onPick(`by-${zoomed.code}`)}
          onClose={() => setZoomed(null)}
        />
      )}
      {list.length > shown && (
        <button type="button" className="rounded-md border border-neutral-300 bg-white py-2 text-sm" onClick={() => setShown((n) => n + PAGE)}>
          Покажи още ({list.length - shown})
        </button>
      )}
    </div>
  )
}

/** The chosen handle, small: its photo when it is from the shop. */
export function PullBadge({ sku, showPrice = true }: { sku: PullSku; showPrice?: boolean }) {
  const balkan = balkanOf(sku)
  return (
    <span className="flex min-w-0 items-center gap-2">
      {balkan && <img src={balkanThumb(balkan)} alt="" className="h-8 w-8 shrink-0 rounded bg-white object-contain" />}
      <span className="min-w-0">
        <span className="block truncate">{pullName(sku)}</span>
        {balkan && (
          <span className="block truncate text-xs opacity-70">
            {BALKAN_SOURCE} · {balkan.code}
            {showPrice ? ` · ${formatEur(balkan.priceEur)}` : ''}
          </span>
        )}
      </span>
    </span>
  )
}

/** A button with the chosen handle that opens the whole list under it. */
export function PullSelect({
  value,
  onChange,
  className,
  showPrices = true,
}: {
  value: PullSku
  onChange: (sku: PullSku) => void
  className?: string
  showPrices?: boolean
}) {
  const [open, setOpen] = useState(false)
  const balkan = balkanOf(value)
  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <button
        type="button"
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-2 rounded-md border border-[var(--color-border,#d4d4d4)] px-2 py-1.5 text-left text-sm"
        onClick={() => setOpen((on) => !on)}
      >
        <PullBadge sku={value} showPrice={showPrices} />
        {open ? <ChevronUp className="h-4 w-4 shrink-0" /> : <ChevronDown className="h-4 w-4 shrink-0" />}
      </button>
      {balkan && !open && (
        <a href={balkanUrl(balkan)} target="_blank" rel="noreferrer" className="w-fit">
          <img src={balkanImage(balkan)} alt={pullName(value)} className="max-h-40 rounded-md bg-white object-contain" />
        </a>
      )}
      {open && (
        <div className="max-h-[60vh] overflow-y-auto rounded-md border border-neutral-200 bg-neutral-50 p-2">
          <PullCatalog
            value={value}
            showPrices={showPrices}
            onPick={(sku) => {
              onChange(sku)
              setOpen(false)
            }}
          />
        </div>
      )}
    </div>
  )
}
