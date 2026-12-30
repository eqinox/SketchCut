import { PickButton } from '@/components/ui/choice'
import { Hint } from '@/components/ui/texts'
import { type DoorHinges, type HingeSide, usualHingeSide } from '@/lib/cabinets/door-hinges'
import { SlidingDetails } from '@/components/cabinet-dialog/parts/FormSection'

/** The door's number, drawn like the tag on the door in 3D. */
export function DoorNumberBadge({ n }: { n: number }) {
  return (
    <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#1d4ed8] px-1 text-[11px] font-bold leading-none text-white">
      {n}
    </span>
  )
}

/**
 * Which way each hinged door opens: hinges on the left (it opens to the left, the handle is on the
 * right) or on the right. A door not set keeps the usual side.
 */
export function DoorHingeFields({
  doors,
  hinges,
  onChange,
}: {
  doors: { id: string; label: string }[]
  hinges: DoorHinges
  onChange: (next: DoorHinges) => void
}) {
  if (doors.length === 0) return null
  const usual = (id: string): HingeSide => {
    const match = /^(.*)-(\d+)$/.exec(id)
    if (!match) return 'left'
    const prefix = `${match[1]}-`
    const count = doors.filter((door) => door.id.startsWith(prefix) && /^\d+$/.test(door.id.slice(prefix.length))).length
    return usualHingeSide(Number(match[2]), count, id.startsWith('door-span-'))
  }
  const choose = (id: string, side: HingeSide) => {
    const next = { ...hinges }
    if (side === usual(id)) delete next[id]
    else next[id] = side
    onChange(next)
  }
  return (
    <SlidingDetails title="Накъде се отваря вратата">
      <Hint className="mt-1">
        Пантите са от едната страна, дръжката е от другата. „Панти отляво“: вратата се отваря наляво, дръжката е вдясно.
      </Hint>
      <div className="mt-2 flex flex-col gap-1.5">
        {doors.map((door, index) => {
          const side = hinges[door.id] ?? usual(door.id)
          return (
            <div key={door.id} className="flex flex-wrap items-center gap-2 text-sm" title={door.label}>
              <DoorNumberBadge n={index + 1} />
              {(['left', 'right'] as const).map((option) => (
                <PickButton key={option} picked={side === option} onClick={() => choose(door.id, option)}>
                  {option === 'left' ? 'Панти отляво' : 'Панти отдясно'}
                </PickButton>
              ))}
            </div>
          )
        })}
      </div>
    </SlidingDetails>
  )
}
