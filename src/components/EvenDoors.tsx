import { DraftNumber } from '@/components/DraftNumber'
import { layEven, spanOf, type EvenResult, type EvenRow, type EvenSpan } from '@/lib/even-doors'
import { formatMm } from '@/lib/utils'

/** Wider than this a door hangs heavily on its hinges. */
const WIDE_DOOR_MM = 600
const NARROW_DOOR_MM = 250

const same = (row: EvenRow, laid: EvenResult) =>
  laid.parts.every((part, index) => Math.abs(part.width - row.parts[index]!.width) < 1) &&
  Math.abs(laid.parts[0]!.at - row.now.from) < 1 &&
  Math.abs(laid.parts[laid.parts.length - 1]!.at + laid.parts[laid.parts.length - 1]!.width - row.now.to) < 1

/** Makes the doors of each row of wall cabinets the same: how long the row is to be is picked here. */
export function EvenDoors({ rows, nameOf, onLay }: { rows: EvenRow[]; nameOf: (cabinetId: string) => string; onLay: (row: EvenRow, laid: EvenResult) => void }) {
  if (rows.length === 0) {
    return <p className="text-sm text-[var(--color-muted-foreground)]">Първо сложи горни шкафове с врати в стаята.</p>
  }
  return (
    <div className="flex flex-col gap-4">
      <p className="text-xs text-[var(--color-muted-foreground)]">
        Избери колко дълъг да е редът. Ширините на шкафовете се сменят така, че всички врати да са еднакви.
      </p>
      {rows.map((row, index) => {
        const doors = row.parts.reduce((sum, part) => sum + part.doors, 0)
        const kept = row.parts.filter((part) => part.doors === 0)
        const choices: [string, EvenSpan][] = [['Както е сега', row.now]]
        if (row.base) choices.push(['Колкото долните', row.base])
        if (row.free.to - row.free.from - (row.now.to - row.now.from) > 2) choices.push(['Цялото свободно място', row.free])
        const now = layEven(row, row.now)
        const done = now !== null && same(row, now)
        return (
          <section key={row.id} aria-label={`Ред ${index + 1}`}>
            <h4 className="text-sm font-semibold">
              {rows.length > 1 ? `Ред ${index + 1}: ` : ''}
              {row.parts.length === 1 ? '1 шкаф' : `${row.parts.length} шкафа`}, {doors === 1 ? '1 врата' : `${doors} врати`}
            </h4>
            <p className="mb-2 text-xs text-[var(--color-muted-foreground)]">
              Ширини сега: {row.parts.map((part) => formatMm(part.width)).join(' + ')} = {formatMm(row.now.to - row.now.from)} мм
              {done ? '. Вратите са еднакви.' : ''}
            </p>
            <div className="flex flex-col gap-1.5">
              {choices.map(([label, span]) => {
                const laid = layEven(row, span)
                const chosen = laid !== null && same(row, laid)
                return (
                  <button
                    key={label}
                    type="button"
                    aria-pressed={chosen}
                    disabled={!laid}
                    className={`rounded-md border px-3 py-2 text-left text-sm disabled:opacity-50 ${
                      chosen ? 'border-[var(--color-primary)] ring-1 ring-[var(--color-primary)]' : 'border-[var(--color-border)] hover:bg-[var(--color-muted)]'
                    }`}
                    onClick={() => laid && !chosen && onLay(row, laid)}
                  >
                    <span className="flex justify-between gap-2 font-medium">
                      {label}
                      <span>{formatMm(Math.round(span.to - span.from))} мм</span>
                    </span>
                    <span className="block text-xs text-[var(--color-muted-foreground)]">
                      {laid ? `по ${formatMm(laid.door)} мм на врата${laid.spare > 0 ? `, остават ${formatMm(laid.spare)} мм в края` : ''}` : 'Не се събират.'}
                    </span>
                    {laid && laid.door > WIDE_DOOR_MM && <span className="block text-xs text-orange-500">Широки врати: добави още един шкаф в реда.</span>}
                    {laid && laid.door < NARROW_DOOR_MM && <span className="block text-xs text-orange-500">Тесни врати: махни един шкаф от реда.</span>}
                  </button>
                )
              })}
              <label className="flex items-center justify-between gap-2 text-sm">
                Друга дължина на реда (мм)
                <DraftNumber
                  className="h-9 w-24"
                  inputMode="numeric"
                  value={Math.round(row.now.to - row.now.from)}
                  onCommit={(mm) => {
                    const laid = layEven(row, spanOf(row, mm))
                    if (laid) onLay(row, laid)
                  }}
                />
              </label>
              <p className="text-xs text-[var(--color-muted-foreground)]">Най-много {formatMm(Math.floor(row.free.to - row.free.from))} мм.</p>
              {kept.length > 0 && (
                <p className="text-xs text-[var(--color-muted-foreground)]">
                  Не се сменят: {kept.map((part) => `${nameOf(part.cabinetId)} (${part.why})`).join(', ')}.
                </p>
              )}
            </div>
          </section>
        )
      })}
    </div>
  )
}
