import { DraftNumber } from '@/components/DraftNumber'
import { Button } from '@/components/ui/button'
import { ButtonChoice } from '@/components/ui/choice'
import { Hint } from '@/components/ui/texts'
import type { CabinetForm } from '@/components/cabinet-dialog/logic/use-cabinet-form'
import { LegChoice } from '@/components/cabinet-dialog/parts/LegChoice'
import { FormSection } from '@/components/cabinet-dialog/parts/FormSection'

/** On a plinth or on legs. */
export function BaseSection({ form }: { form: CabinetForm }) {
  const { typeId, knee, useLegs, setUseLegs } = form
  if (typeId !== 'nightstand' && !(typeId === 'vanity' && knee === 'none')) return null
  return (
    <FormSection defaultOpen={false} title="Опора" summary={useLegs ? 'Крачета' : 'Цокъл и дъно'}>
      <ButtonChoice
        className="mt-1 gap-2"
        label="Опора"
        value={useLegs}
        options={[
          [false, 'Цокъл и дъно'],
          [true, 'Крачета'],
        ]}
        onPick={setUseLegs}
      />
      <Hint className="mt-1">
        {useLegs
          ? '4 крачета под дъното, без цокъл. Дъното е външно, страниците влизат в него.'
          : 'Цокъл с канта надолу, дъното върху него, после между страниците. Без крачета.'}
      </Hint>
    </FormSection>
  )
}

/** The height of the legs, or the plinths and their height. */
export function PlinthSection({ form }: { form: CabinetForm }) {
  const {
    typeId, noBase, knee, useLegs, legHeight, setLegHeight, plinthCount, setPlinthCount, plinthHeight,
    setPlinthHeight,
  } = form
  return (
    <>
      {typeId === 'box' && noBase ? null : (typeId === 'nightstand' || typeId === 'box' || (typeId === 'vanity' && knee === 'none')) && useLegs ? (
        <FormSection defaultOpen={false} title="Крачета" summary={`${legHeight / 10} см`}>
          <LegChoice value={legHeight} onPick={setLegHeight} />
        </FormSection>
      ) : (
        <>
          <FormSection defaultOpen={false} title="Брой цокли" summary={String(plinthCount)}>
            <ButtonChoice
              className="mt-1 gap-2"
              label="Брой цокли"
              value={plinthCount}
              options={[
                [1, '1'],
                [2, '2'],
              ]}
              onPick={setPlinthCount}
            />
            <Hint className="mt-1">
              Цокълът се хваща за дъното на 2 см навътре от канта
            </Hint>
          </FormSection>

          <FormSection defaultOpen={false} title="Височина на цокъл (мм)" summary={`${plinthHeight} мм`}>
            <div className="mt-1 flex items-center gap-2">
              <DraftNumber
                id="plinth-height"
                inputMode="numeric"
                value={plinthHeight}
                onCommit={(n) => setPlinthHeight(String(n))}
                className="w-32"
              />
              <div className="flex gap-1">
                {['60', '100'].map((height) => (
                  <Button key={height} type="button" size="sm" variant="outline" onClick={() => setPlinthHeight(height)}>
                    {height}
                  </Button>
                ))}
              </div>
            </div>
            <Hint className="mt-1">
              Обикновено 100 мм, може и 60 мм или друга стойност
            </Hint>
          </FormSection>
        </>
      )}
    </>
  )
}
