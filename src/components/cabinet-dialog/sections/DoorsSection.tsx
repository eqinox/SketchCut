import { ButtonChoice } from '@/components/ui/choice'
import { Hint } from '@/components/ui/texts'
import { defaultSlidingEdges, SLIDING_THREE_DOOR_OVERLAP_MM } from '@/lib/cabinets'
import { mirrorDoorTargets } from '@/lib/cabinets/mirror'
import type { CabinetForm } from '@/components/cabinet-dialog/logic/use-cabinet-form'
import { DoorHingeFields } from '@/components/cabinet-dialog/parts/DoorHingeFields'
import { FormSection } from '@/components/cabinet-dialog/parts/FormSection'
import { MirrorFields } from '@/components/cabinet-dialog/parts/MirrorFields'
import { HingedDoorFields } from '@/components/cabinet-dialog/sections/HingedDoorFields'
import { SlidingDoorFields } from '@/components/cabinet-dialog/sections/SlidingDoorFields'

/** Врати: hinged or sliding, their mirrors and hinges. */
export function DoorsSection({ form }: { form: CabinetForm }) {
  const {
    depthMode, bottles, isSlidingCabinet, doorCount, slidingDoorCount, typeId, setDoorStyle, alignShelfInset,
    setPendingAdd, setDoorCount, setDoorSpan, setSlidingEdges, setDepthMode, clearZoneDoors, counts, result,
    doorMirror, setDoorMirror, settings, doorHinges, setDoorHinges,
  } = form
  return (
    <FormSection defaultOpen={false}
      title="Врати"
      disabled={depthMode === 'no-doors' || bottles}
      summary={
        depthMode === 'no-doors'
          ? 'Без'
          : isSlidingCabinet
            ? doorCount > 0
              ? `Плъзгащи ${slidingDoorCount}`
              : 'Без'
            : doorCount > 0
              ? `${doorCount} бр.`
              : 'Без'
      }
    >
      {(typeId === 'section' || typeId === 'wardrobe') && (
        <>
          <Hint className="mt-0.5">
            {typeId === 'wardrobe'
              ? slidingDoorCount === 3
                ? `Три еднакви врати: две на задната релса и една на предната. Затворено лявата е отляво, средната по средата, дясната отдясно. Средната препокрива профила на другите две с ${SLIDING_THREE_DOOR_OVERLAP_MM} мм.`
                : 'Две плъзгащи врати покриват целия гардероб и се препокриват с 10 мм. Кант дръжка D1L или профил D2 се слага след рязането.'
              : 'Наложени врати върху корпуса или плъзгащи между страниците.'}
          </Hint>
          {typeId === 'section' && (
            <ButtonChoice
              className="mt-1 gap-2"
              label="Врати"
              again
              value={isSlidingCabinet}
              options={[
                [false, 'Наложени'],
                [true, 'Плъзгащи'],
              ]}
              onPick={(sliding) => {
                setDoorStyle(sliding ? 'sliding' : 'hinged')
                alignShelfInset(sliding)
                setPendingAdd(null)
                if (!sliding) return
                setDoorCount(2)
                setDoorSpan('full')
                setSlidingEdges(defaultSlidingEdges(2))
                setDepthMode((mode) => (mode === 'no-doors' ? 'without-door' : mode))
                clearZoneDoors()
              }}
            />
          )}
        </>
      )}
      {isSlidingCabinet ? (
        <SlidingDoorFields form={form} />
      ) : (
        <HingedDoorFields form={form} />
      )}
      {(isSlidingCabinet
        ? doorCount > 0
        : counts.doorCount > 0 || (result?.panels ?? []).some((panel) => panel.pieceKeys?.some((key) => key.startsWith('door-span-')))) && (
          <MirrorFields
            id="door-mirror"
            spec={doorMirror}
            onChange={setDoorMirror}
            wholeLabel="На цялата врата"
            perM2={settings.hardware.mirrorEurPerM2}
            edgePerM={settings.hardware.mirrorEdgeEurPerM}
            doors={mirrorDoorTargets(result?.panels ?? [])}
            sample={(() => {
              const doors =
                result?.panels.filter(
                  (panel) =>
                    (panel.role === 'door' || panel.role === 'sliding-door') &&
                    !panel.name.includes('след разрязване'),
                ) ?? []
              const door = doors[0]
              if (!door) return null
              const copies = doors
                .filter((panel) => panel.width === door.width && panel.height === door.height)
                .reduce((sum, panel) => sum + panel.quantity, 0)
              return { width: door.width, height: door.height, quantity: copies }
            })()}
          />
        )}
      {!isSlidingCabinet && (
        <DoorHingeFields
          doors={mirrorDoorTargets(result?.panels ?? [])}
          hinges={doorHinges}
          onChange={setDoorHinges}
        />
      )}
    </FormSection>
  )
}
