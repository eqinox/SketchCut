import { ButtonChoice } from '@/components/ui/choice'
import { MIRROR_HALO_LABEL, type MirrorHalo } from '@/lib/cabinets/mirror'

const TONES = ([null, 'warm', 'neutral', 'cool'] as const).map((tone) => [tone, tone ? MIRROR_HALO_LABEL[tone] : 'Без'] as const)

/** No LED strip, or one with this light. */
export function LedTone({ tone, onPick }: { tone: MirrorHalo | null; onPick: (tone: MirrorHalo | null) => void }) {
  return <ButtonChoice className="mt-1 gap-2" label="Лед осветление" value={tone} options={TONES} onPick={onPick} />
}
