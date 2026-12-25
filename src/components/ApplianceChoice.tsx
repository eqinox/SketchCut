import { Button } from '@/components/ui/button'
import { APPLIANCES, appliancePlaces, withAppliance, type ApplianceKind } from '@/lib/cabinets/appliances'
import { formatMm } from '@/lib/utils'

/** Which of the client's appliances stands in each place of a cabinet that can hold one. */
export function ApplianceChoice({
  typeId,
  params,
  onChange,
}: {
  typeId: string
  params: Record<string, unknown>
  onChange: (appliances: Record<string, ApplianceKind>) => void
}) {
  const places = appliancePlaces(typeId, params).filter((place) => place.kinds.length > 0 || place.wanted)
  if (places.length === 0) return null
  return (
    <div className="flex w-full flex-wrap gap-3">
      {places.map((place) => (
        <div key={place.id}>
          <p className="text-sm">
            {places.length > 1 ? `${place.label}, ` : 'Място '}
            <span className="tabular-nums">
              {formatMm(place.w)} × {formatMm(place.h)}
            </span>
          </p>
          <div className="mt-1 flex flex-wrap gap-1">
            {[null, ...place.kinds].map((kind) => {
              const on = (place.kind ?? null) === kind
              return (
                <Button
                  key={kind ?? 'none'}
                  type="button"
                  size="sm"
                  variant={on ? 'default' : 'outline'}
                  aria-pressed={on}
                  onClick={() => (!on || (place.wanted && !place.kind)) && onChange(withAppliance(params.appliances, place.id, kind))}
                >
                  {kind ? APPLIANCES[kind].name : 'Празно'}
                </Button>
              )
            })}
          </div>
          {place.wanted && !place.kind && (
            <p className="mt-1 text-xs text-amber-700">{APPLIANCES[place.wanted].name} вече не влиза: мястото е малко.</p>
          )}
        </div>
      ))}
    </div>
  )
}
