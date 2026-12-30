import type { RoomModel } from '@/components/room-plan/logic/use-room-plan'
import { ApplianceChoice } from '@/components/ApplianceChoice'
import { PickedBox } from '@/components/ui/boxes'
import { LabeledChoice } from '@/components/ui/choice'
import { Label } from '@/components/ui/label'
import { PartRow } from '@/components/ui/part-row'
import { Hint, Warning } from '@/components/ui/texts'
import { APPLIANCES, appliancePlaces } from '@/lib/cabinets/appliances'
import { DISHWASHER_WIDTHS_MM, dishwasherLegsMm, dishwasherOpening, parseDishwasherParams, parseEndLeg } from '@/lib/cabinets/dishwasher'
import { FRIDGE_LOOKS, FRIDGE_SIDE_BY_SIDE_MM, FRIDGE_WIDTHS_MM, type FridgeLook, parseFridgeParams } from '@/lib/cabinets/fridge'
import { columnOf } from '@/lib/room-place'
import { formatMm } from '@/lib/utils'
import type { CabinetInstance } from '@/types'

type Props = { plan: RoomModel; cabinet: CabinetInstance }

const LOOKS = Object.entries(FRIDGE_LOOKS) as [FridgeLook, string][]
const FRIDGE_WIDTHS = FRIDGE_WIDTHS_MM.map((mm) => [mm, mm] as const)
const MACHINE_WIDTHS = DISHWASHER_WIDTHS_MM.map((mm) => [mm, mm] as const)
const HINGES = [
  ['left', 'Отляво'],
  ['right', 'Отдясно'],
] as const
const BUILT_IN = [
  [false, 'Невградена'],
  [true, 'За вграждане'],
] as const

/** A fridge standing on its own: its width, colour and the side its doors are hinged on. */
export function FridgeEditor({ plan, cabinet }: Props) {
  const { selectedRow, resizeSelected, changeCabinets } = plan
  const p = parseFridgeParams(cabinet.params)
  const patch = (next: Record<string, unknown>) => changeCabinets([{ cabinetId: cabinet.id, params: { ...cabinet.params, ...next } }])
  return (
    <PickedBox>
      <LabeledChoice label="Широчина" value={p.width} options={FRIDGE_WIDTHS} onPick={(w) => selectedRow && resizeSelected(selectedRow, { w })} />
      <LabeledChoice label="Цвят" value={p.look} options={LOOKS} onPick={(look) => patch({ look })} />
      {p.width < FRIDGE_SIDE_BY_SIDE_MM && <LabeledChoice label="Панти" value={p.hinge} options={HINGES} onPick={(hinge) => patch({ hinge })} />}
      <Hint className="w-full">Хладилникът го купува клиентът и не е в цената. Смята се само слагането.</Hint>
    </PickedBox>
  )
}

/** What a dishwasher has and other cabinets do not: built in or standing, its width, the leg at the end. */
export function DishwasherEditor({ plan, cabinet }: Props) {
  const { selectedRow, resizeSelected, changeCabinets } = plan
  const { params } = cabinet
  const p = parseDishwasherParams(params)
  const patch = (next: Record<string, unknown>) => changeCabinets([{ cabinetId: cabinet.id, params: { ...params, ...next } }])
  return (
    <PickedBox>
      <LabeledChoice label="Миялна машина" value={p.builtIn} options={BUILT_IN} onPick={(builtIn) => patch({ builtIn })} />
      <LabeledChoice
        label="Размер на машината"
        value={dishwasherOpening(params)}
        options={MACHINE_WIDTHS}
        onPick={(mm) => selectedRow && resizeSelected(selectedRow, { w: mm + dishwasherLegsMm(params) })}
      />
      <div>
        <Label htmlFor="end-leg">Крак в края</Label>
        <select
          id="end-leg"
          className="mt-1 block h-9 rounded-md border border-[var(--color-input)] bg-[var(--color-background)] px-2 text-sm"
          value={p.leg}
          onChange={(event) => patch({ leg: parseEndLeg(event.target.value) })}
        >
          <option value="auto">Сам, където е празно</option>
          <option value="left">Отляво</option>
          <option value="right">Отдясно</option>
          <option value="both">От двете страни</option>
          <option value="none">Без крак</option>
        </select>
      </div>
      <Hint className="w-full">
        {p.builtIn ? 'Прави се само челото, то се хваща на вратата на машината.' : 'Стои между шкафовете, без корпус и без чело.'}
        {p.legLeft || p.legRight ? ` ${p.legLeft && p.legRight ? 'Краката са' : 'Кракът е'} ${formatMm(p.depth)} × ${formatMm(p.height)} мм.` : ''}
      </Hint>
    </PickedBox>
  )
}

/** The oven, the microwave… and in which place of the cabinet each is. */
export function ApplianceEditor({ plan }: { plan: RoomModel }) {
  const { standing, pickedStanding, changeCabinets } = plan
  // In a column the places may be in the cabinet above or below the one that was clicked.
  const hosts = (pickedStanding ? columnOf(pickedStanding.id, standing) : []).filter((row) =>
    appliancePlaces(row.typeId, row.params).some((place) => place.kinds.length > 0 || place.wanted),
  )
  if (hosts.length === 0) return null
  const places = hosts.flatMap((host) => appliancePlaces(host.typeId, host.params))
  return (
    <PartRow
      id="appliances"
      name="Уреди"
      summary={places.flatMap((place) => (place.kind ? [APPLIANCES[place.kind].name] : [])).join(', ') || 'без'}
      alert={places.some((place) => place.wanted && !place.kind) && <Warning>Един уред вече не влиза: мястото е малко.</Warning>}
    >
      {hosts.map((host) => (
        <ApplianceChoice
          key={host.cabinetId}
          typeId={host.typeId}
          params={host.params}
          onChange={(appliances) => changeCabinets([{ cabinetId: host.cabinetId, params: { ...host.params, appliances } }])}
        />
      ))}
      <Hint>Купува ги клиентът и не са в цената. Смята се само слагането.</Hint>
    </PartRow>
  )
}
