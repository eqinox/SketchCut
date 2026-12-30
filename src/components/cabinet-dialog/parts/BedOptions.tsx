import { PickButton } from '@/components/ui/choice'
import { Hint } from '@/components/ui/texts'
import { NumField } from '@/components/cabinet-dialog/parts/NumField'

export function BedOptions({
  lift,
  onLift,
  dampers,
  onDampers,
  headboard,
  onHeadboard,
  headHeight,
  onHeadHeight,
  hint,
}: {
  lift: boolean
  onLift: (next: boolean) => void
  dampers: boolean
  onDampers: (next: boolean) => void
  headboard: boolean
  onHeadboard: (next: boolean) => void
  headHeight: string
  onHeadHeight: (next: string) => void
  hint: string
}) {
  return (
    <div className="rounded border p-2">
      <div className="flex flex-wrap gap-2">
        <PickButton picked={lift} onClick={() => onLift(!lift)}>
          Механизъм за повдигане
        </PickButton>
        {lift && (
          <PickButton picked={dampers} onClick={() => onDampers(!dampers)}>
            С амортисьори
          </PickButton>
        )}
        <PickButton picked={headboard} onClick={() => onHeadboard(!headboard)}>
          Табла
        </PickButton>
      </div>
      {headboard && (
        <div className="mt-2 max-w-xs">
          <NumField id="bed-head" label="Височина на таблата" value={headHeight} onChange={onHeadHeight} />
        </div>
      )}
      <Hint className="mt-1">{hint}</Hint>
    </div>
  )
}
