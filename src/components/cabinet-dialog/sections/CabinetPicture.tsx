import { useMemo } from 'react'
import { CabinetGroupView } from '@/components/CabinetGroupView'
import { CabinetPreview } from '@/components/CabinetPreview'
import { KronospanFinishSelect } from '@/components/KronospanColors'
import { Hint } from '@/components/ui/texts'
import { BoardPickContext, DoorNumbersContext, type InsideNames, InsideNamesContext } from '@/lib/cabinets/draw-3d'
import { EdgeBandsContext } from '@/lib/cabinets/edge-bands'
import { mirrorDoorTargets } from '@/lib/cabinets/mirror'
import { pieceColorLabel } from '@/components/cabinet-dialog/logic/piece-names'
import type { CabinetForm } from '@/components/cabinet-dialog/logic/use-cabinet-form'

/** The drawing or the 3D picture of the cabinet, alone or with the ones joined to it. */
export function CabinetPicture({ form }: { form: CabinetForm }) {
  const {
    result, showDoorNumbers, showOpeningNames, showPageNames, showShelfNames, drawStyle, showEdgeBands, attachedGuests, groupRole, peerDrafts, typeId, params,
    editing, showDimLines, showOpeningDims, doorView, finishFor, carcassFinishId, frontFinishId, settings,
    pickedPiece, setPickedPiece, pieceFinishes, rememberKronospan, setPieceFinishes, setHandleOverrides,
  } = form
  // Each door's number, the same in the list of doors and on the door in 3D.
  const doorNumbers = useMemo(
    () => Object.fromEntries(mirrorDoorTargets(result?.panels ?? []).map((door, index) => [door.id, index + 1])),
    [result],
  )
  // „Номера“ in 3D also numbers the places between the shelves on pins.
  const names: InsideNames = {
    openings: showOpeningNames ? 'names' : showDoorNumbers && drawStyle === 'model' ? 'spaces' : false,
    pages: showPageNames,
    shelves: showShelfNames,
  }
  return (
    <DoorNumbersContext.Provider value={showDoorNumbers && drawStyle === 'model' ? doorNumbers : null}>
      <EdgeBandsContext.Provider value={showEdgeBands && drawStyle === 'model' ? (result?.panels ?? null) : null}>
        <InsideNamesContext.Provider value={names}>
          {attachedGuests.length > 0 ? (
            <CabinetGroupView
              host={groupRole === 'guest' && peerDrafts?.host ? peerDrafts.host : { typeId, params }}
              guests={attachedGuests.map(({ row, cabinet }) => {
                const live = groupRole === 'guest' && editing?.id === cabinet.id
                const peer = peerDrafts?.[cabinet.id]
                const source = live ? { typeId, params } : peer ?? { typeId: cabinet.typeId, params: cabinet.params }
                return { typeId: source.typeId, params: source.params, place: row.place, spanDoor: row.spanDoor, spanDoorCount: row.spanDoorCount }
              })}
              showDimLines={showDimLines}
              showOpeningDims={showOpeningDims}
              showFronts={drawStyle === 'model' || doorView !== 'hidden'}
              drawStyle={drawStyle}
              doorView={doorView}
              carcassColor={finishFor(carcassFinishId)?.color}
              carcassImage={finishFor(carcassFinishId)?.image}
              frontColor={
                finishFor(frontFinishId || carcassFinishId)?.color
              }
              frontImage={
                finishFor(frontFinishId || carcassFinishId)?.image
              }
              finishes={settings.hardware.boardFinishes}
            />
          ) : (
            <BoardPickContext.Provider
              value={
                drawStyle === 'color'
                  ? {
                    selected: pickedPiece,
                    onSelect: (id) => setPickedPiece(id),
                  }
                  : null
              }
            >
              {drawStyle === 'color' && (
                <div className="flex flex-wrap items-center gap-3">
                  <Hint>
                    Кликни детайл на цветния изглед. Плочата се сменя само на него.
                  </Hint>
                  {pickedPiece && !pickedPiece.startsWith('back') && (
                    <div className="flex flex-wrap items-start gap-2 text-sm">
                      <span className="pt-1.5">{pieceColorLabel(pickedPiece)}</span>
                      <KronospanFinishSelect
                        ariaLabel={`Плоча ${pieceColorLabel(pickedPiece)}`}
                        value={pieceFinishes[pickedPiece] ?? ''}
                        onChange={(id) => {
                          rememberKronospan(id)
                          setPieceFinishes((current) => {
                            if (!id) {
                              const next = { ...current }
                              delete next[pickedPiece]
                              return next
                            }
                            return { ...current, [pickedPiece]: id }
                          })
                        }}
                        finishes={settings.hardware.boardFinishes}
                        emptyLabel="Както останалите"
                        className="h-8"
                      />
                    </div>
                  )}
                </div>
              )}
              <CabinetPreview
                typeId={typeId}
                params={{ ...params }}
                onPullChange={(key, sku) => setHandleOverrides((prev) => ({ ...prev, [key]: sku }))}
                showDimLines={showDimLines}
                showOpeningDims={showOpeningDims}
                showFronts={drawStyle === 'model' || doorView !== 'hidden'}
                drawStyle={drawStyle}
                doorView={doorView}
                carcassColor={finishFor(carcassFinishId)?.color}
                carcassImage={finishFor(carcassFinishId)?.image}
                frontColor={
                  finishFor(frontFinishId || carcassFinishId)?.color
                }
                frontImage={
                  finishFor(frontFinishId || carcassFinishId)?.image
                }
                finishes={settings.hardware.boardFinishes}
              />
            </BoardPickContext.Provider>
          )}
        </InsideNamesContext.Provider>
      </EdgeBandsContext.Provider>
    </DoorNumbersContext.Provider>
  )
}
