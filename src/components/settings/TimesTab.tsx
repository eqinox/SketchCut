import type { ReactNode } from 'react'
import { Card, NumberField } from '@/components/settings/parts'
import type { NumberPath } from '@/components/settings/use-edits'
import type { Axis, Times } from '@/components/settings/use-times'
import { Button } from '@/components/ui/button'
import { Hint } from '@/components/ui/texts'
import { formatMinutes } from '@/lib/cabinets'
import {
  type AssemblyTimeSettings, cabinetSizeAxisDefinitionText, cabinetSizeScoringHelp, classifyCabinetSize, DEFAULT_ASSEMBLY_TIME_SETTINGS,
  formatCabinetSizeBreakdown,
} from '@/lib/assembly-time'

type Row = [name: NumberPath<AssemblyTimeSettings>, label: string, hint?: ReactNode, step?: string]

const TWO = 'grid gap-3 sm:grid-cols-2'

/** Fields one after another; each is a line in a list. */
const Fields = ({ times, step = '0.5', rows }: { times: Times; step?: string; rows: Row[] }) =>
  rows.map(([name, label, hint, own]) => <NumberField key={name} edits={times} name={name} label={label} hint={hint} step={own ?? step} />)

/** „Време за изработка“: how long each piece of work takes. */
export function TimesTab({ times, onPlinthDefaults }: { times: Times; onPlinthDefaults: () => void }) {
  const { number, shown } = times
  const deepMm = number('shelfPinDeepMinDepthMm')
  const tallMm = number('tallDoorMinHeightMm')
  const drawer = shown('assembleDrawerBoxMinutes') + shown('attachDrawerBackMinutes') + shown('attachDrawerRunnersMinutes') + shown('installDrawerFrontMinutes')
  return (
    <div className="space-y-4">
      <Card title="Обработка на кантирани страни (тънък кант)" intro="Време за проходване с длето и шлайфане с шкурка на една кантирана страна.">
        <div className={TWO}>
          <Fields
            times={times}
            step="1"
            rows={[
              ['edgeBanding.thinEdgeUpTo50cm', 'До 50 см дълъг елемент (секунди)'],
              ['edgeBanding.thinEdgeUpTo100cm', 'До 1 метър дълъг елемент (секунди)'],
              ['edgeBanding.thinEdgeUpTo150cm', 'До 1.5 метра дълъг елемент (секунди)'],
              ['edgeBanding.thinEdgeAdditionalPer50cm', 'Допълнително на всеки 50 см (секунди)'],
            ]}
          />
        </div>
      </Card>

      <CabinetSizes times={times} />

      <Card
        title="Начертаване"
        intro="Отделно от сглобяването. Всяка разделителна страница се чертае на дъното и на плота (или блендите). Ако има разделители, операции като рафтоносачи, водачи и лост получават допълнително време × броя страници според размера на шкафа (30 сек / 1 мин / 1 мин 30 сек)."
      >
        <div className={TWO}>
          <Fields
            times={times}
            rows={[
              ['partitionLineMinutes', 'Разделителна страница — линия на дъното и плота (минути)'],
              ['partitionInstallMinutes', 'Слагане на разделителна страница (минути)'],
              [
                'fixedShelfLineMinutes',
                'Фиксиран рафт (минути)',
                'Когато двете плоскости лежат заедно на масата. Ако не се събират — двойно, плюс смяната им: 35 сек, над 150 см 65 сек, над 2 м 95 сек.',
              ],
              ['partitionDetailMarkSmallMinutes', 'Допълнително на операция — малък'],
              ['partitionDetailMarkMediumMinutes', 'Допълнително на операция — среден'],
              ['partitionDetailMarkLargeMinutes', 'Допълнително на операция — голям'],
            ]}
          />
        </div>
      </Card>

      <Card title="Сглобяване на корпус">
        <div className={TWO}>
          <Fields
            times={times}
            rows={[
              ['installLegsMinutes', 'Слагане на 4 крачета на дъното (минути)'],
              ['assembleTopRailsMinutes', 'Сглобяване на 2 бленди горе (минути)'],
              ['installBottlePulloutMinutes', 'Механизъм за бутилки (минути)', 'Слагане на механизма в шкаф 160 мм, заедно с челото.', '1'],
              ['installDishwasherFrontMinutes', 'Чело на миялна (минути)', 'Само за вградена: челото се хваща на вратата на машината.', '1'],
              ['installEndLegMinutes', 'Крак до миялна (минути)', 'Слагане на един крак под края на плота.', '1'],
              ['installHoodMinutes', 'Абсорбатор (минути)', 'Слагане под горния шкаф, заедно с тръбата.', '1'],
              ['installOvenMinutes', 'Фурна (минути)', 'Слагане на фурната на клиента в мястото ѝ. Самите уреди не са в цената.', '1'],
              ['installMicrowaveMinutes', 'Микровълнова (минути)', 'Слагане на микровълновата в мястото ѝ.', '1'],
              ['installFridgeMinutes', 'Хладилник, стоящ (минути)', 'Слагане на място и нивелиране.', '1'],
              ['installFridgeInMinutes', 'Хладилник за вграждане (минути)', 'Слагане в шкафа и връзване на вратата.', '1'],
              ['installFillerMinutes', 'Парче до стената (минути)', 'Нагласяване по стената и хващане за шкафа.', '1'],
              ['installSinkMinutes', 'Мивка (минути)', 'Изрязване на плота и слагане на мивката на клиента.', '1'],
              ['installHobMinutes', 'Котлони (минути)', 'Изрязване на плота и слагане на котлоните на клиента.', '1'],
              ['installKickMinutes', 'Цокъл под долни шкафове (минути)', 'Слагане на едно парче към крачетата.', '1'],
              ['installStripMinutes', 'Водобран (минути)', 'Слагане на едно парче на плота, с ъглите и тапите.', '1'],
              ['installLedMinutes', 'Лед под горен шкаф (минути)', 'Лайсната, лентата и капачката под един шкаф, с кабела.', '1'],
              ['installFrontFasciaMinutes', 'Бленда надолу за мивка (минути)', 'Една бленда на долен шкаф за мивка. При повече колони — по толкова на бленда.'],
              ['prepareWallSidesMinutes', 'Приготвяне на страниците — горен шкаф (минути)', 'Подготовка на двете страници преди сглобяване на корпуса.'],
              ['assembleWallCarcassMinutes', 'Страници с плота и дъното — горен шкаф (минути)', 'Сглобяване на страниците с плота и дъното на горен шкаф.'],
            ]}
          />
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <Fields
            times={times}
            rows={[
              ['plinthSmallMinutes', 'Цокъл към дъното — малък'],
              ['plinthMediumMinutes', 'Цокъл — среден'],
              ['plinthLargeMinutes', 'Цокъл — голям'],
            ]}
          />
          <div className="sm:col-span-3">
            <Button type="button" variant="outline" onClick={onPlinthDefaults}>
              Вземи стандартните за цокъла (6, 9 и 11)
            </Button>
          </div>
          <Fields
            times={times}
            rows={[
              ['sidesToBottomSmallMinutes', 'Страници към дъното — малък'],
              ['sidesToBottomMediumMinutes', 'Страници — среден'],
              ['sidesToBottomLargeMinutes', 'Страници — голям'],
              ['topSmallMinutes', 'Плот — малък'],
              ['topMediumMinutes', 'Плот — среден'],
              ['topLargeMinutes', 'Плот — голям'],
              ['topCornersSmallMinutes', 'Плот с ъгълчета — малък'],
              ['topCornersMediumMinutes', 'Плот с ъгълчета — среден'],
              ['topCornersLargeMinutes', 'Плот с ъгълчета — голям'],
            ]}
          />
        </div>
        <Hint className="mt-3">Вътрешен плот (секция) ползва „Плот“. Външен плот върху страниците с ъгълчета отвътре — по 1 мин повече.</Hint>
      </Card>

      <Card title="Гръб, рафтоносачи и лост">
        <div className={TWO}>
          <Fields
            times={times}
            rows={[
              ['backSmallMinutes', 'Слагане на гръб — малък (минути)'],
              ['backLargeMinutes', 'Гръб — голям (минути)'],
              ['backLargeMinHeightMm', 'Голям гръб — мин. височина (мм)'],
              [
                'backLargeMinWidthMm',
                'Голям гръб — мин. широчина (мм)',
                `Голям гръб: над ${number('backLargeMinHeightMm')} мм висок и над ${number('backLargeMinWidthMm')} мм широк.`,
              ],
              ['backNailSeconds', 'Пирон на гърба (секунди)', 'През 12 см, по контура, разделителните страници и фиксираните рафтове.', '1'],
              ['backJointNailSeconds', 'Пирон на снадка (секунди)', 'Където два фазера се срещат — от двете страни, по-бавно и под наклон.', '1'],
            ]}
          />
          <Steps
            title="Рафтоносачи (4 на рафт)"
            steps={[
              'Изчисление къде са: 1 мин на шкаф. Пропуска се, ако в проекта има шкаф преди него с рафтоносачи на същото място.',
              'Начертаване на рафт: 55 сек, при повтарящ се рафт 25 сек.',
              'Над 45 см дълбок и над 90 см висок (двете страници не се събират на масата): 1 мин 30 сек / 1 мин; над 150 см висок: 2 мин / 1 мин 30 сек; над 2 м: 2 мин 30 сек / 2 мин.',
              'Център с шило и чук: 30 сек на рафт. Пробиване с бургия 4,5: 25 сек на рафт. Набиване: 35 сек на рафт.',
            ]}
          />
          <Fields
            times={times}
            rows={[
              ['shelfPinDeepMinDepthMm', 'Дълбок шкаф за водачите — над (мм)', `Над ${deepMm} мм дълбочина (и над височината по-долу) водачите отнемат повече време.`],
              ['clothesRailConsoleMinutes', 'Конзоли за лост (минути)'],
              ['clothesRailCutMinutes', 'Срязване на лоста (минути)'],
              ['clothesRailInstallMinutes', 'Слагане на лоста (минути)'],
            ]}
          />
        </div>
      </Card>

      <Card title="Сглобяване на чекмедже">
        <div className={TWO}>
          <Steps
            title="Водачи (на чекмедже)"
            steps={[
              'Само първия път: мерене на челото и фугата и къде идват водачите — 45 сек (лесно), 1 мин 45 сек (по-сложно) или 4 мин (най-сложно), избира се при водачите; пробване на водача над фугата 40 сек.',
              'Линия по линеал: 40 сек (на всяка страница, ако не са заедно на масата).',
              'Ако друг шкаф в проекта има водачи на същите места — само линиите.',
              'По 3 винта на водач: 1 мин 10 сек, 2 водача на чекмедже.',
            ]}
          />
          <Fields
            times={times}
            rows={[
              ['softCloseGrooveFirstPairMinutes', 'Канал на високите царги — първи чифт (минути)', 'За целия проект. Първите 2 по-високи царги (1 чекмедже).'],
              [
                'softCloseGrooveExtraPairMinutes',
                'Канал — всеки следващ чифт (минути)',
                `Същият проект, не на шкаф. 4 чекмеджета = ${number('softCloseGrooveFirstPairMinutes')} + 3×${number('softCloseGrooveExtraPairMinutes')} мин.`,
              ],
              [
                'drawerGuideDeepMinHeightMm',
                'Водачи — мин. височина (мм)',
                `Дълбок над ${deepMm} мм, но висок под ${number('drawerGuideDeepMinHeightMm')} мм, все още се брои за малък.`,
              ],
              ['assembleDrawerBoxMinutes', 'Сглобяване на кутията на чекмеджето (минути)'],
              ['attachDrawerBackMinutes', 'Слагане на гръб на чекмеджето (минути)'],
              ['attachDrawerRunnersMinutes', 'Слагане на водачите (минути)'],
              [
                'installDrawerFrontMinutes',
                'Слагане на чело и регулация (минути)',
                'Включва пробиване на дупки, слагане на челото и регулация на фугите. Взимането на 4 ръбчета е отделно, при вратите.',
              ],
            ]}
          />
        </div>
        <Hint className="mt-3">
          <strong>Общо време за 1 чекмедже:</strong> {formatMinutes(drawer + shown('frontEdgeTakeSmallMinutes'))}
          <span className="block mt-1">Включва 4 ръбчета на челото ({shown('frontEdgeTakeSmallMinutes')} мин).</span>
        </Hint>
      </Card>

      <Card title="Врати и чела">
        <div className={TWO}>
          <Fields
            times={times}
            rows={[
              ['frontEdgeTakeSmallMinutes', '4 ръбчета — малка врата/чело (минути)', `Взимане на 4 ръбчета. Чело и врата до ${tallMm} мм.`, '0.1'],
              ['frontEdgeTakeTallMinutes', '4 ръбчета — висока врата (минути)', `Над ${tallMm} мм. Стандартно 1 мин 30 сек.`, '0.1'],
              ['installDoorSmallMinutes', 'Панти и слагане — малка врата (минути)', 'Пробиване за панти и слагане на вратата.'],
              ['installDoorTallMinutes', 'Панти и слагане — висока врата (минути)', `Същото за врата над ${tallMm} мм.`],
              ['tallDoorRouterMinutes', 'Висока врата — фреза на канта (минути)', `Допълнително на врата, когато готовата е над ${tallMm} мм.`],
              ['tallDoorMinHeightMm', 'Висока врата — над (мм)', 'Готовата врата с кант. Оправяне на канта с фреза и по-дългите стъпки.'],
            ]}
          />
        </div>
      </Card>

      <Card title="Плъзгащи врати" intro="Горна и долна релса по веднъж на гардероб. Кант дръжки + плавно прибиране — на врата.">
        <div className={TWO}>
          <Fields
            times={times}
            rows={[
              ['installUpperTrackMinutes', 'Горна релса (минути)'],
              ['installLowerTrackMinutes', 'Долна релса (минути)'],
            ]}
          />
          <NumberField
            edits={times}
            name="installSlidingDoorHardwareMinutes"
            label="Кант дръжки и плавно прибиране (минути / врата)"
            step="0.5"
            className="sm:col-span-2"
          />
        </div>
      </Card>
    </div>
  )
}

function Steps({ title, steps }: { title: string; steps: string[] }) {
  return (
    <div className="sm:col-span-2 rounded-md border border-[var(--color-border)] p-3 text-xs">
      <p className="font-medium">{title}</p>
      <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[var(--color-muted-foreground)]">
        {steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ul>
    </div>
  )
}

/** What a small, a medium and a large cabinet is. */
function CabinetSizes({ times }: { times: Times }) {
  const example = classifyCabinetSize({ width: 600, height: 720, depth: 560 }, { ...DEFAULT_ASSEMBLY_TIME_SETTINGS, ...times.sizeLimits })
  return (
    <Card
      title="Размер на шкафа"
      intro={`Малък, среден и голям се смятат по широчина, височина и дълбочина заедно. Времената за цокъл, страници и плот ползват общия размер. ${cabinetSizeScoringHelp()}`}
    >
      <div className="space-y-4">
        <SizeAxis times={times} axis="width" title="Широчина" />
        <SizeAxis times={times} axis="height" title="Височина" />
        <SizeAxis times={times} axis="depth" title="Дълбочина" />
      </div>
      <Hint className="mt-3">
        Пример 600 × 720 × 560 мм → {formatCabinetSizeBreakdown(example)} ({example.score} т.)
      </Hint>
    </Card>
  )
}

function SizeAxis({ times, axis, title }: { times: Times; axis: Axis; title: string }) {
  const small = times.number(`${axis}SmallMaxMm`)
  const medium = times.number(`${axis}MediumMaxMm`)
  return (
    <div>
      <h4 className="mb-2 text-sm font-medium">{title}</h4>
      <div className={TWO}>
        <Fields
          times={times}
          rows={[
            [`${axis}SmallMaxMm`, 'Малък до (мм)'],
            [`${axis}MediumMaxMm`, 'Среден до (мм)'],
          ]}
        />
      </div>
      <Hint className="mt-1">{cabinetSizeAxisDefinitionText(small, medium)}</Hint>
      {medium <= small && <p className="mt-1 text-xs text-red-600">Средният трябва да е над малкия. При запис ще стане {small + 1} мм.</p>}
    </div>
  )
}
