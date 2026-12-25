import { Button } from '@/components/ui/button'
import { MIRROR_HALO_LABEL, type MirrorHalo } from '@/lib/cabinets/mirror'

/** No LED strip, or one with this light. */
export function LedTone({ tone, onPick }: { tone: MirrorHalo | null; onPick: (tone: MirrorHalo | null) => void }) {
  return (
    <div className="mt-1 flex flex-wrap gap-2" role="group" aria-label="Лед осветление">
      {([null, 'warm', 'neutral', 'cool'] as const).map((item) => (
        <Button key={item ?? 'none'} type="button" size="sm" variant={tone === item ? 'default' : 'outline'} aria-pressed={tone === item} onClick={() => tone !== item && onPick(item)}>
          {item ? MIRROR_HALO_LABEL[item] : 'Без'}
        </Button>
      ))}
    </div>
  )
}
