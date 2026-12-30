import type { ReactNode } from 'react'
import { Blinds, Lightbulb, LightbulbOff, Moon, Sun } from 'lucide-react'
import { CEILINGS, FLOORS, SKIRTINGS, WALLS, withImage } from '@/components/room-plan/logic/surfaces'
import type { RoomModel } from '@/components/room-plan/logic/use-room-plan'
import { ColorField } from '@/components/room-plan/parts/fields'
import { GraphicsQualityButton } from '@/components/GraphicsQualityButton'
import { DecorPicker } from '@/components/RoomSwatchPicker'
import { PickButton } from '@/components/ui/choice'
import { Label } from '@/components/ui/label'
import { SizeField } from '@/components/ui/size-field'
import { DEFAULT_CEILING, skirtingOf } from '@/lib/room'
import { placedByClick } from '@/lib/room-openings'
import { cn } from '@/lib/utils'

/** The room's own sizes and colours. */
export function RoomFields({ plan }: { plan: RoomModel }) {
  const { room, setRoom, onChange } = plan
  return (
    <>
      <SizeField label="Широчина" value={room.width} onChange={(width) => setRoom({ ...room, width })} />
      <SizeField label="Дълбочина" value={room.depth} onChange={(depth) => setRoom({ ...room, depth })} />
      <SizeField label="Височина" value={room.height} onChange={(height) => setRoom({ ...room, height })} />
      <ColorField
        label="Под"
        value={room.floorColor}
        image={room.floorImage}
        swatches={FLOORS}
        allowPhoto
        onChange={(floorColor, image) => onChange(withImage({ ...room, floorColor }, 'floorImage', image))}
      />
      <ColorField
        label="Стени"
        value={room.wallColor}
        image={room.wallImage}
        swatches={WALLS}
        allowPhoto
        onChange={(wallColor, image) => onChange(withImage({ ...room, wallColor }, 'wallImage', image))}
      />
      <div>
        <Label>Перваз (на пода)</Label>
        <div className="mt-1">
          <DecorPicker label="Перваз" value={skirtingOf(room.skirting)} options={SKIRTINGS} onPick={(skirting) => onChange({ ...room, skirting })} />
        </div>
      </div>
      <ColorField
        label="Таван"
        value={room.ceilingColor ?? DEFAULT_CEILING}
        image={room.ceilingImage}
        swatches={CEILINGS}
        allowPhoto
        onChange={(ceilingColor, image) => onChange(withImage({ ...room, ceilingColor }, 'ceilingImage', image))}
      />
    </>
  )
}

const PENS = [
  ['window', 'Прозорец'],
  ['door', 'Врата'],
  ['niche', 'Ниша'],
  ['bump', 'Издатина'],
  ['socket', 'Контакт'],
  ['socket2', 'Двоен контакт'],
  ['socket3', 'Троен контакт'],
  ['switch', 'Ключ'],
  ['vent', 'Тръба'],
  ['radiator', 'Радиатор'],
] as const

/** What can be put on a wall. Pressing the same button again drops the tool. */
export function PenButtons({ plan, size }: { plan: RoomModel; size?: 'sm' }) {
  const { pen, setPen, setDrawCabinet, setSketch, studio, startTool } = plan
  return PENS.map(([kind, label]) => (
    <PickButton
      key={kind}
      size={size}
      picked={pen === kind}
      title={
        placedByClick(kind)
          ? 'Кликни на стената (на плана или в 3D), където да е. После го мести с Shift + дърпане.'
          : 'Дръпни по стената (на плана или в 3D) от къде до къде да е.'
      }
      onClick={() => {
        setPen((current) => (current === kind ? null : kind))
        setDrawCabinet(false)
        setSketch(null)
        if (studio) startTool()
      }}
    >
      {label}
    </PickButton>
  ))
}

function LightButton({ on, dark = on, first, title, children, onClick }: { on: boolean; dark?: boolean; first?: boolean; title: string; children: ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      className={cn(
        'flex items-center gap-1',
        !first && 'border-l border-[var(--color-border)]',
        'px-2.5 py-1.5 text-sm',
        dark ? 'bg-[var(--color-primary)] text-[var(--color-primary-foreground)]' : 'hover:bg-[var(--color-muted)]',
      )}
      title={title}
      onClick={onClick}
    >
      {children}
    </button>
  )
}

/** The 3D room's light: the ceiling lamp, and day or night outside the window. */
export function LightButtons({ plan }: { plan: RoomModel }) {
  const { lampOn, setLampOn, ledOn, setLedOn, night, setNight, blindsDown, setBlindsDown, light } = plan
  const lamp = (on: boolean) => (on ? <Lightbulb className="h-4 w-4" /> : <LightbulbOff className="h-4 w-4" />)
  return (
    <>
      <div className="flex w-fit max-w-full flex-wrap overflow-hidden rounded-md border border-[var(--color-border)]" role="group" aria-label="Светлина">
        <LightButton first on={lampOn} title="Лампата на тавана в средата на стаята" onClick={() => setLampOn((on) => !on)}>
          {lamp(lampOn)}
          {lampOn ? 'Лампа: вкл.' : 'Лампа: изкл.'}
        </LightButton>
        {light.lit > 0 && (
          <LightButton on={ledOn} title="Лед осветлението под горните шкафове" onClick={() => setLedOn((on) => !on)}>
            {lamp(ledOn)}
            {ledOn ? 'Лед: вкл.' : 'Лед: изкл.'}
          </LightButton>
        )}
        <LightButton on={night} dark={false} title="Ден или нощ навън: светлината през прозореца" onClick={() => setNight((on) => !on)}>
          {night ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
          {night ? 'Нощ' : 'Ден'}
        </LightButton>
        <LightButton on={blindsDown} dark={false} title="Щорите на всички прозорци: спуснати или вдигнати" onClick={() => setBlindsDown((down) => !down)}>
          <Blinds className="h-4 w-4" />
          {blindsDown ? 'Щори: долу' : 'Щори: горе'}
        </LightButton>
      </div>
      {/* How hard the 3D works: a slow phone picks light graphics. */}
      <GraphicsQualityButton className="flex w-fit items-center gap-1 rounded-md border border-[var(--color-border)] px-2.5 py-1.5 text-sm whitespace-nowrap hover:bg-[var(--color-muted)]" />
    </>
  )
}
