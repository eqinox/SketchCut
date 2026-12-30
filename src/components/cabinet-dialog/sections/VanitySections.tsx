import { DraftNumber } from '@/components/DraftNumber'
import { ButtonChoice } from '@/components/ui/choice'
import { Hint } from '@/components/ui/texts'
import { isMirrorBoard, MIRROR_HALO_LABEL } from '@/lib/cabinets/mirror'
import { VANITY_BACK_RAIL_MM, VANITY_MIRROR_GAPS, vanityMirrorArea, vanityOpening } from '@/lib/cabinets/vanity'
import { formatMm } from '@/lib/utils'
import type { CabinetForm } from '@/components/cabinet-dialog/logic/use-cabinet-form'
import { FormSection, Help } from '@/components/cabinet-dialog/parts/FormSection'
import { MirrorFields } from '@/components/cabinet-dialog/parts/MirrorFields'

/** Отвор за краката. */
export function KneeSection({ form }: { form: CabinetForm }) {
  const {
    typeId, knee, legSide, kneeWidth, setKnee, setUseLegs, setKneeWidth, setLegSide, backRailHeight,
    setBackRailHeight, width, thickness,
  } = form
  if (typeId !== 'vanity') return null
  return (
    <FormSection
      defaultOpen={false}
      title="Отвор за краката"
      summary={
        knee === 'none'
          ? 'без отвор'
          : legSide === 'left'
            ? `лявата е крак · отвор ${kneeWidth} мм`
            : legSide === 'right'
              ? `дясната е крак · отвор ${kneeWidth} мм`
              : knee === 'left'
                ? `отляво ${kneeWidth} мм`
                : knee === 'right'
                  ? `отдясно ${kneeWidth} мм`
                  : `по средата ${kneeWidth} мм`
      }
    >
      <ButtonChoice
        className="mt-1 gap-2"
        label="Отвор за краката"
        value={knee}
        options={[
          ['middle', 'По средата'],
          ['left', 'Отляво'],
          ['right', 'Отдясно'],
          ['none', 'Без отвор'],
        ]}
        onPick={(place) => {
          setKnee(place)
          if (place !== 'none') setUseLegs(false)
        }}
      />
      {knee !== 'none' && (
        <>
          <InlineSize id="vanity-knee" label="Широчина на отвора (мм)" value={kneeWidth} onChange={setKneeWidth} />
          <p className="mt-2 text-xs font-medium">Половина като крак</p>
          <ButtonChoice
            className="mt-1 gap-2"
            label="Половина като крак"
            value={legSide}
            options={[
              ['none', 'И двете шкафчета'],
              ['left', 'Лявата е крак'],
              ['right', 'Дясната е крак'],
            ]}
            onPick={setLegSide}
          />
          <InlineSize id="vanity-rail" label="Бленда отзад (мм)" value={backRailHeight} onChange={setBackRailHeight} />
          <Hint className="mt-1">
            {(() => {
              const opening = vanityOpening({
                width: Number(width) || 0,
                thickness: Number(thickness) || 18,
                knee,
                kneeWidth: Number(kneeWidth) || 0,
                legSide,
              })
              if (!opening) return ''
              if (opening.error) return opening.error
              const place =
                legSide === 'left'
                  ? 'Лявата половина е една плоскост до пода. Шкафчето е отдясно.'
                  : legSide === 'right'
                    ? 'Дясната половина е една плоскост до пода. Шкафчето е отляво.'
                    : knee === 'middle'
                      ? 'Страна 1 и Страна 3 са шкафчетата. Страна 2 е отворът.'
                      : knee === 'left'
                        ? 'Страна 1 е отворът. Страна 2 е шкафчето.'
                        : 'Страна 1 е шкафчето. Страна 2 е отворът.'
              return `Отвор ${formatMm(opening.knee)} мм. ${opening.pedestals
                .map((pedestal) => `${pedestal.name} ${formatMm(pedestal.w)} мм`)
                .join(', ')}. ${place} Чекмедже може и в отвора. Отзад бленда ${backRailHeight || VANITY_BACK_RAIL_MM} мм, широка колкото отвора, вместо гръб. Фазер имат шкафчетата.`
            })()}
          </Hint>
        </>
      )}
      {knee === 'none' && (
        <Hint className="mt-1">
          Без отвор тоалетката е едно шкафче по цялата широчина, с цокъл или с крачета.
        </Hint>
      )}
    </FormSection>
  )
}

function InlineSize({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (value: string) => void }) {
  return (
    <div className="mt-2 flex items-center gap-2">
      <label htmlFor={id} className="text-xs">
        {label}
      </label>
      <DraftNumber id={id} inputMode="numeric" value={value} onCommit={(n) => onChange(String(n))} className="w-32" />
    </div>
  )
}

/** The mirror over the vanity. */
export function BoardMirrorSection({ form }: { form: CabinetForm }) {
  const { typeId, boardMirror, setBoardMirror, settings, result, thickness } = form
  if (typeId !== 'vanity') return null
  return (
    <FormSection
      defaultOpen={false}
      title="Огледало"
      summary={
        boardMirror.enabled
          ? boardMirror.halo
            ? `с осветление · ${MIRROR_HALO_LABEL[boardMirror.halo].toLowerCase()} светлина`
            : 'без осветление'
          : 'няма'
      }
    >
      <Help>
        Огледалото е на плоскостта зад тоалетката, само над плота. По подразбиране почва 12 см над плота и има отстъп отгоре и отстрани. Може да е с осветление отзад (ореол).
      </Help>
      <MirrorFields
        id="board-mirror"
        spec={boardMirror}
        onChange={setBoardMirror}
        wholeLabel="Над целия плот"
        allowHalo
        startGaps={VANITY_MIRROR_GAPS}
        bottomHint="„Отдолу“ се мери от плота: под него плоскостта е зад плота и шкафчетата и там огледало не влиза."
        perM2={settings.hardware.mirrorEurPerM2}
        edgePerM={settings.hardware.mirrorEdgeEurPerM}
        sample={(() => {
          const board = result?.panels.find((panel) => isMirrorBoard(panel))
          if (!board) return null
          // Only the part above the top takes glass.
          return { ...vanityMirrorArea(board.width, Number(thickness) || 18), quantity: board.quantity }
        })()}
      />
    </FormSection>
  )
}
