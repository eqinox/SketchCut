import { LedTone } from '@/components/LedTone'
import { ButtonChoice } from '@/components/ui/choice'
import { Hint } from '@/components/ui/texts'
import { MIRROR_HALO_LABEL } from '@/lib/cabinets/mirror'
import type { CabinetForm } from '@/components/cabinet-dialog/logic/use-cabinet-form'
import { FormSection } from '@/components/cabinet-dialog/parts/FormSection'
import { NumField } from '@/components/cabinet-dialog/parts/NumField'

export function LedSection({ form }: { form: CabinetForm }) {
  const { typeId, led, setLed, hasHood, hoodShape, ledPower, setLedPower } = form
  if (typeId !== 'kitchen-wall') return null
  return (
    <FormSection defaultOpen={false} title="Лед осветление" summary={led ? `${MIRROR_HALO_LABEL[led]} светлина` : 'Без'}>
      <LedTone tone={led} onPick={setLed} />
      {led && hasHood && hoodShape === 'round' ? (
        <Hint className="mt-2">Под този шкаф е абсорбаторът, затова тук лента няма.</Hint>
      ) : led ? (
        <>
          <label className="mt-3 flex items-center gap-2 text-sm">
            <input type="checkbox" className="h-5 w-5" checked={ledPower} onChange={(e) => setLedPower(e.target.checked)} />
            Захранването и ключът се смятат тук
          </label>
          <Hint className="mt-1">
            Лентата е под дъното, в задния край до стената. Захранването и ключът са по 1 за всички горни, затова ги остави само на един шкаф. Щом шкафовете са в стаята, това става само.
          </Hint>
        </>
      ) : null}
    </FormSection>
  )
}

export function HoodSection({ form }: { form: CabinetForm }) {
  const {
    typeId, hasHood, hoodShape, hoodMotors, setHasHood, setHoodShape, setHoodMotors, hoodDiameter, setHoodDiameter,
    hoodHeight, setHoodHeight, hoodRectW, setHoodRectW, hoodRectD, setHoodRectD,
  } = form
  if (typeId !== 'kitchen-wall') return null
  const pipe = {
    label: 'Тръба',
    value: parseInt(hoodDiameter, 10),
    options: [120, 150].map((d) => [d, `Ø${d}`] as const),
    onPick: (d: number) => setHoodDiameter(String(d)),
  }
  return (
    <FormSection
      defaultOpen={false}
      title="Абсорбатор"
      summary={!hasHood ? 'Без' : `${hoodShape === 'round' ? 'Под шкафа' : 'За вграждане'}, ${hoodMotors === 2 ? 'двоен' : 'единичен'}`}
    >
      <ButtonChoice
        className="mt-1 gap-2"
        label="Абсорбатор"
        value={hasHood ? hoodShape : 'none'}
        options={[
          ['none', 'Без'],
          ['round', 'Под шкафа'],
          ['rect', 'За вграждане'],
        ]}
        onPick={(shape) => {
          setHasHood(shape !== 'none')
          if (shape !== 'none') setHoodShape(shape)
        }}
      />
      {hasHood && (
        <ButtonChoice
          className="mt-2 gap-2"
          label="Мотори"
          value={hoodMotors}
          options={[
            [1, 'Единичен (1 мотор)'],
            [2, 'Двоен (2 мотора)'],
          ]}
          onPick={setHoodMotors}
        />
      )}
      {hasHood && hoodShape === 'round' && (
        <>
          <ButtonChoice {...pipe} className="mt-2 gap-2" />
          <div className="mt-2 grid max-w-sm grid-cols-2 gap-3">
            <NumField id="hood-d" label="Диаметър мм" value={hoodDiameter} onChange={setHoodDiameter} />
            <NumField id="hood-h" label="Височина на уреда" value={hoodHeight} onChange={setHoodHeight} />
          </div>
          <Hint className="mt-1">
            Уредът виси целият под шкафа, а вратите са наравно с предницата му: дълбочината на шкафа върви по уреда. В дъното и рафтовете има само кръгъл отвор за тръбата.
          </Hint>
        </>
      )}
      {hasHood && hoodShape === 'rect' && (
        <>
          <div className="mt-2 grid max-w-sm grid-cols-2 gap-3">
            <NumField id="hood-rw" label="Широчина отвор" value={hoodRectW} onChange={setHoodRectW} />
            <NumField id="hood-rd" label="Дълбочина отвор" value={hoodRectD} onChange={setHoodRectD} />
          </div>
          <ButtonChoice {...pipe} className="mt-2 items-end gap-2">
            <div className="max-w-36">
              <NumField id="hood-duct" label="Въздуховод Ø" value={hoodDiameter} onChange={setHoodDiameter} />
            </div>
          </ButtonChoice>
          <Hint className="mt-1">
            Дъното се изрязва и вътре влиза самият уред. Рафтовете над него имат кръгъл отвор за въздуховода.
          </Hint>
        </>
      )}
      {!hasHood && (
        <Hint className="mt-1">
          Без отвор в дъното. Включи абсорбатор, ако въздуховодът минава през шкафа.
        </Hint>
      )}
    </FormSection>
  )
}
