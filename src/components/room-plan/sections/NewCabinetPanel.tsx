import { useState } from 'react'
import { type BoxSize, FACING, facingFor, type Turn } from '@/components/room-plan/logic/pieces'
import type { Box } from '@/components/room-plan/logic/plan-geometry'
import { PickList } from '@/components/room-plan/parts/fields'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { SizeField } from '@/components/ui/size-field'
import { Hint } from '@/components/ui/texts'
import { CABINET_TYPES, getCabinetType } from '@/lib/cabinets'
import { formatMm } from '@/lib/utils'

const heightOf = (id: string) => {
  const value = Number(getCabinetType(id)?.defaultParams.height)
  return Number.isFinite(value) && value > 0 ? value : 720
}

/** What cabinet the drawn rectangle is. */
export function NewCabinetPanel({
  sketch,
  room,
  onCreate,
  onCancel,
}: {
  sketch: Box
  room: { width: number; depth: number }
  onCreate: (typeId: string, size: BoxSize, turn: Turn) => void
  onCancel: () => void
}) {
  const [typeId, setTypeId] = useState(CABINET_TYPES[0]?.id ?? 'kitchen-base')
  const [turn, setTurn] = useState<Turn>(() => facingFor(sketch, room))
  // Along the doors is the width. A cabinet turned to a side wall has its width across the plan.
  const across = turn % 2 === 1
  const [size, setSize] = useState<BoxSize>(() => ({ w: across ? sketch.d : sketch.w, d: across ? sketch.w : sketch.d, h: heightOf(typeId) }))
  const field = (label: string, key: keyof BoxSize) => (
    <SizeField className="w-24" label={label} value={size[key]} onChange={(n) => setSize((now) => ({ ...now, [key]: Math.max(100, n) }))} />
  )
  return (
    <div className="mt-3 space-y-3">
      <Hint>
        Начерта {formatMm(sketch.w)} × {formatMm(sketch.d)} мм. Избери какъв да е шкафът. Размерите може да ги поправиш.
      </Hint>
      <div>
        <Label htmlFor="sketch-type">Вид</Label>
        <PickList
          id="sketch-type"
          value={typeId}
          onChange={(event) => {
            const id = event.target.value
            setTypeId(id)
            setSize((now) => ({ ...now, h: heightOf(id) }))
          }}
        >
          {CABINET_TYPES.map((type) => (
            <option key={type.id} value={type.id}>
              {type.name}
            </option>
          ))}
        </PickList>
      </div>
      <div className="flex flex-wrap gap-3">
        {field('Ширина', 'w')}
        {field('Дълбочина', 'd')}
        {field('Височина', 'h')}
      </div>
      <div>
        <Label htmlFor="sketch-facing">Челото сочи</Label>
        <PickList
          id="sketch-facing"
          value={turn}
          onChange={(event) => {
            const next = Number(event.target.value) as Turn
            if (next % 2 !== turn % 2) setSize((now) => ({ ...now, w: now.d, d: now.w }))
            setTurn(next)
          }}
        >
          {FACING.map((label, index) => (
            <option key={label} value={index}>
              {label}
            </option>
          ))}
        </PickList>
      </div>
      <div className="flex gap-2">
        <Button type="button" onClick={() => onCreate(typeId, size, turn)}>
          Създай шкафа
        </Button>
        <Button type="button" variant="outline" onClick={onCancel}>
          Отказ
        </Button>
      </div>
    </div>
  )
}
