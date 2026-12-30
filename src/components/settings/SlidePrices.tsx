import { Card } from '@/components/settings/parts'
import type { Prices } from '@/components/settings/use-prices'
import { Input } from '@/components/ui/input'
import { Hint } from '@/components/ui/texts'
import { ALL_SLIDE_LENGTHS, SLIDE_LENGTHS } from '@/lib/cabinets'
import type { SlideKind } from '@/lib/settings'

const KINDS: { kind: SlideKind; name: 'slideRollerEur' | 'slideSoftFullEur' | 'slideSoftPartialEur'; label: string }[] = [
  { kind: 'roller', name: 'slideRollerEur', label: 'Ролкови' },
  { kind: 'soft-full', name: 'slideSoftFullEur', label: 'Плавно пълно' },
  { kind: 'soft-partial', name: 'slideSoftPartialEur', label: 'Плавно частично' },
]

/** The drawer slides: a price for a pair of each length. */
export function SlidePrices({ prices: { now, set } }: { prices: Prices }) {
  return (
    <Card title="Водачи (€ за чифт по дължина)">
      <Hint className="mb-2">2 водача на чекмедже. Плавно прибиране: +4 винтчета 3.5×16 на водач за перките.</Hint>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-[var(--color-border)] text-left text-xs text-[var(--color-muted-foreground)]">
              {['мм', ...KINDS.map(({ label }) => label)].map((label) => (
                <th key={label} className="px-2 py-1.5">
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ALL_SLIDE_LENGTHS.map((mm) => (
              <tr key={mm} className="border-b border-[var(--color-border)]/40">
                <td className="px-2 py-1.5 tabular-nums">{mm}</td>
                {KINDS.map(({ kind, name }) => (
                  <td key={kind} className="px-2 py-1">
                    {SLIDE_LENGTHS[kind].includes(mm) ? (
                      <Input
                        type="number"
                        step="0.01"
                        min="0"
                        className="h-8 w-[5.5rem]"
                        value={now[name][mm] ?? 0}
                        onChange={(event) => {
                          const eur = parseFloat(event.target.value) || 0
                          set((all) => ({ [name]: { ...all[name], [mm]: eur } }))
                        }}
                      />
                    ) : (
                      <span className="text-xs text-[var(--color-muted-foreground)]">—</span>
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  )
}
