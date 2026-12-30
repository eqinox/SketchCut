import type { ReactNode } from 'react'
import { BoardPrices } from '@/components/settings/BoardPrices'
import type { NewColor, SetNewColor } from '@/components/settings/new-color'
import { Card, NumberField } from '@/components/settings/parts'
import { SlidePrices } from '@/components/settings/SlidePrices'
import { SlidingDoorPrices } from '@/components/settings/SlidingDoorPrices'
import type { NumberPath } from '@/components/settings/use-edits'
import type { Prices } from '@/components/settings/use-prices'
import { ShopChecks } from '@/components/ShopChecks'
import { Checkbox } from '@/components/ui/checkbox'
import { Hint } from '@/components/ui/texts'
import { TickRow } from '@/components/ui/tick-row'
import { formatEur } from '@/lib/cabinets'
import { MIRROR_FIT_MINUTES } from '@/lib/cabinets/mirror'
import type { HardwareSettings } from '@/lib/settings'

/** „Цени“: what everything costs. */
export function PricesTab({ prices, newColor, onNewColor }: { prices: Prices; newColor: NewColor; onNewColor: SetNewColor }) {
  const { now, set, shown } = prices
  const price = (name: NumberPath<HardwareSettings>, label: string, hint?: ReactNode, className?: string) => (
    <NumberField edits={prices} name={name} label={label} step="0.01" hint={hint} className={className} />
  )
  const smallScrew = shown('smallScrew1000PackEur') / 1000
  return (
    <div className="space-y-4">
      <Card title="Кухненски плот">
        <NumberField edits={prices} name="splashEurPerM" label="Гръб за кухня, цена на метър (€/м)" step="0.01" inputClassName="mb-3" />
        {price('worktopEurPerM', 'Плот, цена на метър (€/м)', 'Цената на метър е само за плот и гръб, които ги няма в G-Stroy. Другите са с цената от магазина и тя се сменя от самия плот.')}
        <TickRow className="mt-3" checked={now.billWholeWorktops} onChange={(billWholeWorktops) => set({ billWholeWorktops })}>
          Цялата цена на плота, не само на частта
        </TickRow>
        <TickRow className="mt-2" checked={now.billWholeSplashes} onChange={(billWholeSplashes) => set({ billWholeSplashes })}>
          Цялата цена на гърба, не само на частта
        </TickRow>
        <TickRow className="mt-2" checked={now.billWholeKicks} onChange={(billWholeKicks) => set({ billWholeKicks })}>
          Цялата цена на цокъла, не само на частта
        </TickRow>
        <TickRow className="mt-2" checked={now.billWholeStrips} onChange={(billWholeStrips) => set({ billWholeStrips })}>
          Цялата цена на водобрана, не само на частта
        </TickRow>
      </Card>
      <Card title="Цени от магазините">
        <ShopChecks />
      </Card>
      <Card title="Панти">
        <div className="space-y-3">
          {price('hingeSoftCloseEur', 'Панта плавно прибиране (€/бр.)')}
          {price('hingeNormalEur', 'Панта нормално прибиране (€/бр.)')}
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <Checkbox checked={now.useNormalHinge} onCheckedChange={(state) => set({ useNormalHinge: state === true })} />
            Използвай нормални панти по подразбиране
          </label>
          <Hint>
            Текуща цена на панта: <strong>{formatEur(shown(now.useNormalHinge ? 'hingeNormalEur' : 'hingeSoftCloseEur'))}</strong>
            {now.useNormalHinge ? ' (нормална)' : ' (плавно прибиране)'}
            {' · '}1 панта = 2× 4×16 + 2× 4×20
          </Hint>
        </div>
      </Card>
      <Card title="Винтчета">
        {price(
          'smallScrew1000PackEur',
          '4×16 / 4×20 / 3.5×16 / 3.5×20 — кутия 1000 бр. (€)',
          <>
            Една цена за всички дребни винтчета. 1 бр. <strong>{formatEur(smallScrew, 4)}</strong>
            {' · '}1 панта (2+2): {formatEur(smallScrew * 4, 3)}
            {' · '}ролков водач (3): {formatEur(smallScrew * 3, 3)}
            {' · '}плавно (3+4 перки): {formatEur(smallScrew * 7, 3)}
          </>,
        )}
        {price(
          'screw5x60_500PackEur',
          'Винт 5×60 за сглобяване — кутия 500 бр. (€)',
          <>
            Цена на винт: <strong>{formatEur(shown('screw5x60_500PackEur') / 500, 3)}</strong>
          </>,
          'mt-3',
        )}
      </Card>
      <SlidePrices prices={prices} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Card title="Рафтове">
          {price(
            'shelfPinEur',
            'Рафтоносач (€/бр.)',
            <>
              4 рафтоносача на рафт: <strong>{formatEur(shown('shelfPinEur') * 4)}</strong>
            </>,
          )}
        </Card>
        <Card title="Лост за дрехи">{price('clothesRailEurPerM', 'Лост (€/м)', 'Дължината е вътрешната широчина (между страниците).')}</Card>
        <Card title="Дръжки">
          {price('handleNormalEur', 'Обикновена дръжка (€/бр.)', 'По 1 дръжка на врата и на чекмедже.')}
          {price('handleTaraEur', 'Дръжка Тара (€/бр.)', 'Лък хром/инокс. 96/128 мм е 158×26×16 мм, 160/192 мм е 233×26×18 мм. И двата размера са на тази цена.')}
        </Card>
        <Card title="Огледало 3 мм">
          {price('mirrorEurPerM2', 'Лице (€/м²)')}
          {price('mirrorEdgeEurPerM', 'Полиран кант (€/м)')}
          {price(
            'mirrorSiliconeEur',
            'Силикон (€/бутилка)',
            `Цената е лицето по квадратния метър. Полираният кант е обиколката по метъра. Слагането на едно огледало е ${MIRROR_FIT_MINUTES} мин и една бутилка силикон.`,
          )}
          <h4 className="mt-4 text-sm font-medium">LED осветление (огледала и горни кухненски шкафове)</h4>
          {price('ledStripEurPerM', 'LED лента (€/м)')}
          {price('ledProfileEurPerM', 'Лайсна с капачка (€/м)')}
          {price('ledDriverEur', 'Захранване / трафо (€/бр.)')}
          {price(
            'ledSwitchEur',
            'Ключ (€/бр.)',
            'Лентата върви отзад по обиколката на огледалото, на 4 см навътре от ръба. На огледало: 1 захранване и 1 ключ. Под горните кухненски шкафове лентата е в лайсна с капачка, 1 захранване и 1 ключ за всички.',
          )}
        </Card>
        <Card title="Шкаф за бутилки">{price('bottlePulloutEur', 'Механизъм за бутилки (€/бр.)', 'За кухненски шкаф, широк 160 мм.')}</Card>
        <Card title="Легло">
          {price('bedSlatFrameEur', 'Подматрачна рамка (€/бр.)')}
          {price('bedLiftMechanismEur', 'Механизъм за повдигане (€/бр.)', 'Рамка 200×160 см е 120 €. Рамката е 20 мм и се кантира. Механизмът с амортисьори е 25 € — един за ляво и дясно.')}
        </Card>
        <SlidingDoorPrices prices={prices} />
        <Card title="Кант (€/м)">
          <div className="space-y-3">
            {price('edgeMm2Eur', 'Кант 2 мм')}
            {price('edgeMm05Eur', 'Кант 0.5 мм')}
          </div>
        </Card>
        <BoardPrices prices={prices} newColor={newColor} onNewColor={onNewColor} />
      </div>
    </div>
  )
}
