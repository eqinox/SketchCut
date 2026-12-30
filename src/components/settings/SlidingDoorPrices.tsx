import { NumberField } from '@/components/settings/parts'
import type { Prices } from '@/components/settings/use-prices'
import { Input } from '@/components/ui/input'
import { LabeledInput } from '@/components/ui/labeled-input'
import { Hint } from '@/components/ui/texts'
import { SLIDING_TRACK_COLOR_IDS, SLIDING_TRACK_COLOR_LABELS } from '@/lib/sliding-hardware'

const TRACKS = [
  ['slidingUpperTrackEur', 'Горна релса 3 м (€)'],
  ['slidingLowerTrackEur', 'Долна релса 3 м (€)'],
] as const
const PROFILES = [
  ['slidingHandleSkus', 'Кант дръжка D1L (€ / прът)'],
  ['slidingCapSkus', 'Профил D2 18 мм (€ / прът)'],
] as const
const LINKS = [
  ['d1Handle', 'Кант дръжка D1L'],
  ['d2Profile', 'Профил D2 18 мм'],
  ['mvp005System', 'Система MVP-005 (релси)'],
  ['mvp005Mechanism', 'Механизъм MVP-005'],
  ['softClose', 'Плавно прибиране'],
] as const

/** Sliding doors for a wardrobe: tracks, rollers, handle profiles, and where they are bought. */
export function SlidingDoorPrices({ prices }: { prices: Prices }) {
  const { now, set } = prices
  return (
    <div className="rounded-md border border-[var(--color-border)] p-4 sm:col-span-2">
      <h3 className="mb-1 font-medium">Плъзгащи врати (гардероб)</h3>
      <Hint className="mb-3">Релсите и профилите се продават на цели пръти — в сметката влиза цялата цена, дори да се отреже.</Hint>
      <div className="grid gap-4 sm:grid-cols-2">
        {TRACKS.map(([track, title]) => (
          <div key={track}>
            <p className="mb-2 text-sm font-medium">{title}</p>
            <div className="space-y-2">
              {SLIDING_TRACK_COLOR_IDS.map((id) => (
                <NumberField
                  key={id}
                  edits={prices}
                  name={`${track}.${id}`}
                  label={SLIDING_TRACK_COLOR_LABELS[id]}
                  step="0.01"
                  className="grid grid-cols-[7rem_1fr] items-center gap-2"
                />
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <NumberField edits={prices} name="slidingMvp005KitEur" label="Механизъм MVP-005 (€ / врата)" step="0.01" hint="2 горни + 2 долни ролки. На гардероб с 2 врати — 2 комплекта." />
        <NumberField edits={prices} name="slidingSoftCloseEur" label="Плавно прибиране (€ / бр.)" step="0.01" />
      </div>
      {PROFILES.map(([list, title]) => (
        <div key={list} className="mt-4 overflow-x-auto">
          <p className="mb-2 text-sm font-medium">{title}</p>
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left text-[var(--color-muted-foreground)]">
                {['Код', 'Цвят', 'Дължина'].map((label) => (
                  <th key={label} className="py-1 pr-2 font-medium">
                    {label}
                  </th>
                ))}
                <th className="py-1 font-medium">Цена €</th>
              </tr>
            </thead>
            <tbody>
              {now[list].map((sku, index) => (
                <tr key={sku.id} className="border-t border-[var(--color-border)]">
                  <td className="py-1 pr-2">{sku.code}</td>
                  <td className="py-1 pr-2">{sku.color}</td>
                  <td className="py-1 pr-2">{sku.lengthMm} мм</td>
                  <td className="py-1">
                    <Input
                      type="number"
                      step="0.01"
                      min="0"
                      value={prices.text(`${list}.${index}.priceEur`)}
                      onChange={(event) => prices.type(`${list}.${index}.priceEur`, event.target.value)}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
      <div className="mt-4 space-y-2">
        <p className="text-sm font-medium">Линкове</p>
        {LINKS.map(([key, label]) => (
          <LabeledInput
            key={key}
            id={`sliding-link-${key}`}
            label={label}
            type="url"
            value={now.slidingLinks[key]}
            onChange={(event) => set({ slidingLinks: { ...now.slidingLinks, [key]: event.target.value } })}
          />
        ))}
      </div>
    </div>
  )
}
