import { useState } from 'react'
import { DraftNumber } from '@/components/DraftNumber'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { formatEur } from '@/lib/cabinets/estimate'
import type { WorktopCost } from '@/lib/cabinets/worktop'
import { colorMatcher } from '@/lib/color-search'
import { cn, formatMm } from '@/lib/utils'
import { shopWorktop } from '@/lib/worktop-stock'
import {
  decorTitle,
  stockSizes,
  WORKTOP_DECOR_GROUPS,
  WORKTOP_DECORS,
  WORKTOP_KIND_NAMES,
  worktopBrand,
  worktopByCode,
  worktopByFinishId,
  worktopFinishId,
  worktopThumb,
  type WorktopKind,
} from '@/lib/worktop-decors'

/** The depth a price is looked up for in the list: the usual worktop. */
const USUAL_DEPTH_MM = 635

const isBack = (kind: WorktopKind) => kind === 'panel' || kind === 'kaindl'
/** The splashbacks are told apart by who makes them. */
const kindLabel = (kind: WorktopKind) => (isBack(kind) ? worktopBrand(kind) : WORKTOP_KIND_NAMES[kind])

/** The worktops (or the splashbacks), by kind, with a search over all of them and the price of a whole one. */
export function WorktopColors({
  value,
  kinds,
  plain,
  ariaLabel,
  onPick,
}: {
  value: string | null
  kinds: WorktopKind[]
  /** What no decor at all is called. */
  plain: string
  ariaLabel: string
  onPick: (finishId: string) => void
}) {
  const picked = value ? worktopByFinishId(value) : undefined
  const [kind, setKind] = useState<WorktopKind>(picked && kinds.includes(picked.kind) ? picked.kind : kinds[0]!)
  const [query, setQuery] = useState('')
  const matches = colorMatcher(query)
  const rows = WORKTOP_DECORS.flatMap((decor) =>
    (matches ? kinds : [kind]).flatMap((of) => (decor.kinds[of] && (!matches || matches(decor.code, decor.name)) ? [{ decor, kind: of }] : [])),
  )
  const priced = rows.map((row) => ({ ...row, eur: shopWorktop(worktopFinishId(row.decor.code, row.kind), USUAL_DEPTH_MM)?.eur ?? null }))
  // Those the shop does not have come last.
  const groups = WORKTOP_DECOR_GROUPS.map((group) => ({
    group,
    rows: priced.filter((row) => row.decor.group === group).sort((a, b) => Number(a.eur === null) - Number(b.eur === null)),
  })).filter((item) => item.rows.length > 0)
  return (
    <div className="flex flex-col gap-2">
      <input
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Търси: код или име (K551, дъб, мрамор…)"
        aria-label={`Търси: ${ariaLabel}`}
        className="h-9 w-full min-w-0 rounded-md border border-[var(--color-border)] bg-transparent px-2 text-base sm:text-sm"
      />
      {kinds.length > 1 && !matches && (
        <div className="grid grid-cols-2 gap-1" role="group" aria-label={`Вид: ${ariaLabel}`}>
          {kinds.map((of) => {
            const all = WORKTOP_DECORS.filter((decor) => decor.kinds[of])
            return (
              <button
                key={of}
                type="button"
                aria-pressed={kind === of}
                onClick={() => setKind(of)}
                className={cn(
                  'rounded-md border border-[var(--color-border)] px-2 py-1.5 text-left text-xs',
                  kind === of ? 'bg-[var(--color-primary)] text-[var(--color-primary-foreground)]' : 'hover:bg-[var(--color-muted)]',
                )}
              >
                <span className="block font-medium">{kindLabel(of)}</span>
                <span className="block opacity-80">
                  {all[0]?.kinds[of]?.mm} мм · {all.length} цвята
                </span>
              </button>
            )
          })}
        </div>
      )}
      <div className="max-h-96 overflow-y-auto rounded border border-[var(--color-border)] p-1.5">
        <button
          type="button"
          aria-pressed={value === ''}
          onClick={() => onPick('')}
          className={cn('w-full rounded border border-[var(--color-border)] px-2 py-1.5 text-left text-xs hover:bg-[var(--color-muted)]', value === '' && 'ring-2 ring-[var(--color-foreground)]')}
        >
          {plain}
        </button>
        {groups.length === 0 && <p className="px-1 py-2 text-xs text-[var(--color-muted-foreground)]">Няма такъв с „{query.trim()}“.</p>}
        {groups.map((item) => (
          <div key={item.group} className="mt-2">
            <p className="mb-1 text-xs font-medium">{item.group}</p>
            <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-3">
              {item.rows.map(({ decor, kind: of, eur }) => {
                const id = worktopFinishId(decor.code, of)
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={id === value}
                    title={`${decorTitle(decor)} · ${kindLabel(of)} ${decor.kinds[of]!.mm} мм`}
                    onClick={() => onPick(id)}
                    className={cn('min-w-0 overflow-hidden rounded border border-[var(--color-border)] text-left', id === value && 'ring-2 ring-[var(--color-foreground)]')}
                  >
                    <img src={worktopThumb(decor)} alt="" loading="lazy" className="aspect-square w-full object-cover" style={{ background: decor.color }} />
                    <span className="block px-1 pt-0.5 text-[11px] font-medium">{decor.code}</span>
                    <span className="block truncate px-1 pb-0.5 text-[10px] text-[var(--color-muted-foreground)]">{decor.name}</span>
                    {matches && kinds.length > 1 && <span className="block truncate px-1 text-[10px]">{kindLabel(of)}</span>}
                    <span className={cn('block truncate px-1 pb-0.5 text-[11px]', eur === null && 'text-[var(--color-muted-foreground)]')}>{eur === null ? 'без цена' : formatEur(eur)}</span>
                  </button>
                )
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

/** The size and the price of the picked splashback, and what is on its other side. */
export function SplashStockNote({ finishId, height, likeWorktop = false }: { finishId: string; height: number; likeWorktop?: boolean }) {
  const found = worktopByFinishId(finishId)
  if (!found) return null
  const shop = shopWorktop(finishId, height, true)
  const other = shop?.codes.find((code) => code !== found.decor.code)
  const otherDecor = other && worktopByCode(other, found.kind)
  return (
    <p className="mt-2 text-xs text-[var(--color-muted-foreground)]">
      {shop
        ? `${likeWorktop ? 'Като плота. ' : ''}Цял гръб ${formatMm(shop.long)} × ${formatMm(shop.deep)} × ${formatMm(shop.mm)} мм${shop.eur ? `: ${formatEur(shop.eur)} в G-Stroy` : ', в G-Stroy е без цена'}.${other ? ` Двустранен е: отзад е ${otherDecor ? decorTitle(otherDecor) : other}.` : ''}`
        : likeWorktop
          ? 'Гръб в цвета на плота няма в G-Stroy.'
          : 'Този гръб го няма в G-Stroy.'}
    </p>
  )
}

/** Whether a worktop (or a splashback) is paid whole, or only the part that is used. */
export function WholePrice({ word, whole, onWhole }: { word: 'плот' | 'гръб' | 'цокъл'; whole: boolean; onWhole: (whole: boolean) => void }) {
  return (
    <label className="mt-2 flex cursor-pointer items-start gap-2 text-sm">
      <Checkbox className="mt-0.5" checked={whole} onCheckedChange={(on) => onWhole(on === true)} />
      <span>
        Цялата цена на {word === 'плот' ? 'плота' : word === 'гръб' ? 'гърба' : 'цокъла'}
        <span className="block text-xs text-[var(--color-muted-foreground)]">Без отметка се смята само частта, която взимаме.</span>
      </span>
    </label>
  )
}

/** What a whole worktop (or splashback) costs, and whether it is paid whole or only the part that is used. */
export function WorktopPrice({
  word,
  cost,
  deep,
  length,
  eurPerMeter,
  onWhole,
  onPrice,
  onMeterPrice,
}: {
  word: 'плот' | 'гръб'
  cost: WorktopCost
  /** Front to back of the worktop, or the height of the splashback. */
  deep: number
  length: number
  eurPerMeter: number
  onWhole?: (whole: boolean) => void
  /** His own price for a whole one; 0 goes back to the shop's. */
  onPrice?: (key: string, eur: number) => void
  onMeterPrice?: (eurPerMeter: number) => void
}) {
  const { stock, shop, count, lengths } = cost
  const size = `${formatMm(stock.long)} × ${formatMm(stock.deep)} мм`
  const many = word === 'плот' ? 'цели плота' : 'цели гърба'
  const byMeter = !cost.priceKey
  return (
    <div className="w-full space-y-2">
      {onWhole && <WholePrice word={word} whole={cost.whole} onWhole={onWhole} />}
      {byMeter
        ? onMeterPrice && (
            <div className="w-32">
              <Label>Цена (€/метър)</Label>
              <DraftNumber className="mt-1" aria-label={word === 'плот' ? 'Цена на метър' : 'Цена на гърба на метър'} value={eurPerMeter || ''} onCommit={(n) => onMeterPrice(Math.max(0, n))} />
            </div>
          )
        : onPrice && (
            <div className="flex flex-wrap items-end gap-2">
              <div className="w-40">
                <Label>Цена за цял {word} (€)</Label>
                <DraftNumber className="mt-1" aria-label={`Цена за цял ${word}`} value={cost.wholeEur || ''} onCommit={(n) => n !== cost.wholeEur && onPrice(cost.priceKey, n === shop?.eur ? 0 : Math.max(0, n))} />
              </div>
              {cost.from === 'own' && shop?.eur ? (
                <Button type="button" size="sm" variant="outline" onClick={() => onPrice(cost.priceKey, 0)}>
                  Върни {formatEur(shop.eur)}
                </Button>
              ) : (
                <p className="pb-2 text-xs text-[var(--color-muted-foreground)]">{cost.from === 'shop' ? 'от G-Stroy' : cost.from === 'metre' ? 'по твоята цена на метър' : ''}</p>
              )}
            </div>
          )}
      <p className={cn('rounded px-2 py-1 text-sm font-medium', cost.from ? 'bg-[var(--color-muted)]' : 'bg-amber-400/25 text-amber-800 dark:text-amber-200')}>
        {!cost.from
          ? `${word === 'плот' ? 'Плотът' : 'Гърбът'} още е без цена и не влиза в сметката. Напиши колко струва ${byMeter ? 'метърът' : 'целият'}.`
          : !cost.whole
            ? `${formatMm(length)} от ${formatMm(stock.long)} мм${lengths.length > 1 ? `, ${lengths.length} реда` : ''} = ${formatEur(cost.eur)}`
            : count === 0
              ? `Излиза от остатъка на другия ${word}: не се плаща втори път.`
              : `${count === 1 ? `1 цял ${word}` : `${count} ${many}`} ${size} = ${formatEur(cost.eur)}${lengths.length > 1 ? `. От ${count === 1 ? 'него' : 'тях'} излизат ${lengths.map(formatMm).join(' + ')} мм.` : ''}`}
      </p>
      {word === 'плот' && shop && shop.deep < deep && (
        <p className="rounded bg-amber-400/25 px-2 py-1 text-sm text-amber-800 dark:text-amber-200">
          В G-Stroy този плот е дълбок {formatMm(shop.deep)} мм, а твоят е {formatMm(deep)} мм.
        </p>
      )}
    </div>
  )
}

/** The sizes the picked worktop comes in. When the one in the kitchen is of another thickness, a button makes it right. */
export function WorktopStockNote({ finishId, thickness, onThickness }: { finishId: string; thickness: number; onThickness?: (mm: number) => void }) {
  const found = worktopByFinishId(finishId)
  if (!found) return null
  const { stock } = found
  return (
    <div className="mt-2 flex flex-col gap-1 text-xs">
      <p className="text-[var(--color-muted-foreground)]">Kronospan го дава {stockSizes(stock)}.</p>
      {stock.mm !== thickness && (
        <div className="flex flex-wrap items-center gap-2 rounded bg-amber-400/25 px-2 py-1.5 text-amber-800 dark:text-amber-200">
          <p className="min-w-0 flex-1">
            Този плот е {stock.mm} мм, а в кухнята е сложен {thickness} мм.
          </p>
          {onThickness && (
            <button type="button" className="rounded border border-current px-2 py-1 font-medium" onClick={() => onThickness(stock.mm)}>
              Направи го {stock.mm} мм
            </button>
          )}
        </div>
      )}
    </div>
  )
}
