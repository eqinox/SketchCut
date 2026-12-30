import { DraftNumber } from '@/components/DraftNumber'
import { ButtonChoice } from '@/components/ui/choice'
import { Label } from '@/components/ui/label'
import { Hint } from '@/components/ui/texts'
import { CABINET_TYPES } from '@/lib/cabinets'
import type { CabinetForm } from '@/components/cabinet-dialog/logic/use-cabinet-form'
import { selectClass } from '@/components/cabinet-dialog/parts/select-class'

/** The type of the cabinet and how many of it. */
export function TypeSection({ form }: { form: CabinetForm }) {
  const {
    typeId, changeType, isSlidingCabinet, depthMode, slidingBayMode, setSlidingBayMode, splitEqualBays,
    slidingDoorCount, quantity, setQuantity,
  } = form
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div>
        <Label htmlFor="cab-type">Тип</Label>
        <select
          id="cab-type"
          className={selectClass}
          value={typeId}
          onChange={(e) => changeType(e.target.value)}
        >
          {CABINET_TYPES.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
        <Hint className="mt-1">
          {CABINET_TYPES.find((t) => t.id === typeId)?.description}
        </Hint>
        {isSlidingCabinet && depthMode !== 'no-doors' && (
          <div className="mt-2">
            <p className="text-xs font-medium">Страни</p>
            <ButtonChoice
              className="mt-1 gap-2"
              label="Страни"
              again
              value={slidingBayMode}
              options={[
                ['equal', 'Равни страни'],
                ['custom', 'Нестандартен'],
              ]}
              onPick={(mode) => {
                setSlidingBayMode(mode)
                if (mode === 'equal') splitEqualBays(slidingDoorCount)
              }}
            />
            <Hint className="mt-1">
              {slidingBayMode === 'equal'
                ? 'Крайните страни са еднакви и следват вратата. Ако не излезе цяло число, на чертежа се пише със запетая. „Нагласи страните“ прави лявата и дясната еднакво широки, по размера за чекмеджето.'
                : 'Лявата и дясната могат да са различни. „Нагласи страните“ мести само страната с чекмеджето. Другата си остава.'}
            </Hint>
          </div>
        )}
      </div>
      <div>
        <Label htmlFor="cab-qty">Брой еднакви</Label>
        <DraftNumber id="cab-qty" inputMode="numeric" value={quantity} onCommit={(n) => setQuantity(String(n))} />
        <Hint className="mt-1">
          Един шкаф, повторен толкова пъти в разкроя и цената. Например 10.
        </Hint>
      </div>
    </div>
  )
}
