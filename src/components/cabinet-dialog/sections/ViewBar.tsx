import { Checkbox } from '@/components/ui/checkbox'
import { Hint } from '@/components/ui/texts'
import {
  DIM_FONT_SCALE_MAX, DIM_FONT_SCALE_MIN, layoutSlidingDoors, parseDimFontScale, threeDoorSlidingEdges,
} from '@/lib/cabinets'
import { EDGE_BAND_COLORS } from '@/lib/cabinets/edge-bands'
import {
  doorPullPlace, parsePullPlace, parsePullSku, PULL_CHOICES, pullName, pullPlaceChoices,
} from '@/lib/cabinets/pulls'
import { formatMm } from '@/lib/utils'
import type { CabinetForm } from '@/components/cabinet-dialog/logic/use-cabinet-form'
import { CopyForClaude } from '@/components/cabinet-dialog/parts/CopyForClaude'

/** Above the picture: how it is drawn and what is written on it, the handles and where they are. */
export function ViewBar({ form }: { form: CabinetForm }) {
  const {
    counts, bottles, isSlidingCabinet, includeHandles, handleSku, typeId, pullPlace, drawStyle, assemblyFilm,
    withRoom, setAssemblyFilm, setDrawStyle, changeWithRoom, setHandleSku, setIncludeHandles, setHandleOverrides,
    setPullPlace, doorView, setDoorView, setShowFronts, showDoorNumbers, setShowDoorNumbers, showEdgeBands,
    setShowEdgeBands, showDimLines, setShowDimLines, showOpeningDims, setShowOpeningDims, dimFontScale,
    setDimFontScale, showOpeningNames, setShowOpeningNames, showPageNames, setShowPageNames, showShelfNames, setShowShelfNames, showFronts, doorCount, nsMeasure, params, layout, slidingDoorCount, slidingEdges,
  } = form
  // The bottle rack's front has its one place; a door that slides has no such handle.
  const placeNow =
    counts.doorCount > 0 && !bottles && !isSlidingCabinet && includeHandles && handleSku !== 'none'
      ? doorPullPlace(typeId, { pullPlace })?.place
      : undefined
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="flex items-center gap-2 text-sm">
          Изглед
          <select
            className="h-8 rounded-md border border-[var(--color-border)] bg-transparent px-2"
            value={drawStyle === 'model' ? (assemblyFilm ? 'assembly' : withRoom ? 'room' : 'model') : drawStyle}
            aria-label="Изглед"
            onChange={(e) => {
              const next = e.target.value
              setAssemblyFilm(next === 'assembly')
              if (next === 'assembly') {
                setDrawStyle('model')
                return
              }
              if (next === 'room' || next === 'model') {
                setDrawStyle('model')
                changeWithRoom(next === 'room')
                return
              }
              setDrawStyle(next === 'color' ? 'color' : 'line')
            }}
          >
            <option value="room">3D в стаята</option>
            <option value="model">3D само шкафа</option>
            <option value="assembly">Сглобяване (анимация)</option>
            <option value="color">Цветен</option>
            <option value="line">Чертеж</option>
          </select>
        </label>
        <CopyForClaude form={form} />
        <label className="flex items-center gap-2 text-sm">
          Дръжка
          <select
            className="h-8 rounded-md border border-[var(--color-border)] bg-transparent px-2"
            value={!includeHandles || handleSku === 'none' ? 'none' : handleSku}
            aria-label="Дръжка"
            onChange={(event) => {
              const sku = parsePullSku(event.target.value)
              setHandleSku(sku)
              setIncludeHandles(sku !== 'none')
              setHandleOverrides({})
            }}
          >
            {PULL_CHOICES.map((choice) => (
              <option key={choice.sku} value={choice.sku}>
                {choice.name}
              </option>
            ))}
            {handleSku.startsWith('by-') && <option value={handleSku}>{pullName(handleSku)}</option>}
          </select>
        </label>
        {placeNow && (
          <label className="flex items-center gap-2 text-sm">
            Място
            <select
              className="h-8 rounded-md border border-[var(--color-border)] bg-transparent px-2"
              value={placeNow}
              aria-label="Място на дръжката"
              onChange={(event) => setPullPlace(parsePullPlace(event.target.value))}
            >
              {pullPlaceChoices(typeId).map((choice) => (
                <option key={choice.place} value={choice.place}>
                  {choice.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="flex items-center gap-2 text-sm">
          Врати
          <select
            className="h-8 rounded-md border border-[var(--color-border)] bg-transparent px-2"
            value={doorView}
            onChange={(e) => {
              const next = e.target.value === 'open' || e.target.value === 'closed' ? e.target.value : 'hidden'
              setDoorView(next)
              setShowFronts(next !== 'hidden')
            }}
          >
            <option value="hidden">Скрити</option>
            <option value="closed">Затворени</option>
            <option value="open">Отворени</option>
          </select>
        </label>
        {layout.zones.length > 1 && (
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <Checkbox checked={showOpeningNames} onCheckedChange={(c) => setShowOpeningNames(c === true)} />
            Имена на страните
          </label>
        )}
        {layout.partitions.length + layout.partialPartitions.length > 0 && (
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <Checkbox checked={showPageNames} onCheckedChange={(c) => setShowPageNames(c === true)} />
            Имена на страниците
          </label>
        )}
        {layout.shelves.length > 0 && (
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <Checkbox checked={showShelfNames} onCheckedChange={(c) => setShowShelfNames(c === true)} />
            Имена на рафтовете
          </label>
        )}
        {drawStyle === 'model' && (
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <Checkbox checked={showDoorNumbers} onCheckedChange={(c) => setShowDoorNumbers(c === true)} />
            Номера
          </label>
        )}
        {drawStyle === 'model' && (
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <Checkbox checked={showEdgeBands} onCheckedChange={(c) => setShowEdgeBands(c === true)} />
            Кант
          </label>
        )}
        {drawStyle === 'model' && showEdgeBands && (
          <Hint className="w-full">
            <span className="font-semibold" style={{ color: EDGE_BAND_COLORS.mm2 }}>
              ■ червено
            </span>{' '}
            — кант 2 мм ·{' '}
            <span className="font-semibold" style={{ color: EDGE_BAND_COLORS.mm05 }}>
              ■ синьо
            </span>{' '}
            — кант 0,5 мм. Без цвят: без кант.
          </Hint>
        )}
        {drawStyle === 'line' && (
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <Checkbox
              checked={showDimLines}
              onCheckedChange={(c) => setShowDimLines(c === true)}
            />
            Оразмерителни линии
          </label>
        )}
        {drawStyle !== 'color' && (
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <Checkbox
              checked={showOpeningDims}
              onCheckedChange={(c) => setShowOpeningDims(c === true)}
            />
            Оставащи размери
          </label>
        )}
      </div>
      {drawStyle === 'line' && (
        <label className="flex flex-col gap-1.5 text-sm">
          <span className="flex items-center justify-between">
            <span>Шрифт на размерите</span>
            <span className="tabular-nums text-[var(--color-muted-foreground)]">
              {Math.round(dimFontScale * 100)}%
            </span>
          </span>
          <input
            type="range"
            min={DIM_FONT_SCALE_MIN * 100}
            max={DIM_FONT_SCALE_MAX * 100}
            step={5}
            value={Math.round(dimFontScale * 100)}
            onChange={(e) => setDimFontScale(parseDimFontScale(Number(e.target.value) / 100))}
            className="h-2 w-full cursor-pointer accent-[var(--color-primary)]"
            aria-label="Шрифт на размерите по чертежа"
          />
        </label>
      )}
      {showFronts && isSlidingCabinet && doorCount === 2 && nsMeasure && (
        <div className="rounded-md border border-[var(--color-border)] px-3 py-2 text-xs">
          <p className="font-medium">Размери на вратите</p>
          <ul className="mt-1 space-y-1">
            {layoutSlidingDoors({
              innerW: nsMeasure.innerW,
              innerH: nsMeasure.innerH,
              thickness: params.thickness,
              partitions: layout.partitions,
              edges: slidingDoorCount === 3 ? threeDoorSlidingEdges() : slidingEdges,
            }).map((leaf) => (
              <li key={leaf.index}>
                <span className="font-medium">{leaf.name}:</span>{' '}
                с кант дръжка {formatMm(leaf.gabaritW)} × {formatMm(leaf.gabaritH)} мм
                {' · '}
                без профилите {formatMm(leaf.cutW)} × {formatMm(leaf.cutH)} мм
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  )
}
