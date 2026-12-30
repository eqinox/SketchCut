import { useMemo } from 'react'
import { ButtonChoice } from '@/components/ui/choice'
import { Hint } from '@/components/ui/texts'
import { DRAWER_MEASURE_LABELS, DRAWER_MEASURE_SECONDS } from '@/lib/assembly-time'
import {
  eligibleSlideLengths, formatEur, isSoftCloseSlide, SLIDE_KIND_LABEL, SLIDE_REAR_CLEARANCE_MM, type SlideKind,
  slideUnitPriceEur, uniqueDrawerBoxes,
} from '@/lib/cabinets'
import { paramsWithSpanHinges } from '@/lib/cabinets/compose'
import { formatMm } from '@/lib/utils'
import { combineHint } from '@/components/cabinet-dialog/logic/hints'
import type { CabinetForm } from '@/components/cabinet-dialog/logic/use-cabinet-form'
import { FormSection } from '@/components/cabinet-dialog/parts/FormSection'

/** Doors and drawer fronts cut from one board, so that the pattern goes on. */
export function CuttingSection({ form }: { form: CabinetForm }) {
  const {
    showCombineFronts, cutFromOneBoard, setCutFromOneBoard, innerDrawerFronts, innerDoors, hasSplit, doorSpan,
    doorCount, adjacentCombine,
  } = form
  if (!showCombineFronts) return null
  return (
    <FormSection defaultOpen={false} title="Рязане" summary={cutFromOneBoard ? 'От една плоча' : 'Отделно'}>
      <ButtonChoice
        className="mt-1 gap-2"
        label="Рязане"
        value={cutFromOneBoard}
        options={[
          [true, 'От една плоча'],
          [false, 'Отделно'],
        ]}
        onPick={setCutFromOneBoard}
      />
      <Hint className="mt-1">
        {combineHint(
          innerDrawerFronts !== innerDoors ? 0 : !hasSplit || doorSpan === 'full' ? doorCount : 0,
          cutFromOneBoard,
          adjacentCombine,
        )}
      </Hint>
    </FormSection>
  )
}

/** Панти. */
export function HingesSection({ form }: { form: CabinetForm }) {
  const { editing, projectCabinets, counts, spanHingeLines, hingeKind, settings, setHingeKind } = form
  // The main cabinet of a combination carries the doors over both boxes, even opened on its own.
  const carriesSpanDoors = useMemo(
    () => !!editing && Array.isArray(paramsWithSpanHinges(editing, projectCabinets).spanDoorHingeLines),
    [editing, projectCabinets],
  )
  if (counts.doorCount === 0 && spanHingeLines.length === 0 && !carriesSpanDoors) return null
  return (
    <FormSection
      defaultOpen={false}
      title="Панти"
      summary={
        hingeKind === 'soft'
          ? 'Плавно прибиране'
          : hingeKind === 'normal'
            ? 'Нормални'
            : `Както в Настройки: ${settings.hardware.useNormalHinge ? 'нормални' : 'плавно прибиране'}`
      }
    >
      <ButtonChoice
        className="mt-1 gap-2"
        label="Панти"
        value={hingeKind}
        options={[
          ['', `Както в Настройки (${settings.hardware.useNormalHinge ? 'нормални' : 'плавно'})`],
          ['soft', 'Плавно прибиране'],
          ['normal', 'Нормални'],
        ]}
        onPick={setHingeKind}
      />
      <Hint className="mt-1">
        Само за този шкаф (и общите врати, ако е главният в комбинация). Цената на пантата е от Настройки.
        С плавно прибиране вратата в 3D довлиза меко, нормалната затваря направо.
      </Hint>
    </FormSection>
  )
}

const SLIDE_NAMES: Record<SlideKind, string> = { roller: 'Ролкови', 'soft-full': 'Плавно пълно', 'soft-partial': 'Плавно частично' }
const MEASURE_NAMES = { easy: 'Лесно', medium: 'По-сложно', hard: 'Най-сложно' }
const shortTime = (seconds: number) =>
  seconds < 60 ? `${seconds} сек` : `${Math.floor(seconds / 60)} мин${seconds % 60 ? ` ${seconds % 60} сек` : ''}`

/** Водачи. */
export function SlidesSection({ form }: { form: CabinetForm }) {
  const {
    counts, slideKind, drawerMeasureLevel, setDrawerMeasureLevel, setSlideKind, slideDepth, slideLength,
    setSlideLength, params, settings, isSlidingCabinet, slidePanelD, slideOverlayMm, layout,
  } = form
  if (counts.drawerCount === 0) return null
  return (
    <FormSection defaultOpen={false}
      title="Водачи"
      summary={`${SLIDE_NAMES[slideKind]} · мерене ${DRAWER_MEASURE_LABELS[drawerMeasureLevel]}`}
    >
      <Hint>
        Мерене на челото и фугата и къде идват водачите — на чекмедже, само първия път
      </Hint>
      <ButtonChoice
        className="mt-1 mb-3 gap-2"
        label="Мерене"
        value={drawerMeasureLevel}
        options={(['easy', 'medium', 'hard'] as const).map((level) => [level, `${MEASURE_NAMES[level]} · ${shortTime(DRAWER_MEASURE_SECONDS[level])}`])}
        onPick={setDrawerMeasureLevel}
      />
      <ButtonChoice
        className="mt-1 gap-2"
        label="Водачи"
        value={slideKind}
        options={(['roller', 'soft-full', 'soft-partial'] as const).map((kind) => [kind, SLIDE_NAMES[kind]])}
        onPick={(kind) => {
          setSlideKind(kind)
          const next = eligibleSlideLengths(slideDepth, kind)
          if (!next.includes(slideLength)) setSlideLength(next[next.length - 1] ?? next[0])
        }}
      />
      <Hint className="mt-2">Дължина</Hint>
      <ButtonChoice
        className="mt-1 gap-2"
        label="Дължина"
        value={(params as { slideLength: number }).slideLength}
        options={eligibleSlideLengths(slideDepth, slideKind).map((length) => [length, length])}
        onPick={setSlideLength}
      />
      <Hint className="mt-1">
        {(() => {
          const fit = params as {
            slideKind: SlideKind
            slideLength: number
            drawerFrontHeights: number[]
            width: number
            thickness: number
          }
          return (
            <>
              {SLIDE_KIND_LABEL[fit.slideKind]} · {fit.slideLength} мм ·{' '}
              {counts.drawerCount} чифт ×{' '}
              {formatEur(slideUnitPriceEur(fit.slideKind, fit.slideLength, settings.hardware))} ={' '}
              <strong>
                {formatEur(
                  slideUnitPriceEur(fit.slideKind, fit.slideLength, settings.hardware) * counts.drawerCount,
                )}
              </strong>
              {eligibleSlideLengths(slideDepth, fit.slideKind).length === 0
                ? ' · няма водач, който да влезе в тази дълбочина'
                : isSlidingCabinet
                  ? ` · влиза до ${formatMm(slideDepth)} мм (вътрешна страница ${formatMm(slidePanelD)} − ${SLIDE_REAR_CLEARANCE_MM} мм луфт${slideOverlayMm > 0 ? ` − ${formatMm(slideOverlayMm)} мм външно чело` : ''})`
                  : ` · влиза в корпус ${formatMm(slideDepth)} мм`}
              {fit.slideKind === 'roller'
                ? ' · 3 винтчета 3.5×16 на водач'
                : ' · 3 винтчета 3.5×16 + 4 за перките на водач'}
            </>
          )
        })()}
      </Hint>
      {(() => {
        const fit = params as {
          slideKind: SlideKind
          slideLength: number
          width: number
          thickness: number
        }
        const boxes = uniqueDrawerBoxes(layout, {
          width: fit.width,
          thickness: fit.thickness,
          slideLength: fit.slideLength,
          slideKind: fit.slideKind,
        })
        const many = boxes.length > 1 || boxes.some((b) => b.count > 1)
        return boxes.map((view) => {
          const { box } = view
          const zone =
            view.label && view.label !== 'Цял шкаф' && view.label !== 'Шкаф'
              ? ` · ${view.label}`
              : ''
          return (
            <p
              key={`${view.frontHeight}-${Math.round(box.drawerOuterW)}-${view.label}`}
              className="mt-1 text-xs text-[var(--color-muted-foreground)]"
            >
              Царги{many ? ` ${view.frontHeight} мм` : ''}{zone}: вътрешни {formatMm(box.inner.width)}×{formatMm(box.inner.height)} мм (2 бр.) · външни{' '}
              {formatMm(box.outer.width)}×{formatMm(box.outer.height)} мм (2 бр.) · кутия {formatMm(box.drawerOuterW)} мм
              {isSoftCloseSlide(fit.slideKind) ? ' · 5 мм луфт от страна' : ' · 12.5 мм луфт от страна'}
            </p>
          )
        })
      })()}
    </FormSection>
  )
}
