import { Button } from '@/components/ui/button'
import { ButtonChoice } from '@/components/ui/choice'
import { Hint } from '@/components/ui/texts'
import type { CabinetZoneId } from '@/lib/cabinets'
import { type FrontTarget, FULL_CABINET_LABEL } from '@/components/cabinet-dialog/logic/pending-add'

export function DoorSourcePicker({
  external,
  projectForced,
  onChange,
}: {
  external: boolean
  projectForced: boolean
  onChange: (value: boolean) => void
}) {
  return (
    <div className="mt-2">
      <p className="text-xs font-medium">Откъде са вратите и челата?</p>
      <ButtonChoice
        className="mt-1 gap-2"
        label="Откъде са вратите и челата?"
        disabled={projectForced}
        value={external}
        options={[
          [false, 'Нашите'],
          [true, 'Външни'],
        ]}
        onPick={onChange}
      />
      <Hint className="mt-1">
        {projectForced
          ? 'В проекта всички врати и чела са външни — поръчват се отделно.'
          : external
            ? 'Готов размер (само фуги). Не влизат в разкроя и засега нямат цена. Без ръбчета и фреза — остава пробиване на панти и слагане на чело.'
            : 'Режат се и се кантират при нас.'}
      </Hint>
    </div>
  )
}

export function WherePicker({
  zones,
  extras,
  allowFull,
  hint,
  onPick,
  onCancel,
}: {
  zones: { id: CabinetZoneId; label: string }[]
  extras?: { id: string; label: string }[]
  allowFull: boolean
  hint?: string
  onPick: (target: FrontTarget) => void
  onCancel: () => void
}) {
  return (
    <div className="mt-2 rounded-md border border-[var(--color-border)] p-2">
      <p className="text-xs font-medium">В коя част?</p>
      <div className="mt-1 flex flex-wrap gap-2">
        {[...(extras ?? []), ...zones].map((zone) => (
          <Button key={zone.id} type="button" size="sm" variant="outline" onClick={() => onPick(zone.id)}>
            {zone.label}
          </Button>
        ))}
        {allowFull && (
          <Button type="button" size="sm" variant="outline" onClick={() => onPick('full')}>
            {FULL_CABINET_LABEL}
          </Button>
        )}
        <Button type="button" size="sm" variant="ghost" onClick={onCancel}>
          Отказ
        </Button>
      </div>
      {hint && <Hint className="mt-1">{hint}</Hint>}
    </div>
  )
}

export function OverlayInsetPicker({
  title,
  inset,
  onChange,
  overlayLabel,
  insetLabel,
  overlayHint,
  insetHint,
  together = false,
}: {
  title?: string
  inset: boolean
  onChange: (value: boolean) => void
  overlayLabel: string
  insetLabel: string
  overlayHint: string
  insetHint: string
  /** A door stands under drawers: the choice is for both. */
  together?: boolean
}) {
  return (
    <div className="mt-2">
      {title ? <p className="text-xs font-medium">{title}</p> : null}
      <ButtonChoice
        className="mt-1 gap-2"
        label={title ?? 'Врати'}
        value={inset}
        options={[
          [false, overlayLabel],
          [true, insetLabel],
        ]}
        onPick={onChange}
      />
      <Hint className="mt-1">{inset ? insetHint : overlayHint}</Hint>
      {together && <Hint className="mt-1">Вратата е под чекмеджета, затова се сменят заедно: или всички са между страниците, или всички са върху тях.</Hint>}
    </div>
  )
}
