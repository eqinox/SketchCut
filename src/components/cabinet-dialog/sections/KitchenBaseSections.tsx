import { DraftNumber } from '@/components/DraftNumber'
import { Button } from '@/components/ui/button'
import { Hint } from '@/components/ui/texts'
import { TickRow } from '@/components/ui/tick-row'
import {
  BOTTLE_CABINET_WIDTH_MM, KITCHEN_BASE_DOOR_TOP_GAP, kitchenBaseDoorTopGap, parseKitchenBaseParams,
} from '@/lib/cabinets'
import { formatMm } from '@/lib/utils'
import type { CabinetForm } from '@/components/cabinet-dialog/logic/use-cabinet-form'
import { LegChoice } from '@/components/cabinet-dialog/parts/LegChoice'
import { FormSection } from '@/components/cabinet-dialog/parts/FormSection'

export function BottleRackSection({ form }: { form: CabinetForm }) {
  const { typeId, bottlePullout, setBottlePullout, setWidth, setDoorCount, depthMode, setDepthMode } = form
  if (typeId !== 'kitchen-base') return null
  return (
    <FormSection defaultOpen={false} title="Механизъм за бутилки" summary={bottlePullout ? 'С механизъм · 160 мм' : 'няма'}>
      <TickRow
        className="mt-1"
        checked={bottlePullout}
        onChange={(on) => {
          setBottlePullout(on)
          if (!on) return
          setWidth(String(BOTTLE_CABINET_WIDTH_MM))
          setDoorCount(1)
          if (depthMode === 'no-doors') setDepthMode('without-door')
        }}
      >
        Шкаф с изтеглящ се механизъм за бутилки
      </TickRow>
      <Hint className="mt-1">
        Шкафът е винаги {BOTTLE_CABINET_WIDTH_MM} мм. Челото излиза напред с механизма, без панти, рафтове и чекмеджета. Цената на механизма и времето са в Настройки.
      </Hint>
    </FormSection>
  )
}

export function KitchenLegsSection({ form }: { form: CabinetForm }) {
  const { typeId, legHeight, setLegHeight, params } = form
  if (typeId !== 'kitchen-base') return null
  const { height, legHeight: legs } = params as ReturnType<typeof parseKitchenBaseParams>
  return (
    <FormSection defaultOpen={false} title="Крачета" summary={`${legHeight / 10} см`}>
      <LegChoice value={legHeight} onPick={setLegHeight} />
      <Hint className="mt-1">
        От пода до върха: {height + legs} мм · 4 крачета
      </Hint>
    </FormSection>
  )
}

export function WorktopGapSection({ form }: { form: CabinetForm }) {
  const { typeId, doorTopGap, setDoorTopGap } = form
  if (typeId !== 'kitchen-base') return null
  return (
    <FormSection defaultOpen={false} title="Фуга под плота" summary={`${formatMm(doorTopGap)} мм`}>
      <div className="mt-1 flex items-center gap-2">
        <DraftNumber
          id="door-top-gap"
          aria-label="Фуга под плота (мм)"
          value={doorTopGap}
          onCommit={(n) => setDoorTopGap(kitchenBaseDoorTopGap(n))}
          className="w-24"
        />
        <span className="text-sm">мм</span>
        {doorTopGap !== KITCHEN_BASE_DOOR_TOP_GAP && (
          <Button type="button" size="sm" variant="outline" onClick={() => setDoorTopGap(KITCHEN_BASE_DOOR_TOP_GAP)}>
            {KITCHEN_BASE_DOOR_TOP_GAP} мм
          </Button>
        )}
      </div>
      <Hint className="mt-1">
        От долната страна на плота до горния край на вратата или на най-горното чело. Вратите и челата се смятат с нея.
      </Hint>
    </FormSection>
  )
}
