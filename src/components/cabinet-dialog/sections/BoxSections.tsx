import { DraftNumber } from '@/components/DraftNumber'
import { ButtonChoice, PickButton } from '@/components/ui/choice'
import { Label } from '@/components/ui/label'
import { Hint } from '@/components/ui/texts'
import { TickRow } from '@/components/ui/tick-row'
import type { CabinetForm } from '@/components/cabinet-dialog/logic/use-cabinet-form'
import { FormSection } from '@/components/cabinet-dialog/parts/FormSection'

const BETWEEN_OR_OVER = [
  [false, 'Между страниците'],
  [true, 'Захлупва страниците'],
] as const

/** Кутия: the top and the bottom between the sides or over them. */
export function BoxPanelsSection({ form }: { form: CabinetForm }) {
  const {
    typeId, topOver, noBase, bottomOver, setTopOver, setBottomOver, useLegs, bottomRaise, setBottomRaise,
  } = form
  if (typeId !== 'box') return null
  return (
    <FormSection
      defaultOpen={false}
      title="Плот и дъно"
      summary={`плот ${topOver ? 'отгоре' : 'между'} · дъно ${noBase && bottomOver ? 'отдолу' : 'между'}`}
    >
      <p className="mt-1 text-xs font-medium">Плот</p>
      <ButtonChoice className="mt-1 gap-2" label="Плот" value={topOver} options={BETWEEN_OR_OVER} onPick={setTopOver} />
      <Hint className="mt-1">
        {topOver
          ? 'Плотът е на пълната широчина и стъпва върху страниците. Хваща се с ъгълчета отвътре.'
          : 'Плотът влиза между страниците и се хваща с 5×60 през тях.'}
      </Hint>
      <p className="mt-3 text-xs font-medium">Дъно</p>
      <div className="mt-1 flex flex-wrap gap-2">
        <PickButton picked={!(noBase && bottomOver)} onClick={() => setBottomOver(false)}>
          Между страниците
        </PickButton>
        <PickButton picked={noBase && bottomOver} disabled={!noBase} onClick={() => setBottomOver(true)}>
          Захлупва страниците
        </PickButton>
      </div>
      {!noBase ? (
        <Hint className="mt-1">
          {useLegs
            ? 'С крачета дъното винаги е отдолу и страниците стъпват в него.'
            : 'С цокъл дъното винаги е между страниците, върху цокъла.'}{' '}
          За избор смени „Опора“ на „Без“.
        </Hint>
      ) : bottomOver ? (
        <Hint className="mt-1">
          Дъното е на пълната широчина, страниците стъпват върху него. Винтове 5×60 отдолу.
        </Hint>
      ) : (
        <div className="mt-2">
          <Label htmlFor="bottom-raise" className="text-xs">
            Дъното на колко мм от долния край на страниците
          </Label>
          <div className="mt-1 flex items-center gap-2">
            <DraftNumber
              id="bottom-raise"
              inputMode="numeric"
              value={bottomRaise}
              onCommit={(n) => setBottomRaise(String(Math.max(0, n)))}
              className="w-28"
            />
            <span className="text-xs text-[var(--color-muted-foreground)]">мм</span>
          </div>
          <Hint className="mt-1">
            0 = наравно с долния край. Например 50 мм вдига дъното с 5 см, а страниците стигат до земята.
          </Hint>
        </div>
      )}
    </FormSection>
  )
}

export function HangersSection({ form }: { form: CabinetForm }) {
  const { typeId, hangers, setHangers } = form
  if (typeId !== 'box') return null
  return (
    <FormSection defaultOpen={false} title="Окачвачи" summary={hangers ? '2 бр.' : 'няма'}>
      <TickRow className="mt-1" checked={hangers} onChange={setHangers}>
        Окачвачи горе на шкафа
      </TickRow>
      <Hint className="mt-1">
        2 окачвача в горните задни ъгли, отвътре на страниците. За окачване на стена.
      </Hint>
    </FormSection>
  )
}

export function BoxBaseSection({ form }: { form: CabinetForm }) {
  const { typeId, noBase, useLegs, setNoBase, setUseLegs } = form
  if (typeId !== 'box') return null
  return (
    <FormSection
      defaultOpen={false}
      title="Опора"
      summary={noBase ? 'Без (дъното на земята)' : useLegs ? 'Крачета' : 'Цокъл'}
    >
      <ButtonChoice
        className="mt-1 gap-2"
        label="Опора"
        value={noBase ? 'none' : useLegs ? 'legs' : 'plinth'}
        options={[
          ['none', 'Без'],
          ['plinth', 'Цокъл'],
          ['legs', 'Крачета'],
        ]}
        onPick={(base) => {
          setNoBase(base === 'none')
          setUseLegs(base === 'legs')
        }}
      />
      <Hint className="mt-1">
        {noBase
          ? 'Дъното е между страниците, наравно с долния им край. Кутията стъпва направо.'
          : useLegs
            ? '4 крачета под дъното, без цокъл. Дъното е външно, страниците влизат в него.'
            : 'Цокъл с канта надолу, дъното върху него, после между страниците.'}
      </Hint>
    </FormSection>
  )
}
