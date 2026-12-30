import { useState } from 'react'
import { DraftNumber } from '@/components/DraftNumber'
import { ButtonChoice, PickButton } from '@/components/ui/choice'
import { Hint } from '@/components/ui/texts'
import { TickRow } from '@/components/ui/tick-row'
import { formatEur } from '@/lib/cabinets'
import { mirrorFillsWidth } from '@/lib/cabinets/door-hinges'
import {
  MIRROR_FIT_MINUTES, MIRROR_HALO_LABEL, mirrorGlass, type MirrorHalo, type MirrorMode, mirrorQuote, type MirrorSpec,
} from '@/lib/cabinets/mirror'
import { formatMm } from '@/lib/utils'
import { SlidingDetails } from '@/components/cabinet-dialog/parts/FormSection'

/** The sizes that are typed for each way of placing the glass. */
const GAPS = {
  rise: [
    ['riseMm', 'Височина'],
    ['left', 'Отляво'],
    ['right', 'Отдясно'],
    ['bottom', 'Отдолу'],
  ],
  inset: [
    ['left', 'Отляво'],
    ['right', 'Отдясно'],
    ['top', 'Отгоре'],
    ['bottom', 'Отдолу'],
  ],
} as const

export function MirrorFields({
  id,
  spec,
  onChange,
  wholeLabel,
  sample,
  doors,
  perM2,
  edgePerM,
  allowHalo = false,
  startGaps,
  bottomHint,
}: {
  id: string
  spec: MirrorSpec
  onChange: (next: MirrorSpec) => void
  wholeLabel: string
  sample: { width: number; height: number; quantity: number } | null
  /** When there is more than one door, the glass is chosen per door. */
  doors?: { id: string; label: string; width: number; height: number }[]
  perM2: number
  edgePerM: number
  /** The glass may be lit from behind (the vanity mirror board). */
  allowHalo?: boolean
  /** Gaps a new mirror starts with (the vanity), instead of covering the whole panel. */
  startGaps?: { left: number; right: number; top: number; bottom: number }
  /** Says what "Отдолу" is measured from. */
  bottomHint?: string
}) {
  const set = (patch: Partial<MirrorSpec>) => onChange({ ...spec, ...patch })
  const [justOn, setJustOn] = useState(false)
  const turn = (enabled: boolean) => {
    setJustOn(enabled)
    if (!enabled) set({ enabled, on: undefined })
    else if (startGaps) set({ enabled, on: undefined, mode: 'inset', ...startGaps })
    else set({ enabled, on: doors && doors.length > 1 ? [] : undefined })
  }
  const toggleDoor = (door: string) => {
    const all = (doors ?? []).map((item) => item.id)
    const current = spec.on ?? all
    set({ on: all.filter((item) => (item === door ? !current.includes(item) : current.includes(item))) })
  }
  const chosenDoors = (doors ?? []).filter((door) => !spec.on || spec.on.includes(door.id))
  const priced =
    doors && doors.length > 0
      ? chosenDoors
      : sample
        ? [{ id: 'board', label: '', width: sample.width, height: sample.height }]
        : []
  const first = priced[0]
  const glass = first && spec.enabled ? mirrorGlass(first.width, first.height, spec) : null
  const quote = glass ? mirrorQuote(glass.width, glass.height, spec.polished, perM2, edgePerM) : null
  const sameSize = priced.every((door) => door.width === first?.width && door.height === first?.height)
  const modes: [MirrorMode, string][] = [
    ['full', wholeLabel],
    ['rise', 'Отдолу нагоре'],
    ['inset', 'Отстъпи'],
  ]
  return (
    <div className="mt-3 rounded-md border border-[var(--color-border)] p-3">
      <TickRow checked={spec.enabled} onChange={turn}>
        Огледало
      </TickRow>
      {spec.enabled && (
        <>
          {/* Just put on: open, to be chosen. */}
          <SlidingDetails title="Вид, място и размер" defaultOpen={justOn}>
            <TickRow className="mt-2" checked={spec.polished} onChange={(polished) => set({ polished })}>
              Полиран кант
            </TickRow>
            {allowHalo && (
              <div className="mt-2 flex flex-wrap items-center gap-3">
                <TickRow checked={!!spec.halo} onChange={(on) => set({ halo: on ? (spec.halo ?? 'warm') : undefined })}>
                  Осветление отзад (ореол)
                </TickRow>
                {spec.halo && (
                  <label className="flex items-center gap-2 text-sm">
                    Светлина
                    <select
                      aria-label="Цвят на светлината"
                      className="h-8 rounded-md border border-[var(--color-border)] bg-transparent px-2"
                      value={spec.halo}
                      onChange={(e) => set({ halo: e.target.value as MirrorHalo })}
                    >
                      {(Object.keys(MIRROR_HALO_LABEL) as MirrorHalo[]).map((tone) => (
                        <option key={tone} value={tone}>
                          {MIRROR_HALO_LABEL[tone]}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                {spec.halo && (
                  <Hint className="w-full">
                    На плоскостта се винтира втора, по-малка плоскост (4 см навътре от ръба на огледалото) и огледалото се лепи на нея. LED лентата е по канта на втората плоскост, захранването е на гърба, ключът е на десния ръб. Втората плоскост влиза в разкроя. В 3D „Покажи зад огледалото“ го прави прозрачно, за да видиш всичко отзад.
                  </Hint>
                )}
              </div>
            )}
            {doors && doors.length > 0 &&
              (mirrorFillsWidth(spec) ? (
                <Hint className="mt-2">
                  Огледалото е широко колкото вратата и до него няма място за дръжка, затова вратата с огледало е без
                  дръжка. За дръжка остави поне 40 мм отстъп отляво или отдясно.
                </Hint>
              ) : (
                <TickRow className="mt-2" checked={spec.noPull === true} onChange={(on) => set({ noPull: on || undefined })}>
                  Без дръжка на вратата с огледало
                </TickRow>
              ))}
            {doors && doors.length > 1 && (
              <div className="mt-3">
                <p className="text-sm">На коя врата?</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {doors.map((door, index) => {
                    const selected = !spec.on || spec.on.includes(door.id)
                    return (
                      <PickButton key={door.id} title={door.label} aria-label={door.label} picked={selected} onClick={() => toggleDoor(door.id)}>
                        {index + 1}
                      </PickButton>
                    )
                  })}
                  <PickButton picked={!spec.on || spec.on.length === doors.length} onClick={() => set({ on: doors.map((door) => door.id) })}>
                    {doors.length === 2 ? 'И двете' : 'Всички'}
                  </PickButton>
                </div>
              </div>
            )}
            <ButtonChoice className="mt-2 gap-2" label="Къде е стъклото" value={spec.mode} options={modes} onPick={(mode) => set({ mode })} />
            {spec.mode !== 'full' && (
              <div className={`mt-2 grid gap-2 ${spec.mode === 'rise' ? 'sm:grid-cols-3' : 'sm:grid-cols-4'}`}>
                {GAPS[spec.mode].map(([key, label]) => (
                  <label key={key} className="text-xs" htmlFor={`${id}-${key}`}>
                    {label}
                    <DraftNumber
                      id={`${id}-${key}`}
                      inputMode="numeric"
                      value={spec[key]}
                      onCommit={(n) => set({ [key]: Math.max(0, Math.round(n)) })}
                    />
                  </label>
                ))}
              </div>
            )}
            {bottomHint && spec.mode !== 'full' && (
              <Hint className="mt-1">{bottomHint}</Hint>
            )}
          </SlidingDetails>
          <Hint className="mt-2">
            {doors && doors.length > 1 && chosenDoors.length === 0
              ? 'Избери на коя врата да е огледалото.'
              : !first
                ? 'Няма плоскост, върху която да легне огледалото.'
                : !glass
                  ? `Не се събира в ${formatMm(first.width)} × ${formatMm(first.height)} мм. 0 мм е ръбът на плоскостта, не кантът.`
                  : sameSize
                    ? `${priced.length > 1 ? `${priced.length} × ` : ''}огледало ${formatMm(glass.width)} × ${formatMm(glass.height)} мм · ${formatEur(quote?.eur ?? 0)}/бр. Слагането е ${MIRROR_FIT_MINUTES} мин и една бутилка силикон.`
                    : `${chosenDoors
                        .map((door) => {
                          const fit = mirrorGlass(door.width, door.height, spec)
                          const price = fit ? mirrorQuote(fit.width, fit.height, spec.polished, perM2, edgePerM) : null
                          return fit
                            ? `${door.label}: ${formatMm(fit.width)} × ${formatMm(fit.height)} мм · ${formatEur(price?.eur ?? 0)}`
                            : `${door.label}: не се събира`
                        })
                        .join(' · ')}. Слагането е ${MIRROR_FIT_MINUTES} мин и една бутилка силикон.`}
          </Hint>
        </>
      )}
    </div>
  )
}
