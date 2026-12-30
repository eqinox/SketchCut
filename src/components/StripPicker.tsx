import { ReadyPrice, ReadyRow, type ReadyItem } from '@/components/ReadyPicker'
import { Hint, Warning } from '@/components/ui/texts'
import { SHOP_STRIPS, shopStrip, STRIP_MADE, STRIP_SHAPES, STRIPS_SOURCE_URL, stripSize, stripThumb, stripTitle, stripUrl, type ShopStrip } from '@/lib/cabinets/strip-stock'
import { STRIP_PART_NAMES, stripBumps, stripCost, stripLengths, stripTotalEur, type WorktopParams } from '@/lib/cabinets/worktop'
import type { HardwareSettings } from '@/lib/settings'
import { formatMm } from '@/lib/utils'
import type { CabinetInstance } from '@/types'

const itemOf = (strip: ShopStrip): ReadyItem => ({
  id: strip.id,
  title: `${stripTitle(strip)}, ${stripSize(strip)}`,
  color: strip.color,
  thumb: stripThumb(strip),
  eur: strip.eur,
  long: strip.long,
  note: `${stripSize(strip)}, ${STRIP_MADE[strip.made]}`,
})

/** Which ready water strip. */
export function StripRow({ stripId, onPick }: { stripId: string; onPick: (stripId: string) => void }) {
  const picked = shopStrip(stripId)
  const groups = STRIP_SHAPES.map(({ shape, label }) => ({
    label,
    items: SHOP_STRIPS.filter((strip) => strip.shape === shape && (!strip.gone || strip.id === picked.id))
      .sort((a, b) => a.deep - b.deep || (['al', 'cover', 'pvc'] as const).indexOf(a.made) - (['al', 'cover', 'pvc'] as const).indexOf(b.made))
      .map(itemOf),
  })).filter((group) => group.items.length > 0)
  return <ReadyRow word="Водобран" picked={itemOf(picked)} groups={groups} url={STRIPS_SOURCE_URL} onPick={onPick} />
}

/** Where the picked strip has no room: said while he is choosing. */
export function StripBumps({ params }: { params: WorktopParams }) {
  const bumps = stripBumps(params)
  return bumps.length > 0 && <Warning>{bumps.join(' ')}</Warning>
}

/** What is bought for a worktop's water strip and what it costs. */
export function StripPrice({
  params,
  minutes,
  hardware,
  cabinets,
  onWhole,
}: {
  params: WorktopParams
  minutes: number
  hardware: HardwareSettings
  /** The project: another worktop's strip may come out of the same whole one. */
  cabinets: CabinetInstance[]
  onWhole?: (whole: boolean) => void
}) {
  const cost = stripCost(params, hardware, cabinets)
  if (!cost) return null
  const { strip } = cost
  const own = Object.values(stripLengths(params))
  return (
    <div className="space-y-2">
      <StripBumps params={params} />
      <ReadyPrice
        word="Водобран"
        cost={cost}
        own={own}
        long={strip.long}
        totalEur={stripTotalEur(cost)}
        partNames={STRIP_PART_NAMES}
        code={strip.code}
        url={stripUrl(strip)}
        gone={strip.gone}
        onWhole={onWhole}
      >
        <Hint>Слагането е {formatMm(own.length * minutes)} мин.</Hint>
      </ReadyPrice>
    </div>
  )
}
