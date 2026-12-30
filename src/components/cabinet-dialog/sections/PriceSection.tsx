import { useMemo } from 'react'
import { PriceBreakdownView } from '@/components/PriceBreakdown'
import { estimateFromPanels, explainCabinetPrice, formatArea, formatEur, isBuyoutDoorPanel } from '@/lib/cabinets'
import { mergeSamePanels } from '@/lib/cabinets/merge-panels'
import { cn, formatMeters, formatMm } from '@/lib/utils'
import type { CabinetForm } from '@/components/cabinet-dialog/logic/use-cabinet-form'

/** The parts, the hardware and how the price is made. */
export function PriceSection({ form }: { form: CabinetForm }) {
  const { result, dailyRateEur, sheets, settings, finishFor } = form
  const estimate = result ? estimateFromPanels(result.panels) : null
  // The list under the drawings: the same piece from two drawer columns is one row, with both counts.
  const listedPanels = useMemo(() => (result ? mergeSamePanels(result.panels) : []), [result])
  const breakdown = result
    ? explainCabinetPrice({
      panels: result.panels,
      hardware: result.hardware,
      assemblyMinutes: result.labor.assemblyMinutes,
      assemblySteps: result.labor.assemblySteps,
      dailyRateEur,
      sheets,
      settings: settings.hardware,
    })
    : null
  if (!result || !estimate) return null
  return (
    <div className="space-y-3">
      <div className="overflow-x-auto rounded-md border border-[var(--color-border)]">
        <table className="w-full border-separate border-spacing-0 text-sm">
          <thead>
            <tr className="text-left text-xs text-[var(--color-muted-foreground)]">
              <th className="border-b border-[var(--color-border)] px-3 py-2">Детайл</th>
              <th className="border-b border-[var(--color-border)] px-3 py-2">Размер</th>
              <th className="border-b border-[var(--color-border)] px-3 py-2">Бр.</th>
              <th className="border-b border-[var(--color-border)] px-3 py-2">Кант</th>
            </tr>
          </thead>
          <tbody>
            {listedPanels.map((panel, idx) => {
              const isRed = panel.highlightColor === 'red'
              const isOrder = isBuyoutDoorPanel(panel)
              const prevRed = idx > 0 && listedPanels[idx - 1]!.highlightColor === 'red'
              const nextRed = idx < listedPanels.length - 1 && listedPanels[idx + 1]!.highlightColor === 'red'
              const isGroupStart = isRed && !prevRed
              const isGroupEnd = isRed && !nextRed
              const groupEdge = (side: 'first' | 'mid' | 'last') =>
                cn(
                  !isRed && !isOrder && 'border-b border-[var(--color-border)]/50',
                  isRed && '!border-red-500',
                  isOrder && '!border-amber-500',
                  isRed && side === 'first' && 'border-l-2',
                  isRed && side === 'last' && 'border-r-2',
                  isOrder && side === 'first' && 'border-l-2',
                  isOrder && side === 'last' && 'border-r-2',
                  isGroupStart && 'border-t-2',
                  isGroupEnd && 'border-b-2',
                  isOrder && side === 'first' && 'border-t-2',
                  isOrder && side === 'last' && 'border-b-2',
                )
              return (
                <tr
                  key={`${panel.role}-${idx}`}
                  className={cn(isRed && 'text-red-400', isOrder && 'text-amber-600')}
                >
                  <td className={cn('px-3 py-2 font-medium', groupEdge('first'))}>
                    {panel.name}
                    {panel.finishId
                      ? ` · ${finishFor(panel.finishId)?.name ?? ''}`
                      : ''}
                  </td>
                  <td className={cn('px-3 py-2 tabular-nums', groupEdge('mid'))}>
                    {formatMm(panel.width)} × {formatMm(panel.height)} мм
                  </td>
                  <td className={cn('px-3 py-2', groupEdge('mid'))}>
                    {panel.quantity}
                  </td>
                  <td className={cn(
                    'px-3 py-2 text-xs',
                    isRed ? 'text-red-400/70' : isOrder ? 'text-amber-700/80' : 'text-[var(--color-muted-foreground)]',
                    groupEdge('last'),
                  )}>
                    {panel.note}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap gap-3 rounded-md bg-[var(--color-secondary)] px-3 py-2 text-sm">
        <span>
          ПДЧ: <strong>{formatArea(estimate.chipboardAreaM2)}</strong>
        </span>
        {estimate.hardboardAreaM2 > 0 && (
          <span>
            Фазер: <strong>{formatArea(estimate.hardboardAreaM2)}</strong>
          </span>
        )}
        <span>
          Кант 2 мм: <strong>{formatMeters(estimate.edgeMm2)}</strong>
        </span>
        {estimate.edgeMm05 > 0 && (
          <span>
            Кант 0.5 мм: <strong>{formatMeters(estimate.edgeMm05)}</strong>
          </span>
        )}
        <span>
          Детайли: <strong>{estimate.partCount} бр.</strong>
        </span>
      </div>

      {result.panels.some(isBuyoutDoorPanel) && (
        <p className="text-xs text-amber-700">
          Външните врати и чела са отделени в списъка (поръчай) и не влизат в разкроя.
        </p>
      )}
      {result.hardware.length > 0 && (
        <div className="overflow-x-auto rounded-md border border-[var(--color-border)]">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[var(--color-border)] text-left text-xs text-[var(--color-muted-foreground)]">
                <th className="px-3 py-2">Фурнитура</th>
                <th className="px-3 py-2">Бр.</th>
                <th className="px-3 py-2">Цена</th>
              </tr>
            </thead>
            <tbody>
              {result.hardware.map((h, i) => (
                <tr key={`${h.id ?? h.name}-${i}`} className="border-b border-[var(--color-border)]/50">
                  <td className="px-3 py-2">
                    <span className="font-medium">{h.name}</span>
                    {h.note && (
                      <span className="ml-1 text-xs text-[var(--color-muted-foreground)]">
                        · {h.note}
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2 tabular-nums">{h.quantity}</td>
                  <td className="px-3 py-2 tabular-nums text-xs">
                    {h.unitPriceEur != null
                      ? formatEur(h.unitPriceEur * h.quantity)
                      : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {breakdown && <PriceBreakdownView breakdown={breakdown} />}

      <ul className="list-inside list-disc text-xs text-[var(--color-muted-foreground)]">
        {result.notes.map((n, i) => (
          <li key={`${i}:${n}`}>{n}</li>
        ))}
      </ul>
    </div>
  )
}
