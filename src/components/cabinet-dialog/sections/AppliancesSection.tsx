import { useMemo } from 'react'
import { ApplianceChoice } from '@/components/ApplianceChoice'
import { Hint } from '@/components/ui/texts'
import { appliancePlaces, APPLIANCES } from '@/lib/cabinets/appliances'
import type { CabinetForm } from '@/components/cabinet-dialog/logic/use-cabinet-form'
import { FormSection } from '@/components/cabinet-dialog/parts/FormSection'

/** Which built-in appliance is in which opening. */
export function AppliancesSection({ form }: { form: CabinetForm }) {
  const { typeId, params, setAppliances } = form
  const places = useMemo(() => appliancePlaces(typeId, params).filter((place) => place.kinds.length > 0 || place.wanted), [typeId, params])
  if (places.length === 0) return null
  return (
    <FormSection defaultOpen={false} title="Уреди" summary={places.flatMap((place) => (place.kind ? [APPLIANCES[place.kind].name] : [])).join(', ') || 'Без'}>
      <ApplianceChoice typeId={typeId} params={params} onChange={setAppliances} />
      <Hint className="mt-2">Уредите ги купува клиентът и не са в цената. Смята се само слагането.</Hint>
    </FormSection>
  )
}
