import { Lightbulb, LightbulbOff } from 'lucide-react'
import type { RoomModel } from '@/components/room-plan/logic/use-room-plan'
import { DraftNumber } from '@/components/DraftNumber'
import { LedTone } from '@/components/LedTone'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Hint, Warning } from '@/components/ui/texts'
import { formatEur } from '@/lib/cabinets'
import { frontDoorOverhang } from '@/lib/cabinets/types'
import { clampKitchenSize, type KitchenSizes } from '@/lib/settings'
import { formatMm } from '@/lib/utils'

const KITCHEN_FIELDS: { key: keyof KitchenSizes; label: string }[] = [
  { key: 'kitchenBaseHeightMm', label: 'Долни, височина' },
  { key: 'kitchenBaseDepthMm', label: 'Долни, дълбочина' },
  { key: 'kitchenWallHeightMm', label: 'Горни, височина' },
  { key: 'kitchenWallDepthMm', label: 'Горни, дълбочина' },
  { key: 'kitchenSplashMm', label: 'Гръб, височина' },
]

/** „Размери на кухнята“: what the next ready cabinets are made with. */
export function KitchenSizesSection({ plan }: { plan: RoomModel }) {
  const { kitchen, roomHood, roomHoodDepth, setKitchenSize } = plan
  return (
    <div className="space-y-3">
      {KITCHEN_FIELDS.map(({ key, label }) => (
        <label key={key} className="flex items-center justify-between gap-3 text-sm">
          {label}
          <DraftNumber
            id={key}
            className="h-9 w-24 text-center"
            inputMode="numeric"
            value={key === 'kitchenWallDepthMm' && roomHoodDepth ? roomHoodDepth - frontDoorOverhang(18) : kitchen[key]}
            onCommit={(mm) => setKitchenSize(key, clampKitchenSize(key, mm))}
          />
        </label>
      ))}
      <Hint>
        В мм. Долните са с крачетата, без плота. Горните са без вратите. Гърбът е от плота до горните. С тези размери идват новите готови шкафове, сложените не се пипат.
      </Hint>
      {roomHood && <Hint>Има абсорбатор под шкаф: „Горни, дълбочина“ сменя всички горни в стаята, а вратите остават наравно с уреда.</Hint>}
    </div>
  )
}

/** „Лед осветление“: the light under all the wall cabinets. */
export function LedSection({ plan }: { plan: RoomModel }) {
  const { light, layLed, ledOn, setLedOn, pricing, onLedProfilePrice } = plan
  const { hardware, assemblyTime } = pricing
  const eur = light.metres * (hardware.ledStripEurPerM + hardware.ledProfileEurPerM) + hardware.ledDriverEur + hardware.ledSwitchEur
  return (
    <div className="space-y-3">
      <p className="text-sm">Лайсна с лед лента и капачка под горните шкафове, в задния край до стената.</p>
      <LedTone tone={light.tone} onPick={layLed} />
      {light.places === 0 && <p className="text-sm text-[var(--color-muted-foreground)]">Първо сложи горен шкаф. Под абсорбатор лента не се слага.</p>}
      {light.lit > 0 && (
        <>
          <Button type="button" size="sm" variant="outline" aria-pressed={ledOn} onClick={() => setLedOn((on) => !on)}>
            {ledOn ? <Lightbulb className="mr-1 h-4 w-4" /> : <LightbulbOff className="mr-1 h-4 w-4" />}
            {ledOn ? 'Изключи леда' : 'Включи леда'}
          </Button>
          <p className="rounded bg-[var(--color-muted)] px-2 py-1 text-sm">
            {formatMm(light.metres)} м лайсна и лента под {light.lit === 1 ? '1 шкаф' : `${light.lit} шкафа`}, 1 захранване и 1 ключ: {formatEur(eur)} и {light.lit * assemblyTime.installLedMinutes} мин работа
          </p>
          <div>
            <Label>Цена на лайсната с капачката (€/метър)</Label>
            <DraftNumber className="mt-1 w-32" aria-label="Цена на лайсната на метър" value={hardware.ledProfileEurPerM || ''} onCommit={(n) => onLedProfilePrice(Math.max(0, n))} />
            {!(hardware.ledProfileEurPerM > 0) && <Warning className="mt-2">Лайсната още е без цена и не влиза в сметката.</Warning>}
          </div>
        </>
      )}
      {light.places > 0 && (
        <Hint>
          Важи за всички горни шкафове наведнъж. За само един: „Редактирай шкафа“ → „Лед осветление“. Най-добре се вижда нощем със загасена лампа („Изглед“).
        </Hint>
      )}
    </div>
  )
}
