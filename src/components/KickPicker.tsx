import { useState } from 'react'
import { ExternalLink } from 'lucide-react'
import { WholePrice } from '@/components/WorktopColors'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { balkanFinish, BALKAN_SOURCE } from '@/lib/cabinets/balkanyug'
import { formatEur } from '@/lib/cabinets/estimate'
import { KICK_PART_NAMES, kickCost, kickLengths, kickTotalEur, type KickParams } from '@/lib/cabinets/kick'
import { KICK_MADE, kickThumb, kickTitle, kickUrl, KICKS_SOURCE_URL, SHOP_KICKS, shopKick, sizeFor, type ShopKick } from '@/lib/cabinets/kick-stock'
import type { HardwareSettings } from '@/lib/settings'
import { cn, formatMm } from '@/lib/utils'
import type { CabinetInstance } from '@/types'

function Picture({ kick, className }: { kick: ShopKick; className?: string }) {
  return <img src={kickThumb(kick)} alt="" loading="lazy" className={cn('object-cover', className)} style={{ background: balkanFinish(kick.color).color }} />
}

/** Which ready plinth: a row with the picked one, and the shop's list with photos and prices behind „Смени“. It stays open after a pick. */
export function KickRow({ kickId, high, onPick }: { kickId: string; high: number; onPick: (kickId: string) => void }) {
  const [open, setOpen] = useState(false)
  const picked = shopKick(kickId)
  return (
    <div className="w-full rounded-md border border-[var(--color-border)] p-2 text-sm">
      <div className="flex items-center gap-2">
        <Picture kick={picked} className="h-8 w-8 shrink-0 rounded border border-[var(--color-border)]" />
        <div className="min-w-0 flex-1">
          <p className="font-medium">Цокъл</p>
          <p className="text-xs text-[var(--color-muted-foreground)]">{kickTitle(picked)}</p>
        </div>
        <Button type="button" size="sm" variant={open ? 'default' : 'outline'} aria-expanded={open} aria-label="Смени цокъла" onClick={() => setOpen(!open)}>
          {open ? 'Затвори' : 'Смени'}
        </Button>
      </div>
      {open && (
        <div className="mt-2 max-h-96 overflow-y-auto rounded border border-[var(--color-border)] p-1.5">
          {KICK_MADE.map(({ made, label }) => (
            <div key={made} className="mb-2">
              <p className="mb-1 text-xs font-medium">{label}</p>
              <div className="grid grid-cols-3 gap-1.5">
                {SHOP_KICKS.filter((kick) => kick.made === made && (!kick.gone || kick.id === picked.id)).map((kick) => {
                  const size = sizeFor(kick.sizes, high)!
                  return (
                    <button
                      key={kick.id}
                      type="button"
                      aria-pressed={kick.id === picked.id}
                      title={kickTitle(kick)}
                      onClick={() => onPick(kick.id)}
                      className={cn('min-w-0 overflow-hidden rounded border border-[var(--color-border)] text-left', kick.id === picked.id && 'ring-2 ring-[var(--color-foreground)]')}
                    >
                      <Picture kick={kick} className="aspect-[4/3] w-full" />
                      <span className="block truncate px-1 pt-0.5 text-[11px] font-medium">{kick.color}</span>
                      <span className="block px-1 text-[11px]">
                        {formatEur(size.eur)} за {formatMm(kick.long / 1000)} м
                      </span>
                      <span className={cn('block px-1 pb-0.5 text-[10px]', Math.abs(size.high - high) > 1 ? 'text-amber-700 dark:text-amber-300' : 'text-[var(--color-muted-foreground)]')}>
                        висок {formatMm(size.high)} мм
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
          <a href={KICKS_SOURCE_URL} target="_blank" rel="noreferrer" className="flex items-center gap-1 px-1 text-xs underline">
            Всички в {BALKAN_SOURCE} <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      )}
    </div>
  )
}

/** The plinth under a row of base cabinets: which one, its sides, and what is bought for it. */
export function KickEditor({
  params: p,
  minutes,
  hardware,
  cabinets,
  onPatch,
  onPick,
  onWhole,
}: {
  params: KickParams
  minutes: number
  hardware: HardwareSettings
  /** The project: another plinth may come out of the same whole one. */
  cabinets: CabinetInstance[]
  onPatch: (patch: Partial<KickParams>) => void
  onPick: (kickId: string) => void
  onWhole?: (whole: boolean) => void
}) {
  const cost = kickCost(p, hardware, cabinets)
  const { kick, size, count } = cost
  const own = kickLengths(p)
  const sides = [
    ['Отляво', p.left, p.openLeft, 'noLeft'],
    ['Отдясно', p.right, p.openRight, 'noRight'],
  ] as const
  const warn = 'w-full rounded bg-amber-400/25 px-2 py-1 text-sm text-amber-800 dark:text-amber-200'
  return (
    <div className="mt-3 flex flex-wrap items-end gap-3 rounded-md border border-orange-500/60 bg-orange-500/5 p-3">
      <p className="w-full text-sm font-medium">
        Цокъл · {p.boards.map(formatMm).join(' + ')} × {formatMm(p.height)} мм
      </p>
      <p className="w-full text-xs text-[var(--color-muted-foreground)]">
        Купува се готов: без кант и не влиза в разкроя. Следва шкафовете. Слагането е {formatMm(own.length * minutes)} мин.
      </p>
      <KickRow kickId={p.kickId} high={p.height} onPick={onPick} />
      {size.high > p.height + 1 && (
        <p className={warn}>
          Този цокъл е висок {formatMm(size.high)} мм, а крачетата са {formatMm(p.height)} мм. Трябва да се свали.
        </p>
      )}
      {size.high < p.height - 1 && (
        <p className={warn}>
          Най-високият такъв цокъл е {formatMm(size.high)} мм, а крачетата са {formatMm(p.height)} мм.
        </p>
      )}
      {kick.gone && <p className={warn}>Този цокъл вече го няма в магазина. Цената е последната, която имаше.</p>}
      <div>
        <Label>Страни</Label>
        <div className="mt-1 flex gap-1" role="group" aria-label="Страни на цокъла">
          <Button type="button" size="sm" disabled>
            Отпред
          </Button>
          {sides.map(([label, on, open, key]) => (
            <Button key={key} type="button" size="sm" variant={on ? 'default' : 'outline'} aria-pressed={on} disabled={!open} onClick={() => onPatch({ [key]: on })}>
              {label}
            </Button>
          ))}
        </div>
      </div>
      {(p.left || p.right) && <p className="w-full text-xs text-[var(--color-muted-foreground)]">Парчето отстрани е {formatMm(p.depth - p.thickness)} мм.</p>}
      {(!p.openLeft || !p.openRight) && <p className="w-full text-xs text-[var(--color-muted-foreground)]">Където редът опира в стена или в друго, цокъл отстрани не трябва.</p>}
      <div className="w-full space-y-2">
        {onWhole && <WholePrice word="цокъл" whole={cost.whole} onWhole={onWhole} />}
        <div className="rounded bg-[var(--color-muted)] px-2 py-1 text-sm">
          <p className="font-medium">
            {!cost.whole
              ? `${formatMm(own.reduce((sum, mm) => sum + mm, 0))} от ${formatMm(kick.long)} мм = ${formatEur(cost.eur)}`
              : count === 0
                ? 'Излиза от остатъка на другия цокъл: не се плаща втори път.'
                : `${count === 1 ? '1 цял цокъл' : `${count} цели цокъла`} по ${formatMm(kick.long)} мм × ${formatEur(cost.wholeEur)} = ${formatEur(cost.eur)}`}
          </p>
          {cost.whole && count > 0 && cost.lengths.length > 1 && <p className="text-xs">За {cost.lengths.map(formatMm).join(' + ')} мм.</p>}
          {cost.parts.map(({ part, count: many, eur }) => (
            <p key={part.code}>
              {many} {KICK_PART_NAMES[part.kind][many === 1 ? 0 : 1]} × {formatEur(eur)} = {formatEur(many * eur)}
            </p>
          ))}
          {cost.parts.length > 0 && <p className="font-medium">Общо {formatEur(kickTotalEur(cost))}</p>}
        </div>
        {cost.missing.length > 0 && (
          <p className="text-xs text-[var(--color-muted-foreground)]">В магазина няма {cost.missing.map((kind) => KICK_PART_NAMES[kind][0]).join(' и ')} за този цокъл.</p>
        )}
        <a href={kickUrl(kick)} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-xs underline">
          {BALKAN_SOURCE}, код {size.code} <ExternalLink className="h-3 w-3" />
        </a>
      </div>
    </div>
  )
}
