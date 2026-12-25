import { useState } from 'react'
import type { BoardFinish } from '@/lib/board-finishes'
import {
  BOARD_BRANDS,
  KRONOSPAN_BOARDS,
  KRONOSPAN_GROUP_ORDER,
  boardBrandName,
  boardNeedsPrice,
  defaultKronospanBoard,
  finishLabel,
  kronospanBoardId,
  kronospanBoardsFor,
  kronospanColor,
  kronospanPriceLabel,
  type BoardBrand,
  type KronospanBoard,
  type KronospanSwatch,
} from '@/lib/kronospan-color'
import { cn } from '@/lib/utils'

function SwatchButton({
  swatch,
  chosen,
  added,
  title,
  noPrice,
  onPick,
}: {
  swatch: KronospanSwatch
  chosen?: boolean
  added?: boolean
  /** Hover text; the code and name when not given. */
  title?: string
  /** The shop gave no price: a "?" in the corner. */
  noPrice?: boolean
  onPick: (swatch: KronospanSwatch) => void
}) {
  const label = title ?? `${swatch.code} ${swatch.name}`
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={() => onPick(swatch)}
      className={cn(
        'relative h-9 w-9 overflow-hidden rounded border border-[var(--color-border)]',
        chosen && 'ring-2 ring-[var(--color-foreground)]',
      )}
    >
      {swatch.image ? (
        <img src={swatch.image} alt="" className="h-full w-full object-cover" />
      ) : (
        <span className="block h-full w-full" style={{ background: swatch.color }} />
      )}
      {added ? (
        <span className="absolute right-0 bottom-0 bg-black/55 px-0.5 text-[9px] leading-none text-white">✓</span>
      ) : null}
      {noPrice ? (
        <span className="absolute left-0 top-0 bg-amber-500 px-0.5 text-[9px] font-bold leading-none text-black">?</span>
      ) : null}
    </button>
  )
}

function optionLabel(board: KronospanBoard): string {
  return `${board.code} ${board.name} · ${board.surfaceLabel} · ${kronospanPriceLabel(board.priceEur)}`
}

export function KronospanFinishOptions({ finishes }: { finishes: BoardFinish[] }) {
  const saved = new Set(finishes.map((finish) => finish.id))
  return (
    <>
      {finishes.map((finish) => (
        <option key={finish.id} value={finish.id}>
          {finishLabel(finish)} · {kronospanPriceLabel(finish.sheetPriceEur)}
        </option>
      ))}
      {BOARD_BRANDS.map((brand) =>
        KRONOSPAN_GROUP_ORDER.map((group) => {
          const boards = KRONOSPAN_BOARDS.filter(
            (board) => board.brand === brand.id && board.group === group && !saved.has(kronospanBoardId(board)),
          )
          if (boards.length === 0) return null
          return (
            <optgroup key={`${brand.id}-${group}`} label={`${brand.name} · ${group}`}>
              {boards.map((board) => (
                <option key={kronospanBoardId(board)} value={kronospanBoardId(board)}>
                  {optionLabel(board)}
                </option>
              ))}
            </optgroup>
          )
        }),
      )}
    </>
  )
}

type BrandFilter = BoardBrand | 'all'

export function KronospanColorGrid({
  selectedCode,
  selectedId,
  note,
  onPick,
}: {
  /** Kept for callers. The tick now marks only the chosen colour, not every colour used before. */
  finishes: BoardFinish[]
  selectedCode?: string | null
  selectedId?: string
  note?: string
  onPick: (board: KronospanBoard) => void
}) {
  const [brand, setBrand] = useState<BrandFilter>('all')
  const seen = new Set<string>()
  const swatches: KronospanBoard[] = []
  for (const board of KRONOSPAN_BOARDS) {
    if (seen.has(board.code)) continue
    // Kronospan decors without a photo stay out, as before. Kastamonu ones show their colour.
    if (!board.image && board.brand === 'kronospan') continue
    seen.add(board.code)
    swatches.push(board)
  }
  const brands = BOARD_BRANDS.filter((item) => brand === 'all' || item.id === brand)
  const surfaces = kronospanBoardsFor(selectedCode)
  return (
    <div>
      <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Марка плочи">
        {([{ id: 'all', name: 'Всички' }, ...BOARD_BRANDS] as { id: BrandFilter; name: string }[]).map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={brand === item.id}
            onClick={() => setBrand(item.id)}
            className={cn(
              'rounded-md border border-[var(--color-border)] px-2 py-0.5 text-xs',
              brand === item.id && 'bg-[var(--color-foreground)] text-[var(--color-background)]',
            )}
          >
            {item.name}
          </button>
        ))}
      </div>
      <p className="mt-1 text-xs text-[var(--color-muted-foreground)]">
        Kronospan от G-Stroy и Kastamonu от Asko, плоча 2800×2070×18. Цената е за тази плоча. Повърхността е до името.
        „?“ в ъгъла: няма цена в магазина, питаш и я въвеждаш.
        {note ? ` ${note}` : ''}
      </p>
      {KRONOSPAN_GROUP_ORDER.map((group) => {
        const rows = brands
          .map((item) => ({ brand: item, items: swatches.filter((swatch) => swatch.group === group && (swatch as KronospanBoard).brand === item.id) }))
          .filter((row) => row.items.length > 0)
        if (rows.length === 0) return null
        return (
          <div key={group} className="mt-2">
            <p className="mb-1 text-xs font-medium">{group}</p>
            {rows.map((row) => (
              <div key={row.brand.id} className="mb-1 flex items-start gap-2">
                {brands.length > 1 ? (
                  <span className="w-[4.5rem] shrink-0 pt-2 text-[11px] text-[var(--color-muted-foreground)]">{row.brand.name}</span>
                ) : null}
                <div className="flex flex-wrap gap-1">
                  {row.items.map((swatch) => {
                    const board = defaultKronospanBoard(swatch.code) ?? swatch
                    return (
                      <SwatchButton
                        key={swatch.code}
                        swatch={swatch}
                        title={`${row.brand.name} ${swatch.code} ${swatch.name} · ${kronospanPriceLabel(board.priceEur)}`}
                        noPrice={boardNeedsPrice(board)}
                        chosen={selectedCode === swatch.code}
                        added={selectedCode === swatch.code}
                        onPick={() => onPick(board)}
                      />
                    )
                  })}
                </div>
              </div>
            ))}
          </div>
        )
      })}
      {surfaces.length > 1 ? (
        <div className="mt-2 flex flex-wrap gap-1">
          {surfaces.map((board) => {
            const id = kronospanBoardId(board)
            return (
              <button
                key={id}
                type="button"
                onClick={() => onPick(board)}
                className={cn(
                  'rounded border border-[var(--color-border)] px-2 py-1 text-xs',
                  selectedId === id && 'ring-2 ring-[var(--color-foreground)]',
                )}
              >
                {board.surfaceLabel} · {kronospanPriceLabel(board.priceEur)}
              </button>
            )
          })}
        </div>
      ) : null}
    </div>
  )
}

export function KronospanCombinationRow({
  code,
  hint,
  onPick,
}: {
  code: string | null
  hint?: string
  onPick: (swatch: KronospanSwatch) => void
}) {
  const color = kronospanColor(code)
  if (!color || color.combinations.length === 0) return null
  return (
    <div className="flex flex-wrap items-center gap-1">
      <span className="text-xs text-[var(--color-muted-foreground)]">
        Върви с{hint ? `. ${hint}` : ''}
      </span>
      {color.combinations.map((swatch) => (
        <SwatchButton key={swatch.code} swatch={swatch} onPick={onPick} />
      ))}
    </div>
  )
}

/** Lower case, no spaces or dots, so "k 110", "K110" and "к110" all find K110. */
function searchKey(text: string): string {
  const latin: Record<string, string> = { к: 'k', а: 'a', е: 'e', о: 'o', р: 'p', с: 'c', т: 't', х: 'x', в: 'b', м: 'm', н: 'h' }
  return text
    .toLowerCase()
    .replace(/[\s.·-]+/g, '')
    .replace(/[каеорстхвмн]/g, (ch) => latin[ch] ?? ch)
}

/** The decor names are English (White, Oak). A Bulgarian word finds them too. */
const BULGARIAN_COLOR_WORDS: [string, string[]][] = [
  ['бял', ['white']],
  ['бел', ['white']],
  ['сив', ['grey', 'gray']],
  ['черн', ['black']],
  ['черен', ['black']],
  ['антрацит', ['anthracite']],
  ['граф', ['graphite']],
  ['беж', ['beige']],
  ['кафяв', ['brown']],
  ['крем', ['cream']],
  ['кашмир', ['cashmere']],
  ['пясъ', ['sand']],
  ['зелен', ['green']],
  ['син', ['blue']],
  ['червен', ['red']],
  ['жълт', ['yellow']],
  ['розов', ['pink', 'rose']],
  ['дъб', ['oak']],
  ['орех', ['walnut']],
  ['бук', ['beech']],
  ['ясен', ['ash']],
  ['череш', ['cherry']],
  ['бор', ['pine']],
  ['бетон', ['concrete', 'beton']],
  ['мрамор', ['marble']],
  ['камък', ['stone']],
  ['метал', ['metal']],
  ['злат', ['gold']],
  ['сребр', ['silver']],
]

function bulgarianAliases(raw: string): string[] {
  const word = raw.replace(/[\s.·-]+/g, '')
  if (word.length < 3) return []
  const out: string[] = []
  for (const [stem, english] of BULGARIAN_COLOR_WORDS) {
    if (word.startsWith(stem) || stem.startsWith(word)) out.push(...english)
  }
  return out
}

const UNCHOSEN = '__choose__'

type FinishHit = { id: string; label: string; detail: string; color: string; image?: string }

function finishHits(finishes: BoardFinish[], query: string): FinishHit[] {
  const words = query.split(/\s+/).map(searchKey).filter(Boolean)
  if (words.length === 0) return []
  // Both sides go through the same key, so Cyrillic and Latin look-alikes meet.
  const rawWords = query.toLowerCase().split(/\s+/).filter(Boolean)
  const wanted = rawWords.map((raw, i) => [words[i], ...bulgarianAliases(raw)].filter(Boolean))
  const matches = (...texts: string[]) => {
    const keys = texts.map(searchKey)
    return wanted.every((options) => options.some((word) => keys.some((key) => key.includes(word))))
  }
  const hits: FinishHit[] = []
  // A catalogue colour stays in its place once it is saved: the list must not move while colours are tried.
  const saved = new Map(finishes.map((finish) => [finish.id, finish]))
  const listed = new Set(KRONOSPAN_BOARDS.map(kronospanBoardId))
  for (const finish of finishes) {
    if (listed.has(finish.id)) continue
    if (!matches(finish.name, finish.id, finishLabel(finish))) continue
    hits.push({
      id: finish.id,
      label: finishLabel(finish),
      detail: kronospanPriceLabel(finish.sheetPriceEur),
      color: finish.color,
      image: finish.image,
    })
  }
  for (const board of KRONOSPAN_BOARDS) {
    const id = kronospanBoardId(board)
    const own = saved.get(id)
    if (!matches(board.code, board.name, board.surfaceLabel, board.group, boardBrandName(board.brand), ...(own ? [own.name] : []))) continue
    hits.push({
      id,
      label: `${boardBrandName(board.brand)} ${board.code} ${board.name}`,
      detail: `${board.surfaceLabel} · ${kronospanPriceLabel(own ? own.sheetPriceEur : board.priceEur)}`,
      color: own?.color ?? board.color,
      image: own?.image ?? board.image,
    })
  }
  return hits
}

/**
 * The colour drop-down with a search box over it: type a code (K110) or part of a name (дъб)
 * and tap one of the colours that come up. The drop-down still works as before.
 */
export function KronospanFinishSelect({
  value,
  onChange,
  finishes,
  emptyLabel,
  ariaLabel,
  className,
  light = false,
  placeholder,
}: {
  value: string | null
  onChange: (id: string) => void
  finishes: BoardFinish[]
  /** First choice, for "no colour of its own". */
  emptyLabel: string
  ariaLabel?: string
  className?: string
  /** White box on the 3D model's menu, which is light even in dark mode. */
  light?: boolean
  /** Shown while nothing is chosen yet (`value` is `null`): the colour must be picked on purpose. */
  placeholder?: string
}) {
  const [query, setQuery] = useState('')
  const hits = finishHits(finishes, query)
  const shown = hits.slice(0, 40)
  // What was found stays, so similar colours can be tried one after another.
  const choose = onChange
  const box = light
    ? 'border-neutral-300 bg-white text-neutral-900'
    : 'border-[var(--color-border)] bg-transparent'
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <input
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && hits.length > 0) {
            event.preventDefault()
            choose(hits[0].id)
          }
          if (event.key === 'Escape') setQuery('')
        }}
        placeholder="Търси цвят: код или име (K110, дъб…)"
        aria-label={ariaLabel ? `Търси: ${ariaLabel}` : 'Търси цвят по код или име'}
        className={cn('h-8 w-full min-w-0 rounded-md border px-2 text-base sm:text-sm', box)}
      />
      {query.trim() ? (
        <div
          role="listbox"
          aria-label="Намерени цветове"
          className={cn('max-h-60 overflow-y-auto rounded-md border p-1', box)}
        >
          {shown.length === 0 ? (
            <p className="px-1 py-1 text-xs opacity-70">Няма цвят с „{query.trim()}“.</p>
          ) : (
            shown.map((hit) => (
              <button
                key={hit.id}
                type="button"
                role="option"
                aria-selected={hit.id === value}
                onClick={() => choose(hit.id)}
                className={cn(
                  'flex w-full items-center gap-2 rounded px-1 py-1 text-left text-sm hover:bg-black/10',
                  hit.id === value && 'font-semibold ring-2 ring-current ring-inset',
                )}
              >
                <span
                  aria-hidden
                  className="h-7 w-7 shrink-0 overflow-hidden rounded border border-black/20"
                  style={{ background: hit.color }}
                >
                  {hit.image ? <img src={hit.image} alt="" className="h-full w-full object-cover" /> : null}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{hit.label}</span>
                  <span className="block truncate text-xs opacity-70">{hit.detail}</span>
                </span>
              </button>
            ))
          )}
          {hits.length > shown.length ? (
            <p className="px-1 py-1 text-xs opacity-70">Още {hits.length - shown.length}. Напиши по-точно.</p>
          ) : null}
        </div>
      ) : null}
      {query.trim() ? (
        <button type="button" className={cn('w-full rounded-md border px-2 py-1 text-center text-xs', box)} onClick={() => setQuery('')}>
          Скрий намерените
        </button>
      ) : null}
      <select
        aria-label={ariaLabel}
        className={cn('h-9 w-full min-w-0 max-w-full rounded-md border px-2 text-sm', box, className)}
        value={value ?? UNCHOSEN}
        onChange={(event) => {
          if (event.target.value !== UNCHOSEN) onChange(event.target.value)
        }}
      >
        {value === null ? (
          <option value={UNCHOSEN} disabled>
            {placeholder ?? '— избери цвят —'}
          </option>
        ) : null}
        <option value="">{emptyLabel}</option>
        <KronospanFinishOptions finishes={finishes} />
      </select>
    </div>
  )
}
