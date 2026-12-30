import { useState } from 'react'
import { FACING, type Placed, turnedPlacement } from '@/components/room-plan/logic/pieces'
import type { RoomModel } from '@/components/room-plan/logic/use-room-plan'
import { PickedBox } from '@/components/ui/boxes'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { PartRow } from '@/components/ui/part-row'
import { SizeField, StepSize } from '@/components/ui/size-field'
import { Hint } from '@/components/ui/texts'
import { dishwasherLegsMm, dishwasherOpening, isDishwasherType } from '@/lib/cabinets/dishwasher'
import { isFridgeType } from '@/lib/cabinets/fridge'
import { hoodDrop, KITCHEN_WALL_TYPE_ID } from '@/lib/cabinets/kitchen-wall'
import { type CabinetSizes, cabinetSizes } from '@/lib/cabinets/resize'
import { bumpsAt, pieceLimits, type RoomPiece, type RoomPlan } from '@/lib/room'
import { columnOf } from '@/lib/room-place'
import { formatMm } from '@/lib/utils'
import type { CabinetInstance } from '@/types'

const NUDGE_STEPS = [10, 50, 100, 500]

/** From the cabinet's back to the wall, or to a bump that is nearer: a bump behind the back is wall too. */
function backGap(room: RoomPlan, { piece, w, d, h }: Placed) {
  const { x, y, lift, turn } = piece
  // The back of the cabinet: turn 0 has it toward the back wall, then right, front, left.
  let nearest = { gap: [room.depth - (y + d), room.width - (x + w), y, x][turn] ?? 0, to: 'стената' }
  for (const b of bumpsAt(room, lift, h)) {
    const beside = turn % 2 === 0 ? x < b.x1 - 1 && x + w > b.x0 + 1 : y < b.y1 - 1 && y + d > b.y0 + 1
    const gap = [b.y0 - (y + d), b.x0 - (x + w), y - b.y1, x - b.x1][turn]!
    if (beside && gap >= -1 && gap < nearest.gap) nearest = { gap, to: b.radiator ? 'радиатора' : 'издатината' }
  }
  const mm = Math.round(nearest.gap)
  if (mm === 0) return { mm, text: `✓ Гърбът е до ${nearest.to}` }
  return { mm, text: mm > 0 ? `Гърбът е на ${formatMm(mm)} мм от ${nearest.to}` : `Гърбът е влязъл ${formatMm(-mm)} мм в нишата` }
}

/** The picked cabinet: its sizes, how far it is from each wall, and buttons that move it. */
export function PieceEditor({ plan, row, cabinet }: { plan: RoomModel; row: Placed; cabinet: CabinetInstance }) {
  const { room, standing, pricing, roomHood, patchPiece, resizeSelected, removeSelected, onEditCabinet } = plan
  const [step, setStep] = useState(50)
  const { x, y, lift } = row.piece
  const { typeId, params } = cabinet
  const move = (patch: Partial<RoomPiece>) => patchPiece(row.piece.id, patch)
  const back = backGap(room, row)
  const lim = pieceLimits(room, { x, y }, { w: row.w, d: row.d }, lift, row.h)

  const isWasher = isDishwasherType(typeId)
  const own = cabinetSizes(typeId, params)
  // A dishwasher's width is the place for the machine, without the legs beside it.
  const legs = isWasher ? dishwasherLegsMm(params) : 0
  const sizes = own && isWasher ? { ...own, w: dishwasherOpening(params) } : own
  const resize = (to: Partial<CabinetSizes>) => resizeSelected(row, to.w != null ? { ...to, w: to.w + legs } : to)
  const isBottleRack = params.bottlePullout === true
  const sizeNote = [
    typeId === 'kitchen-base' && 'Височината е без крачетата.',
    roomHood && typeId === KITCHEN_WALL_TYPE_ID && hoodDrop(typeId, params) === 0 && 'Дълбочината върви по абсорбатора.',
    isWasher && 'Ширината е мястото за машината, без крака. Височината е от пода до плота.',
    isBottleRack && 'Ширината е за механизма: винаги 160 мм.',
    isBottleRack && !(pricing.hardware.bottlePulloutEur > 0) && 'Механизмът още е без цена и не влиза в сметката. Напиши я в Настройки.',
    typeId === 'bed' && 'Височината на леглото е в „Редактирай шкафа“.',
    columnOf(row.piece.id, standing).length > 1 && 'Колона: ширината и дълбочината се сменят и на двата шкафа.',
    cabinet.quantity > 1 && `Шкафът е в ${cabinet.quantity} бр.: сменят се всички.`,
  ]
    .filter(Boolean)
    .join(' ')

  const nudges: [string, Partial<RoomPiece>][] = [
    ['Нагоре', { lift: lift + step }],
    ['Назад', { y: y + step }],
    ['Надолу', { lift: Math.max(0, lift - step) }],
    ['Наляво', { x: x - step }],
    ['Напред', { y: y - step }],
    ['Надясно', { x: x + step }],
  ]
  return (
    <PickedBox>
      <div className="flex w-full flex-wrap items-center gap-2">
        <p className="text-sm font-medium">
          {row.name} · {formatMm(row.w)} × {formatMm(row.d)} × {formatMm(row.h)} мм. Челото сочи {FACING[row.piece.turn]}
        </p>
        <p
          className={`w-full rounded px-2 py-1 text-sm font-medium ${
            back.mm === 0 ? 'bg-emerald-600/15 text-emerald-700' : 'bg-[var(--color-muted)] text-[var(--color-muted-foreground)]'
          }`}
        >
          {back.text}
        </p>
        {!isWasher && !isFridgeType(typeId) && (
          <Button type="button" size="sm" onClick={() => onEditCabinet(cabinet.id)}>
            Редактирай шкафа
          </Button>
        )}
      </div>
      {sizes && (
        <div className="flex w-full flex-wrap gap-3">
          <StepSize label="Ширина" value={sizes.w} disabled={isBottleRack} onChange={(w) => resize({ w })} />
          <StepSize label="Височина" value={sizes.h} disabled={typeId === 'bed'} onChange={(h) => resize({ h })} />
          <StepSize label="Дълбочина" value={sizes.d} onChange={(d) => resize({ d })} />
          {sizeNote && <Hint className="w-full">{sizeNote}</Hint>}
        </div>
      )}
      <PartRow id="place" name="Място и местене" summary={`${formatMm(Math.round(x - lim.left))} мм отляво${lift > 0 ? ` · ${formatMm(lift)} от пода` : ''}`}>
        <div className="flex flex-wrap items-end gap-3">
          {/* Each side from the wall, or from a bump that stands between (a bump is wall too). Type 18
              for a gap the drawers need to open beside it. */}
          <SizeField label={lim.leftBump ? `От ${lim.leftWhat} вляво` : 'От лявата стена'} value={Math.round(x - lim.left)} onChange={(n) => move({ x: lim.left + n })} />
          <SizeField label={lim.rightBump ? `От ${lim.rightWhat} вдясно` : 'От дясната стена'} value={Math.round(lim.right - x - row.w)} onChange={(n) => move({ x: lim.right - row.w - n })} />
          <SizeField label={lim.frontBump ? `От ${lim.frontWhat} отпред` : 'От предната стена'} value={Math.round(y - lim.front)} onChange={(n) => move({ y: lim.front + n })} />
          <SizeField label={lim.backBump ? `От ${lim.backWhat} отзад` : 'От задната стена'} value={Math.round(lim.back - y - row.d)} onChange={(n) => move({ y: lim.back - row.d - n })} />
          <SizeField label="От пода" value={lift} onChange={(n) => move({ lift: n })} />
          <div className="w-full">
            <div className="flex flex-wrap items-center gap-2">
              <Label htmlFor={`nudge-${row.piece.id}`}>Мести с</Label>
              <select
                id={`nudge-${row.piece.id}`}
                className="h-8 rounded-md border border-[var(--color-input)] bg-[var(--color-background)] px-2 text-sm"
                value={step}
                onChange={(event) => setStep(Number(event.target.value))}
              >
                {NUDGE_STEPS.map((value) => (
                  <option key={value} value={value}>
                    {value} мм
                  </option>
                ))}
              </select>
            </div>
            <div className="mt-2 grid grid-cols-3 gap-1" role="group" aria-label="Мести шкафа">
              {nudges.map(([label, patch]) => (
                <Button key={label} type="button" size="sm" variant="outline" onClick={() => move(patch)}>
                  {label}
                </Button>
              ))}
            </div>
            <p className="mt-1 text-[11px] text-[var(--color-muted-foreground)]">
              В «Проектиране»: стрелките местят с 10 мм (със Shift — 100), Page Up/Down вдигат и свалят, Delete трие. С пуснато «Мести» хващаш шкаф и го влачиш по плана или по пода в 3D; иначе дърпането само върти изгледа. Esc или клик на празно маха избора.
            </p>
          </div>
        </div>
      </PartRow>
      <Button type="button" variant="outline" onClick={() => move(turnedPlacement(row))}>
        Завърти
      </Button>
      <Button type="button" variant="ghost" onClick={removeSelected}>
        Изтрий
      </Button>
    </PickedBox>
  )
}
