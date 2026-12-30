import { ReadyPrice, ReadyRow, type ReadyItem } from '@/components/ReadyPicker'
import { Button } from '@/components/ui/button'
import { PickButton } from '@/components/ui/choice'
import { Label } from '@/components/ui/label'
import { Hint, Warning } from '@/components/ui/texts'
import { KICK_PART_NAMES, kickCost, kickLengths, kickTotalEur, type KickParams } from '@/lib/cabinets/kick'
import { KICK_MADE, kickThumb, kickTitle, kickUrl, KICKS_SOURCE_URL, SHOP_KICKS, shopKick, sizeFor, type ShopKick } from '@/lib/cabinets/kick-stock'
import type { HardwareSettings } from '@/lib/settings'
import { formatMm } from '@/lib/utils'
import type { CabinetInstance } from '@/types'

const itemOf = (kick: ShopKick, high: number): ReadyItem => {
  const size = sizeFor(kick.sizes, high)!
  return { id: kick.id, title: kickTitle(kick), color: kick.color, thumb: kickThumb(kick), eur: size.eur, long: kick.long, note: `висок ${formatMm(size.high)} мм`, warn: Math.abs(size.high - high) > 1 }
}

/** Which ready plinth. */
export function KickRow({ kickId, high, onPick }: { kickId: string; high: number; onPick: (kickId: string) => void }) {
  const picked = shopKick(kickId)
  const groups = KICK_MADE.map(({ made, label }) => ({
    label,
    items: SHOP_KICKS.filter((kick) => kick.made === made && (!kick.gone || kick.id === picked.id)).map((kick) => itemOf(kick, high)),
  }))
  return <ReadyRow word="Цокъл" picked={itemOf(picked, high)} groups={groups} url={KICKS_SOURCE_URL} onPick={onPick} />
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
  const { kick, size } = cost
  const own = kickLengths(p)
  const sides = [
    ['Отляво', p.left, p.openLeft, 'noLeft'],
    ['Отдясно', p.right, p.openRight, 'noRight'],
  ] as const
  return (
    <div className="mt-3 flex flex-wrap items-end gap-3 rounded-md border border-orange-500/60 bg-orange-500/5 p-3">
      <p className="w-full text-sm font-medium">
        Цокъл · {p.boards.map(formatMm).join(' + ')} × {formatMm(p.height)} мм
      </p>
      <Hint className="w-full">
        Купува се готов: без кант и не влиза в разкроя. Следва шкафовете. Слагането е {formatMm(own.length * minutes)} мин.
      </Hint>
      <KickRow kickId={p.kickId} high={p.height} onPick={onPick} />
      {size.high > p.height + 1 && (
        <Warning className="w-full">
          Този цокъл е висок {formatMm(size.high)} мм, а крачетата са {formatMm(p.height)} мм. Трябва да се свали.
        </Warning>
      )}
      {size.high < p.height - 1 && (
        <Warning className="w-full">
          Най-високият такъв цокъл е {formatMm(size.high)} мм, а крачетата са {formatMm(p.height)} мм.
        </Warning>
      )}
      <div>
        <Label>Страни</Label>
        <div className="mt-1 flex gap-1" role="group" aria-label="Страни на цокъла">
          <Button type="button" size="sm" disabled>
            Отпред
          </Button>
          {sides.map(([label, on, open, key]) => (
            <PickButton key={key} picked={on} disabled={!open} onClick={() => onPatch({ [key]: on })}>
              {label}
            </PickButton>
          ))}
        </div>
      </div>
      {(p.left || p.right) && <Hint className="w-full">Парчето отстрани е {formatMm(p.depth - p.thickness)} мм.</Hint>}
      {(!p.openLeft || !p.openRight) && <Hint className="w-full">Където редът опира в стена или в друго, цокъл отстрани не трябва.</Hint>}
      <div className="w-full space-y-2">
        <ReadyPrice
          word="Цокъл"
          cost={cost}
          own={own}
          long={kick.long}
          totalEur={kickTotalEur(cost)}
          partNames={KICK_PART_NAMES}
          code={size.code}
          url={kickUrl(kick)}
          gone={kick.gone}
          onWhole={onWhole}
        />
      </div>
    </div>
  )
}
