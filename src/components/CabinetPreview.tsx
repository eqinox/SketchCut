/**
 * The drawing of one cabinet: the line drawing, the coloured one, and what the 3D picture is built from
 * (every board tells its solid to `scene-solids.tsx` while it is drawn).
 *
 * Where what is (folder `cabinet-preview/`):
 * - `props.ts`, `contexts.ts`: what the drawing is asked for, and what every piece of it hears.
 * - `logic/`: sums only, no drawing.
 *   - `picture.ts`: from the props to the colours and the choices.
 *   - `sheet.ts`: where the cabinet stands on the paper; `look.ts`: colours and letters.
 *   - `openings.ts`: every opening with its doors and drawers; `slides.ts`: the runners.
 *   - `inside-dims.ts` puts together `height-dims.ts`, `width-dims.ts`, `open-spans.ts` and `number-boxes.ts`: the sizes inside.
 *   - `drawing-order.ts`: which board is drawn over which.
 *   - `plinth-box.ts`, `sliding-tracks.ts`, `halo.ts`: only for cabinets on a plinth.
 * - `parts/`: pieces every cabinet is drawn with (fronts, drawers, runners, shelves, back, sizes, legend, cards).
 *   `parts/plinth/`: mirror board, sliding doors, plinth and legs.
 * - `views/`: one file for each kind of cabinet, and one for a drawer on its own.
 *
 * A new type of cabinet gets a file in `views/` and a line in `TypeDrawing` below.
 */
import { FridgeSolid } from '@/components/ApplianceSolid'
import { BedPreview } from '@/components/BedPreview'
import { FittingsContext, PictureContext, usePicture } from '@/components/cabinet-preview/contexts'
import { pictureOf } from '@/components/cabinet-preview/logic/picture'
import { FrontDrawing } from '@/components/cabinet-preview/parts/cards'
import type { CabinetPreviewProps, ViewProps } from '@/components/cabinet-preview/props'
import { KitchenBasePreview } from '@/components/cabinet-preview/views/KitchenBase'
import { KitchenWallPreview } from '@/components/cabinet-preview/views/KitchenWall'
import { PlinthBoxPreview } from '@/components/cabinet-preview/views/PlinthBox'
import { DishwasherSolid } from '@/components/DishwasherSolid'
import { FillerSolid } from '@/components/FillerSolid'
import { KickSolid } from '@/components/KickSolid'
import { WorktopSolid } from '@/components/WorktopSolid'
import { parseBedParams } from '@/lib/cabinets'
import { isDishwasherType } from '@/lib/cabinets/dishwasher'
import { DecorTextureProvider, PieceColorContext } from '@/lib/cabinets/draw-3d'
import { isFillerType } from '@/lib/cabinets/filler'
import { isFridgeType } from '@/lib/cabinets/fridge'
import { isPlinthBoxType } from '@/lib/cabinets/interior'
import { isKickType } from '@/lib/cabinets/kick'
import { PullChoiceContext, pullChoiceFrom } from '@/lib/cabinets/pulls'
import { shelfPinColor, ShelfPinColorContext } from '@/lib/cabinets/shelf-pins'
import { softHinges, SoftHingesContext } from '@/lib/cabinets/soft-hinges'
import { isWorktopType, parseWorktopParams } from '@/lib/cabinets/worktop'
import { loadSettings } from '@/lib/settings'
import { cn } from '@/lib/utils'

export function CabinetPreview(props: CabinetPreviewProps) {
  const { params } = props
  const { typeId, coloured, pieceColors, picture, fittings, view, textures } = pictureOf(props)
  const drawing = <TypeDrawing typeId={typeId} params={params} view={view} textures={textures} />
  return (
    <PieceColorContext.Provider value={pieceColors}>
      <PullChoiceContext.Provider value={pullChoiceFrom(params, props.onPullChange, props.typeId)}>
        <SoftHingesContext.Provider value={softHinges(params, loadSettings().useNormalHinge)}>
          <ShelfPinColorContext.Provider value={shelfPinColor(params.shelfPinColor).hex}>
            <FittingsContext.Provider value={fittings}>
              <PictureContext.Provider value={picture}>
                {/* The drawing: black pencil on white paper. Every fill is white, every line and size
                    black (see `.pencil-drawing` in index.css). */}
                {coloured ? drawing : <div className="pencil-drawing">{drawing}</div>}
              </PictureContext.Provider>
            </FittingsContext.Provider>
          </ShelfPinColorContext.Provider>
        </SoftHingesContext.Provider>
      </PullChoiceContext.Provider>
    </PieceColorContext.Provider>
  )
}

function TypeDrawing({ typeId, params, view, textures }: {
  typeId: string
  params: Record<string, unknown>
  view: ViewProps
  textures: { color: string; image: string }[]
}) {
  // These two have their own colours and pictures, not the ones of the boards.
  if (isFridgeType(typeId)) return <FridgeSolid params={params} />
  if (isWorktopType(typeId)) return <WorktopSolid params={parseWorktopParams(params)} />
  // Always the same wrapper: adding or dropping it would rebuild the 3D picture and close its menu.
  // Only another make of box waits for its photos anew, so the 3D picture changes once.
  const make = typeId === 'bed' ? 'bed' : typeId === 'kitchen-wall' || isPlinthBoxType(typeId) ? 'box' : 'base'
  return (
    <DecorTextureProvider key={make} entries={textures}>
      <BoardDrawing typeId={typeId} view={view} />
    </DecorTextureProvider>
  )
}

/** What is made of boards. */
function BoardDrawing({ typeId, view }: { typeId: string; view: ViewProps }) {
  if (typeId === 'bed') return <BedDrawing view={view} />
  if (isDishwasherType(typeId)) return <DishwasherSolid params={view.params} frontColor={view.frontColor} />
  if (isFillerType(typeId)) return <FillerSolid params={view.params} />
  if (isKickType(typeId)) return <KickSolid params={view.params} />
  if (typeId === 'kitchen-wall') return <KitchenWallPreview {...view} />
  if (isPlinthBoxType(typeId)) return <PlinthBoxPreview typeId={typeId} view={view} />
  return <KitchenBasePreview {...view} />
}

function BedDrawing({ view }: { view: ViewProps }) {
  const { marks, model } = usePicture()
  return (
    <div className={cn('flex flex-col gap-3', view.className)}>
      <FrontDrawing>
        <BedPreview params={parseBedParams(view.params)} showDims={marks} showFrame={model} />
      </FrontDrawing>
    </div>
  )
}
