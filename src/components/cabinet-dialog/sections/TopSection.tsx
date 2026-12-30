import { ButtonChoice } from '@/components/ui/choice'
import { Hint } from '@/components/ui/texts'
import { DEFAULT_RAIL_WIDTH, FASCIA_SETBACK_MM } from '@/lib/cabinets'
import type { CabinetForm } from '@/components/cabinet-dialog/logic/use-cabinet-form'
import { FormSection } from '@/components/cabinet-dialog/parts/FormSection'

const TOPS = [
  ['panel', 'Плот'],
  ['none', 'Без плот'],
  ['fascia', 'Бленда надолу'],
] as const
const KITCHEN_TOPS = [['rails', 'Две бленди'], ['panel', 'Плоскост'], ...TOPS.slice(1)] as const

/** What closes the cabinet above: rails, a board, a fascia or nothing. */
export function TopSection({ form }: { form: CabinetForm }) {
  const { typeId, topStyle, setTopStyle } = form
  if (typeId === 'kitchen-wall') return null
  const kitchen = typeId === 'kitchen-base'
  return (
    <FormSection defaultOpen={false}
      title="Горе"
      summary={KITCHEN_TOPS.find(([id]) => id === topStyle && (kitchen || id !== 'panel'))?.[1] ?? 'Плот'}
    >
      <ButtonChoice className="mt-1 gap-2" label="Горе" value={topStyle} options={kitchen ? KITCHEN_TOPS : TOPS} onPick={setTopStyle} />
      <Hint className="mt-1">
        {topStyle === 'fascia'
          ? `Бленда ${DEFAULT_RAIL_WIDTH} мм от горе надолу, ${FASCIA_SETBACK_MM} мм навътре от предния край. Обикновено шкаф за мивка.`
          : topStyle === 'none'
            ? 'Отворен корпус отгоре — без плот и без бленди.'
            : topStyle === 'rails'
              ? 'Предна и задна бленда между страниците, сочат назад.'
              : typeId === 'kitchen-base'
                ? 'Една плоскост влиза между страниците, по цялата дълбочина — вместо двете бленди.'
                : typeId === 'section' || typeId === 'box' || typeId === 'wardrobe'
                ? 'Плотът влиза между страниците.'
                : 'Плот върху страниците, хваща се с ъгълчета отвътре.'}
      </Hint>
    </FormSection>
  )
}
