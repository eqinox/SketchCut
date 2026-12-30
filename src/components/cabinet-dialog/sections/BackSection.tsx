import { ButtonChoice, PickButton } from '@/components/ui/choice'
import { Hint } from '@/components/ui/texts'
import { backBelowText, backNailGeometry, hardboardCutSize, planHardboardBack } from '@/lib/cabinets'
import { formatMm } from '@/lib/utils'
import type { CabinetForm } from '@/components/cabinet-dialog/logic/use-cabinet-form'
import { FormSection } from '@/components/cabinet-dialog/parts/FormSection'

/** The hardboard at the back, its pieces and nails. */
export function BackSection({ form }: { form: CabinetForm }) {
  const { nsMeasure, params, layout, result, hasBack, nailBack, setHasBack, setNailBack, settings } = form
  // The back ends with the bottom: the plinth, the legs or the raised bottom stay open under it.
  const backBelow = nsMeasure?.supportH ?? 0
  const backCut = hardboardCutSize(params.width, params.height, backBelow)
  const backPlan = planHardboardBack({
    width: backCut.width,
    height: backCut.height,
    ...backNailGeometry(layout, params.thickness),
  })

  // The pieces as they are cut, so the size here is the one in the list.
  const backPanels = (result?.panels ?? []).filter((panel) => panel.role === 'back')
  return (
    <FormSection
      defaultOpen={false}
      title="Фазер на гърба"
      summary={hasBack ? (nailBack ? 'С фазер · пирони' : 'С фазер') : 'Без'}
    >
      <ButtonChoice
        className="mt-1 gap-2"
        label="Фазер на гърба"
        value={hasBack}
        options={[
          [true, 'С фазер'],
          [false, 'Без'],
        ]}
        onPick={setHasBack}
      />
      {hasBack && (
        <div className="mt-2">
          <PickButton picked={nailBack} onClick={() => setNailBack((on) => !on)}>
            Коване с пирони
          </PickButton>
        </div>
      )}
      <Hint className="mt-1">
        {hasBack
          ? `Рязане ${(backPanels.length > 0 ? backPanels : backPlan.pieces).map((piece) => `${formatMm(piece.width)} × ${formatMm(piece.height)}`).join(', ')} мм — ${backBelowText(
              backBelow,
              nsMeasure?.noBase ? 'raised' : (params as { useLegs?: boolean }).useLegs ? 'legs' : 'plinth',
            )}.${
              backPlan.pieces.length > 1 ? ' Над 1 м се дели на разделителната страница.' : ''
            }`
          : 'Без гръб.'}
      </Hint>
      {hasBack && nailBack && (
        <Hint className="mt-1">
          Пирон през 12 см, {settings.assemblyTime.backNailSeconds} сек. По страниците, дъното, плота,
          разделителните страници и фиксираните рафтове.
          {backPlan.jointNails > 0
            ? ` На снадката между фазерите — от двете страни, по ${settings.assemblyTime.backJointNailSeconds} сек (${backPlan.jointNails} пирона).`
            : ''}
        </Hint>
      )}
    </FormSection>
  )
}
