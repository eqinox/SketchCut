import { usePicture } from '@/components/cabinet-preview/contexts'
import { asCutDepth } from '@/components/cabinet-preview/logic/carcass'
import { railPlace } from '@/components/cabinet-preview/logic/clothes-rails'
import { insideDims } from '@/components/cabinet-preview/logic/inside-dims'
import { scaledDimFont } from '@/components/cabinet-preview/logic/look'
import { drawerHardware, withFittingSlides, type CabinetFrame, type FittedSlides } from '@/components/cabinet-preview/logic/openings'
import { sheetFor } from '@/components/cabinet-preview/logic/sheet'
import { CaptureOnly } from '@/components/cabinet-preview/parts/capture'
import { CabinetDrawings } from '@/components/cabinet-preview/parts/cards'
import { FrontsOnCabinet } from '@/components/cabinet-preview/parts/Fronts'
import { DuctHoleMarks, PanelHoleMark } from '@/components/cabinet-preview/parts/Holes'
import { InsideDims } from '@/components/cabinet-preview/parts/InsideDims'
import { InteriorInOrder } from '@/components/cabinet-preview/parts/Interior'
import { Legend } from '@/components/cabinet-preview/parts/Legend'
import { NailedBack } from '@/components/cabinet-preview/parts/NailedBack'
import { PlacedSketch } from '@/components/cabinet-preview/parts/PlacedSketch'
import { OuterLines, OuterNumbers, Size } from '@/components/cabinet-preview/parts/Size'
import type { ViewProps } from '@/components/cabinet-preview/props'
import { DuctSolid, HoodSolid } from '@/components/HoodSolid'
import {
  parseKitchenWallParams, shelfFrontInsetMm, shelfPanelDepth, wallBottomHole, wallInterior, wallShelfHole,
  type InteriorLayout, type KitchenWallParams,
} from '@/lib/cabinets'
import { BETWEEN_FACES, Board, SIDE_LEFT_TOP, SIDE_RIGHT } from '@/lib/cabinets/draw-3d'
import { ductHoles } from '@/lib/cabinets/duct'
import { KITCHEN_WALL_JOINERY, measureCarcass } from '@/lib/cabinets/joinery'
import { wallLedLength } from '@/lib/cabinets/kitchen-wall'
import { MIRROR_HALO_COLOR } from '@/lib/cabinets/mirror'
import { formatMm } from '@/lib/utils'

/** How far down the wall the light under a wall cabinet is seen: about to the worktop. */
const LED_REACH_MM = 590

export function KitchenWallPreview(view: ViewProps) {
  const asked = asCutDepth(parseKitchenWallParams(view.params))
  const layout = wallInterior(asked)
  const p = withFittingSlides(asked, layout, measureCarcass(asked, KITCHEN_WALL_JOINERY).sideD)
  return (
    <CabinetDrawings
      className={view.className}
      p={p}
      layout={layout}
      legend={<Legend p={p} layout={layout} view={view} top="Плот" hood={p.hasHood} onlyBoards joints="страниците захлупват плота и дъното" />}
    >
      <KitchenWallFront p={p} layout={layout} view={view} />
    </CabinetDrawings>
  )
}

function KitchenWallFront({ p, layout, view }: { p: KitchenWallParams & FittedSlides; layout: InteriorLayout; view: ViewProps }) {
  const { marks, model, coveredTop } = usePicture()
  const m = measureCarcass(p, KITCHEN_WALL_JOINERY)
  const { thickness: T, outerW: W, outerH: H, outerD: D, innerH } = m
  const { colors: wood, dimFontScale: fontScale } = p
  const sheet = sheetFor({ W, H, D, layout, openDoors: view.openDoors, marks, coveredTop, fontScale })
  const { view: cam, topY, floor, font } = sheet
  const small = scaledDimFont(Math.max(48, sheet.fontBase * 0.55), fontScale)
  const innerTopY = topY + T
  const innerFloorY = floor - T
  const zShelf = shelfFrontInsetMm(p)
  const shelfDepth = shelfPanelDepth(D, T, zShelf)
  const bottomHole = wallBottomHole(p, m.bottomW, m.bottomD)
  const frame: CabinetFrame = {
    layout, cam, W, T, innerFloorY, fontScale,
    frontTopY: topY,
    frontBotY: floor,
    innerTopY,
    pageZ: 0,
    innerDrawerFronts: p.innerDrawerFronts === true,
    innerDoors: p.innerDoors === true,
    drawers: drawerHardware(p, view.backColor),
  }
  const fronts = { openDoors: view.openDoors, color: view.frontColor }
  const page = { y: innerTopY, z: 0, h: innerH, d: D }
  const inside = insideDims({
    sheet, frame, innerH, fontSize: small,
    depths: { front: 0, bottom: 0, fixed: 0, shelf: zShelf, top: 0 },
    railAt: (rail) => railPlace(frame, D, model, rail),
    page: () => page,
    openings: view.showOpeningDims,
  })
  const rows = marks ? inside.rowsBelow : 0
  // With a cabinet on top the overall width moves under this one, below the inner widths, so the
  // two numbers never sit on each other.
  const coveredY = floor + rows + font * 0.75
  const below = (marks ? 36 : 16) + (coveredTop ? font * 1.25 : 0) + rows
  const side = { d: D, w: T, color: wood.side, cam }
  const between = { x: T, h: T, d: D, cam, faces: BETWEEN_FACES }

  return (
    <PlacedSketch sheet={sheet} frame={frame} below={below} appliances={{ layout, floor: innerFloorY, front: 0, depth: D }}>
      {p.hasBack && <NailedBack W={W} y={topY} h={H} z={D} layout={layout} T={T} color={view.backColor} cam={cam} />}
      <Board x={0} y={topY} h={H - T} {...side} pick="side-left" faces={{ right: true }} />
      <Board x={0} y={topY} h={H} {...side} pick="side-left" faces={{ front: true }} />
      <Board x={0} y={topY} h={T} {...side} pick="side-left" faces={SIDE_LEFT_TOP} />
      <Board {...between} y={innerFloorY} w={m.bottomW} color={wood.bottom} pick="bottom" />
      {bottomHole && <PanelHoleMark x={T} y={innerFloorY} z={0} w={m.bottomW} d={D} hole={bottomHole} cam={cam} />}
      {p.hasHood && <HoodSolid p={p} top={topY} floor={floor} depth={D} />}
      {p.duct && <DuctSolid duct={p.duct} floor={floor} depth={D} />}
      {p.led && wallLedLength(p) > 0 && (
        // In front of the splashback, which is 10 mm thick.
        <CaptureOnly solid={{ kind: 'glow', key: 'led-under', under: true, x: 0, y: floor, z: D - 11, w: W, h: LED_REACH_MM, color: MIRROR_HALO_COLOR[p.led] }} />
      )}
      <InteriorInOrder
        frame={frame}
        depth={D}
        movable={{ z: zShelf, d: shelfDepth }}
        shelfHole={wallShelfHole(p, m.innerW, shelfDepth)}
        colors={wood}
        page={() => page}
        runnersTo={D}
        fronts={view.showFronts ? fronts : null}
        paperH={sheet.vbH(below)}
      />
      <Board x={W - T} y={topY} h={H} {...side} pick="side-right" faces={SIDE_RIGHT} />
      <Board {...between} y={topY} w={m.railLength} color={wood.rail} pick="top" />
      {/* After the boards: a shelf drawn later would cover its own hole. */}
      {p.duct && <DuctHoleMarks duct={p.duct} holes={ductHoles(p.duct, p, layout)} floor={floor} depth={D} cam={cam} />}
      {view.showFronts && <FrontsOnCabinet frame={frame} layer="overlay" {...fronts} />}

      {marks && (
        <>
          <InsideDims {...inside} />
          <OuterNumbers sheet={sheet} coveredY={coveredY} />
          {bottomHole && (
            <Size
              label={bottomHole.kind === 'round' ? `Ø${formatMm(bottomHole.diameter)}` : `${formatMm(bottomHole.width)}×${formatMm(bottomHole.height)}`}
              at={cam.proj(T + m.bottomW / 2, innerFloorY, D / 2)}
              fontSize={small}
              from={[T + m.bottomW / 2, innerFloorY, D / 2]}
              to={[T + m.bottomW / 2, innerFloorY, D / 2]}
            />
          )}
          {view.showDimLines && <OuterLines sheet={sheet} coveredY={coveredY} />}
        </>
      )}
    </PlacedSketch>
  )
}
