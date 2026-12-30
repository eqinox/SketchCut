import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { Hint } from '@/components/ui/texts'
import { BOTTLE_CABINET_WIDTH_MM, SLIDING_PARTITION_SETBACK_MM } from '@/lib/cabinets'
import { cn, formatMm } from '@/lib/utils'
import { bedHint } from '@/components/cabinet-dialog/logic/hints'
import type { CabinetForm } from '@/components/cabinet-dialog/logic/use-cabinet-form'
import { BedOptions } from '@/components/cabinet-dialog/parts/BedOptions'
import { NumField } from '@/components/cabinet-dialog/parts/NumField'

const DEPTH_MODES = [
  ['without-door', 'depth-without-door', 'Без вратата'],
  ['with-door', 'depth-with-door', 'Заедно с вратата'],
  ['no-doors', 'cabinet-without-doors', 'Шкафът е без врати'],
] as const

/** The outer sizes, and what of them the doors take. */
export function SizeSection({ form }: { form: CabinetForm }) {
  const {
    typeId, bedMattressLength, setBedMattressLength, bedMattressWidth, setBedMattressWidth, bedSideHeight,
    setBedSideHeight, thickness, setThickness, bedLift, setBedLift, bedLiftDampers, setBedLiftDampers, bedHeadboard,
    setBedHeadboard, bedHeadboardHeight, setBedHeadboardHeight, bottles, width, setWidth, height, setHeight, depth,
    setDepth, slidingLocksDepth, depthMode, setDepthMode, alignShelfInset, doorStyle, setDoorCount, setDoorSpan,
    setPendingAdd, clearZoneDoors, nsMeasure, params,
  } = form
  const pickDepthMode = (mode: typeof depthMode) => {
    if (slidingLocksDepth) return
    setDepthMode(mode)
    alignShelfInset(mode !== 'no-doors' && (typeId === 'wardrobe' || (typeId === 'section' && doorStyle === 'sliding')))
    if (mode !== 'no-doors') return
    setDoorCount(0)
    setDoorSpan('full')
    setPendingAdd(null)
    clearZoneDoors()
  }
  return (
    <>
      {typeId === 'bed' ? (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <NumField id="bed-len" label="Матрак дължина" value={bedMattressLength} onChange={setBedMattressLength} />
            <NumField id="bed-wid" label="Матрак широчина" value={bedMattressWidth} onChange={setBedMattressWidth} />
            <NumField id="bed-side" label="Височина на страниците" value={bedSideHeight} onChange={setBedSideHeight} />
            <NumField id="cab-t" label="Плоскост" value={thickness} onChange={setThickness} />
          </div>
          <BedOptions
            lift={bedLift}
            onLift={setBedLift}
            dampers={bedLiftDampers}
            onDampers={setBedLiftDampers}
            headboard={bedHeadboard}
            onHeadboard={setBedHeadboard}
            headHeight={bedHeadboardHeight}
            onHeadHeight={setBedHeadboardHeight}
            hint={bedHint(bedMattressLength, bedMattressWidth, bedSideHeight, thickness, bedHeadboard, bedHeadboardHeight)}
          />
        </>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <NumField id="cab-w" label="Ширина" value={bottles ? String(BOTTLE_CABINET_WIDTH_MM) : width} onChange={bottles ? () => undefined : setWidth} />
          <NumField id="cab-h" label={typeId === 'kitchen-base' ? 'Височина корпус' : 'Височина'} value={height} onChange={setHeight} />
          <NumField id="cab-d" label="Дълбочина" value={depth} onChange={setDepth} />
          <NumField id="cab-t" label="Плоскост" value={thickness} onChange={setThickness} />
        </div>
      )}
      {typeId !== 'bed' && (
        <>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded border p-2">
            <span className="text-sm font-medium">Дълбочината е:</span>
            {DEPTH_MODES.map(([mode, id, label]) => (
              <div key={mode} className="flex items-center gap-2">
                <Checkbox
                  id={id}
                  checked={mode === (slidingLocksDepth ? 'with-door' : depthMode)}
                  disabled={slidingLocksDepth}
                  onCheckedChange={(checked) => checked && pickDepthMode(mode)}
                />
                <Label htmlFor={id} className={cn('text-sm font-normal', slidingLocksDepth ? 'opacity-50' : 'cursor-pointer')}>
                  {label}
                </Label>
              </div>
            ))}
          </div>
          <Hint>
            {slidingLocksDepth && nsMeasure
              ? `Плъзгащи врати: ${formatMm(params.depth)} мм е заедно с механизма. Вътрешните страници са ${formatMm(nsMeasure.partitionD)} мм и почват ${SLIDING_PARTITION_SETBACK_MM} мм навътре.`
              : depthMode === 'no-doors'
                ? nsMeasure && nsMeasure.frontOverhang > 0
                  ? `Шкафът е без врати. Наложеното чело държи страниците на ${formatMm(nsMeasure.sideD)} мм.`
                  : `Шкафът е без врати. Страниците са ${formatMm(nsMeasure?.sideD ?? params.depth)} мм — пълната дълбочина.`
                : depthMode === 'with-door'
                  ? nsMeasure && !nsMeasure.sliding
                    ? `Заедно с вратата: страниците са ${formatMm(nsMeasure.sideD)} мм, с ${formatMm(nsMeasure.frontOverhang)} мм по-плитки.`
                    : `Заедно с вратата: корпусът е ${formatMm(Math.max(params.thickness, params.depth - params.thickness - 2))} мм.`
                  : nsMeasure && nsMeasure.frontOverhang > 0
                    ? `Без вратата в размера, но има наложено чело: страниците са ${formatMm(nsMeasure.sideD)} мм.`
                    : 'Без вратата: въведената дълбочина е на корпуса.'}
          </Hint>
        </>
      )}
    </>
  )
}
