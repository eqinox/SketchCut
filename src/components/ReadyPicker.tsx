import { type ReactNode, useState } from 'react'
import { ExternalLink } from 'lucide-react'
import { OpenButton } from '@/components/ui/choice'
import { Hint, Warning } from '@/components/ui/texts'
import { WholePrice } from '@/components/WorktopColors'
import { balkanFinish, BALKAN_SOURCE } from '@/lib/cabinets/balkanyug'
import { formatEur } from '@/lib/cabinets/estimate'
import { cn, formatMm } from '@/lib/utils'

/** One thing in the shop's list. */
export type ReadyItem = {
  id: string
  title: string
  color: string
  thumb: string
  eur: number
  /** One is sold this long. */
  long: number
  note: string
  /** The note is something to look out for. */
  warn?: boolean
}

function Picture({ item, className }: { item: Pick<ReadyItem, 'thumb' | 'color'>; className?: string }) {
  const style = { background: balkanFinish(item.color).color }
  // The shop has no photo of some colours: then the colour itself.
  return item.thumb ? <img src={item.thumb} alt="" loading="lazy" className={cn('object-cover', className)} style={style} /> : <span className={cn('block', className)} style={style} />
}

/** Which ready piece from the shop: a row with the picked one, and the list with photos and prices behind „Смени“. It stays open after a pick. */
export function ReadyRow({
  word,
  picked,
  groups,
  url,
  onPick,
}: {
  word: keyof typeof WORDS
  picked: ReadyItem
  groups: { label: string; items: ReadyItem[] }[]
  /** The shop's page with all of them. */
  url: string
  onPick: (id: string) => void
}) {
  const [open, setOpen] = useState(false)
  return (
    <div className="w-full rounded-md border border-[var(--color-border)] p-2 text-sm">
      <div className="flex items-center gap-2">
        <Picture item={picked} className="h-8 w-8 shrink-0 rounded border border-[var(--color-border)]" />
        <div className="min-w-0 flex-1">
          <p className="font-medium">{word}</p>
          <Hint>{picked.title}</Hint>
        </div>
        <OpenButton open={open} label={`Смени ${WORDS[word].that}`} onClick={() => setOpen(!open)} />
      </div>
      {open && (
        <div className="mt-2 max-h-96 overflow-y-auto rounded border border-[var(--color-border)] p-1.5">
          {groups.map(({ label, items }) => (
            <div key={label} className="mb-2">
              <p className="mb-1 text-xs font-medium">{label}</p>
              <div className="grid grid-cols-3 gap-1.5">
                {items.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={item.id === picked.id}
                    title={item.title}
                    onClick={() => onPick(item.id)}
                    className={cn('min-w-0 overflow-hidden rounded border border-[var(--color-border)] text-left', item.id === picked.id && 'ring-2 ring-[var(--color-foreground)]')}
                  >
                    <Picture item={item} className="aspect-[4/3] w-full" />
                    <span className="block truncate px-1 pt-0.5 text-[11px] font-medium">{item.color}</span>
                    <span className="block px-1 text-[11px]">
                      {formatEur(item.eur)} за {formatMm(item.long / 1000)} м
                    </span>
                    <span className={cn('block px-1 pb-0.5 text-[10px]', item.warn ? 'text-amber-700 dark:text-amber-300' : 'text-[var(--color-muted-foreground)]')}>{item.note}</span>
                  </button>
                ))}
              </div>
            </div>
          ))}
          <a href={url} target="_blank" rel="noreferrer" className="flex items-center gap-1 px-1 text-xs underline">
            Всички в {BALKAN_SOURCE} <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      )}
    </div>
  )
}

const WORDS = {
  Цокъл: { one: 'цокъл', whole: 'цял цокъл', many: 'цели цокъла', that: 'цокъла' },
  Водобран: { one: 'водобран', whole: 'цял водобран', many: 'цели водобрана', that: 'водобрана' },
} as const

type ReadyCost<Kind extends string> = {
  /** Whole ones are paid, not only the length that is used. */
  whole: boolean
  count: number
  lengths: number[]
  wholeEur: number
  eur: number
  parts: { part: { kind: Kind; code: string }; count: number; eur: number }[]
  missing: Kind[]
}

/** What is bought of a ready thing and what it costs: whole ones or a length, its corners and caps, and where it is in the shop. */
export function ReadyPrice<Kind extends string>({
  word,
  cost,
  own,
  long,
  totalEur,
  partNames,
  code,
  url,
  gone,
  onWhole,
  children,
}: {
  word: keyof typeof WORDS
  cost: ReadyCost<Kind>
  /** The lengths that are needed here. */
  own: number[]
  /** One is sold this long. */
  long: number
  totalEur: number
  /** One and many. */
  partNames: Record<Kind, readonly [string, string]>
  code: string
  url: string
  gone?: boolean
  onWhole?: (whole: boolean) => void
  /** Over the link to the shop. */
  children?: ReactNode
}) {
  const { one, whole, many } = WORDS[word]
  const { count } = cost
  return (
    <>
      {gone && <Warning>Този {one} вече го няма в магазина. Цената е последната, която имаше.</Warning>}
      {onWhole && <WholePrice word={one} whole={cost.whole} onWhole={onWhole} />}
      <div className="rounded bg-[var(--color-muted)] px-2 py-1 text-sm">
        <p className="font-medium">
          {!cost.whole
            ? `${formatMm(own.reduce((sum, mm) => sum + mm, 0))} от ${formatMm(long)} мм = ${formatEur(cost.eur)}`
            : count === 0
              ? `Излиза от остатъка на другия ${one}: не се плаща втори път.`
              : `${count === 1 ? `1 ${whole}` : `${count} ${many}`} по ${formatMm(long)} мм × ${formatEur(cost.wholeEur)} = ${formatEur(cost.eur)}`}
        </p>
        {cost.whole && count > 0 && cost.lengths.length > 1 && <p className="text-xs">За {cost.lengths.map(formatMm).join(' + ')} мм.</p>}
        {cost.parts.map(({ part, count: pieces, eur }) => (
          <p key={part.kind}>
            {pieces} {partNames[part.kind][pieces === 1 ? 0 : 1]} × {formatEur(eur)} = {formatEur(pieces * eur)}
          </p>
        ))}
        {cost.parts.length > 0 && <p className="font-medium">Общо {formatEur(totalEur)}</p>}
      </div>
      {cost.missing.length > 0 && (
        <Hint>
          В магазина няма {cost.missing.map((kind) => partNames[kind][0]).join(' и ')} за този {one}.
        </Hint>
      )}
      {children}
      <a href={url} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-xs underline">
        {BALKAN_SOURCE}, код {code} <ExternalLink className="h-3 w-3" />
      </a>
    </>
  )
}
