import { writeOnce } from '@/components/cabinet-preview/logic/once'
import { leftoverPartitionSpans } from '@/components/cabinet-preview/logic/open-spans'
import { usePicture } from '@/components/cabinet-preview/contexts'
import { asCutDepth } from '@/components/cabinet-preview/logic/carcass'
import type { PlacedPiece } from '@/components/cabinet-preview/logic/drawing-order'
import { railPlace } from '@/components/cabinet-preview/logic/clothes-rails'
import { insideDims } from '@/components/cabinet-preview/logic/inside-dims'
import { scaledDimFont } from '@/components/cabinet-preview/logic/look'
import { drawerHardware, withFittingSlides, type CabinetFrame, type FittedSlides } from '@/components/cabinet-preview/logic/openings'
import { sheetFor, type Sheet } from '@/components/cabinet-preview/logic/sheet'
import type { SolidBox } from '@/components/cabinet-preview/logic/slides'
import { CaptureOnly } from '@/components/cabinet-preview/parts/capture'
import { CabinetDrawings } from '@/components/cabinet-preview/parts/cards'
import { Fascias } from '@/components/cabinet-preview/parts/Fascias'
import { FrontsOnCabinet } from '@/components/cabinet-preview/parts/Fronts'
import { InsideDims } from '@/components/cabinet-preview/parts/InsideDims'
import { InteriorInOrder } from '@/components/cabinet-preview/parts/Interior'
import { Legend } from '@/components/cabinet-preview/parts/Legend'
import { NailedBack } from '@/components/cabinet-preview/parts/NailedBack'
import { PlacedSketch } from '@/components/cabinet-preview/parts/PlacedSketch'
import { OuterLines, OuterNumbers, Size } from '@/components/cabinet-preview/parts/Size'
import type { ViewProps } from '@/components/cabinet-preview/props'
import {
  FASCIA_SETBACK_MM, fixedShelfBoards, kitchenBaseFrontTopExtra, kitchenClearInnerH, kitchenTopBetweenSides, parseKitchenBaseParams,
  shelfFrontInsetMm, shelfPanelDepth, topBays, type InteriorLayout, type KitchenBaseParams,
} from '@/lib/cabinets'
import { BETWEEN_FACES, Board, BOX_FACES, SIDE_LEFT_BODY, SIDE_LEFT_TOP, SIDE_RIGHT, usePiecePaint } from '@/lib/cabinets/draw-3d'
import { cabinetInterior } from '@/lib/cabinets/interior'
import { KITCHEN_BASE_JOINERY, measureCarcass } from '@/lib/cabinets/joinery'

type Measures = ReturnType<typeof measureCarcass>

export function KitchenBasePreview(view: ViewProps) {
  const asked = asCutDepth(parseKitchenBaseParams(view.params))
  const m = measureCarcass(asked, KITCHEN_BASE_JOINERY)
  const layout = cabinetInterior('kitchen-base', asked, { innerH: kitchenClearInnerH(asked.height, asked.thickness, asked.topStyle), innerW: m.innerW })
  const p = withFittingSlides(asked, layout, m.sideD)
  return (
    <CabinetDrawings
      className={view.className}
      p={p}
      layout={layout}
      legend={
        <Legend
          p={p}
          layout={layout}
          view={view}
          top={p.topStyle === 'none' ? null : p.topStyle === 'fascia' ? 'Бленда надолу' : 'Бленди'}
          foot={{ name: 'Крачета', color: p.colors.leg }}
          joints="страниците сядат върху дъното, винтове отдолу"
        />
      }
    >
      <KitchenBaseFront p={p} m={m} layout={layout} view={view} />
    </CabinetDrawings>
  )
}

/** Seen from the front, with the depth going back to the right. The two front legs are drawn. */
function KitchenBaseFront({ p, m, layout, view }: { p: KitchenBaseParams & FittedSlides; m: Measures; layout: InteriorLayout; view: ViewProps }) {
  const { marks, model, coveredTop, outerHeight } = usePicture()
  const { thickness: T, outerW: W, outerH: H, outerD: D, sideH } = m
  const { legHeight: L, railWidth: R, dimFontScale: fontScale, colors: wood } = p
  const sheet = sheetFor({ W, H, D, under: L, layout, openDoors: view.openDoors, marks, coveredTop, fontScale })
  const { view: cam, topY, botY, floor, font } = sheet
  const small = scaledDimFont(Math.max(48, Math.min(R * 0.5, m.railLength * 0.1)), fontScale)
  const innerFloorY = botY - T
  const clearH = kitchenClearInnerH(p.height, T, p.topStyle)
  const zShelf = shelfFrontInsetMm(p)
  const shelfDepth = shelfPanelDepth(D, T, zShelf)
  const frame: CabinetFrame = {
    layout, cam, W, T, innerFloorY, fontScale,
    // Doors and drawer fronts start lower under the worktop: 5 mm фуга instead of 3.
    frontTopY: topY + kitchenBaseFrontTopExtra(p.doorTopGap),
    frontBotY: botY,
    innerTopY: innerFloorY - clearH,
    pageZ: 0,
    innerDrawerFronts: p.innerDrawerFronts === true,
    innerDoors: p.innerDoors === true,
    drawers: drawerHardware(p, view.backColor),
    rackDepth: p.bottlePullout ? m.sideD : undefined,
  }
  const fronts = { openDoors: view.openDoors, color: view.frontColor }
  const page = { y: innerFloorY - sideH, z: 0, h: sideH, d: D }
  const inside = insideDims({
    sheet, frame, innerH: clearH, fontSize: small,
    depths: { front: 0, bottom: 0, fixed: 0, shelf: zShelf, top: 0, openTop: !kitchenTopBetweenSides(p.topStyle) },
    railAt: (rail) => railPlace(frame, D, model, rail),
    page: () => page,
    openings: view.showOpeningDims,
    openingWidths: p.topStyle !== 'rails',
  })
  const below = (marks ? 36 + inside.rowsBelow : 16) + (coveredTop ? font * 0.95 : 0)
  const coveredY = floor - L * 0.55
  const feet = !view.hideFeet && L > 0

  const tops = topBays(layout, m.innerW, clearH, p.topStyle === 'fascia')
  /** The boards at the top, among the pages between them. */
  const topBoards = tops.flatMap((bay, i): PlacedPiece[] => {
    const board = (key: string, z: number, d: number): PlacedPiece => {
      const box = { x: T + bay.x0, y: topY, z, w: bay.innerW, h: T, d }
      return { key, ...box, node: <Board {...box} color={wood.rail} pick={key} cam={cam} faces={BETWEEN_FACES} /> }
    }
    if (p.topStyle === 'rails') return [board(`rail-back-${i}`, 0, R), board(`rail-front-${i}`, D - R, R)]
    return p.topStyle === 'panel' ? [board(`top-${i}`, 0, D)] : []
  })
  const side = { y: topY, w: T, h: sideH, d: D, color: wood.side, cam }

  return (
    <>
      <PlacedSketch sheet={sheet} frame={frame} below={below} feet={feet ? L : 0} appliances={{ layout, floor: innerFloorY, front: 0, depth: D }}>
        {feet && <FrontLegs p={p} W={W} D={D} y={botY} ox={sheet.ox} />}

        {/* The back is nailed behind the bottom, so the bottom is drawn over it. */}
        {p.hasBack && <NailedBack W={W} y={topY} h={H} z={D} layout={layout} T={T} color={view.backColor} cam={cam} />}
        <Board x={0} y={innerFloorY} w={W} h={T} d={D} color={wood.bottom} pick="bottom" cam={cam} faces={BOX_FACES} />
        <Board x={0} {...side} pick="side-left" faces={SIDE_LEFT_BODY} />
        <InteriorInOrder
          frame={frame}
          depth={D}
          movable={{ z: zShelf, d: shelfDepth }}
          colors={wood}
          page={() => page}
          others={topBoards}
          runnersTo={D}
          fronts={view.showFronts ? fronts : null}
          paperH={sheet.vbH(below)}
        />
        <Board x={0} {...side} pick="side-left" faces={SIDE_LEFT_TOP} />
        <Board x={W - T} {...side} pick="side-right" faces={SIDE_RIGHT} />
        {p.topStyle === 'fascia' && <Fascias bays={tops} T={T} y={topY} h={R} color={wood.rail} cam={cam} />}
        {view.showFronts && <FrontsOnCabinet frame={frame} layer="overlay" {...fronts} />}

        {marks && (
          <>
            <InsideDims {...inside} />
            <OuterNumbers sheet={sheet} coveredY={coveredY} />
            <TopSizes p={p} layout={layout} bays={tops} sheet={sheet} fontSize={small} />
            {feet && outerHeight && <LegSize p={p} sheet={sheet} />}
            <Size
              label={sideH}
              at={{ x: sheet.ox + W + sheet.lean.x / 2, y: (topY + innerFloorY) / 2 + sheet.lean.y / 2 }}
              fontSize={font}
              rotate={-90}
              from={[W + 12, topY, D * 0.45]}
              to={[W + 12, topY + sideH, D * 0.45]}
            />
            <ShelfDepth layout={layout} frame={frame} sheet={sheet} z={zShelf} d={shelfDepth} fontSize={small} />
            {view.showDimLines && <OuterLines sheet={sheet} coveredY={coveredY} />}
          </>
        )}
      </PlacedSketch>
      {feet && <LegSolids p={p} W={W} H={H} D={D} />}
    </>
  )
}

type Foot = { L: number; w: number; z: number; zBack: number; left: number; right: number }

function legPlaces(p: KitchenBaseParams, W: number, D: number): Foot {
  const w = Math.max(18, p.thickness * 1.2)
  const inset = Math.max(28, W * 0.08)
  const z = Math.min(48, Math.max(18, D * 0.08))
  return { L: p.legHeight, w, z, zBack: Math.max(z, D - z - w), left: inset, right: W - inset - w }
}

/** On the drawing: the two front legs. */
function FrontLegs({ p, W, D, y, ox }: {
  p: KitchenBaseParams
  W: number
  D: number
  /** The underside of the box. */
  y: number
  ox: number
}) {
  const at = legPlaces(p, W, D)
  const left = usePiecePaint('leg-left', p.colors.leg)
  const right = usePiecePaint('leg-right', p.colors.leg)
  return (
    <>
      <defs>
        <filter id="shadow">
          <feDropShadow dx="1" dy="1" stdDeviation="1.5" floodOpacity="0.3" />
        </filter>
      </defs>
      {[{ x: ox + at.left, paint: left }, { x: ox + at.right, paint: right }].map(({ x, paint }) => (
        <g key={x} filter="url(#shadow)" style={paint.onClick ? { cursor: 'pointer' } : undefined} onClick={paint.onClick}>
          <polygon
            points={`${x},${y} ${x + at.w},${y} ${x + at.w},${y + at.L} ${x},${y + at.L}`}
            fill={paint.color}
            stroke={paint.chosen ? '#1d4ed8' : '#1e293b'}
            strokeWidth={paint.chosen ? 2.8 : 1}
          />
        </g>
      ))}
    </>
  )
}

/** In the 3D picture: all four legs, under a box that starts at 0. */
function LegSolids({ p, W, H, D }: { p: KitchenBaseParams; W: number; H: number; D: number }) {
  const at = legPlaces(p, W, D)
  const left = usePiecePaint('leg-left', p.colors.leg).color
  const right = usePiecePaint('leg-right', p.colors.leg).color
  const leg = (x: number, z: number, color: string): SolidBox => ({ kind: 'box', x, y: H, z, w: at.w, h: at.L, d: at.w, color, assembly: 'feet' })
  return (
    <>
      <CaptureOnly solid={leg(at.left, at.z, left)} />
      <CaptureOnly solid={leg(at.right, at.z, right)} />
      <CaptureOnly solid={leg(at.left, at.zBack, p.colors.leg)} />
      <CaptureOnly solid={leg(at.right, at.zBack, p.colors.leg)} />
    </>
  )
}

function LegSize({ p, sheet }: { p: KitchenBaseParams; sheet: Sheet }) {
  const { L, w, z, left } = legPlaces(p, sheet.W, sheet.D)
  const { ox, floor, fontBase } = sheet
  const x = left + w / 2
  return (
    <Size
      label={L}
      at={{ x: ox + x, y: floor - L / 2 }}
      fontSize={scaledDimFont(Math.max(40, fontBase * 0.55), p.dimFontScale)}
      rotate={-90}
      from={[x, floor - L, z + w / 2]}
      to={[x, floor, z + w / 2]}
    />
  )
}

/** On the boards at the top: how long the front rails are, or how high the fascia. */
function TopSizes({ p, layout, bays, sheet, fontSize }: {
  p: KitchenBaseParams
  layout: InteriorLayout
  bays: ReturnType<typeof topBays>
  sheet: Sheet
  fontSize: number
}) {
  const { thickness: T, railWidth: R, topStyle } = p
  const { topY, D, view: cam } = sheet
  if (topStyle === 'rails') {
    const [y, z] = [topY + T / 2, D - R / 2]
    // Those measured by the page beside them are already written inside.
    const rails = layout.partitions.length > 0 ? leftoverPartitionSpans(layout.partitions, layout.columns) : layout.columns.map((col) => ({ startX: col.x0, endX: col.x1, offsetMm: col.innerW }))
    const inside = ({ startX, endX }: { startX: number; endX: number }) =>
      layout.zones.filter((zone) => zone.x0 < endX - 1 && zone.x1 > startX + 1).reduce((sum, zone) => sum + 1 + zone.movable.length + zone.rails.length, 0)
    return writeOnce(rails, (a, b) => Math.abs(a.offsetMm - b.offsetMm) < 0.5, inside).map(({ startX, endX, offsetMm }, i) => {
      const x = T + startX
      return <Size key={i} label={offsetMm} at={cam.proj(T + (startX + endX) / 2, y, z)} fontSize={fontSize} from={[x, y, z]} to={[T + endX, y, z]} />
    })
  }
  if (topStyle !== 'fascia') return null
  const z = FASCIA_SETBACK_MM + T / 2
  return bays.slice(0, 1).map((bay, i) => {
    const x = T + bay.x0 + bay.innerW / 2
    return <Size key={i} label={R} at={cam.proj(x, topY + R / 2, z)} fontSize={fontSize} from={[x, topY, z]} to={[x, topY + R, z]} />
  })
}

/** How deep the shelves are, written on the uppermost one. */
function ShelfDepth({ layout, frame, sheet, z, d, fontSize }: { layout: InteriorLayout; frame: CabinetFrame; sheet: Sheet; z: number; d: number; fontSize: number }) {
  const { T, innerFloorY, cam } = frame
  const fixed = layout.shelves.at(-1)
  const zone = layout.zones.findLast((one) => one.movable.length > 0)
  if (!fixed && !zone) return null
  const span = fixed ? fixedShelfBoards(fixed, layout.columns)[0]! : zone!
  const x = T + (span.x0 + span.x1) / 2
  const y = innerFloorY - (fixed ? fixed.yTop : zone!.y0 + zone!.movable.at(-1)!.yTop)
  return (
    <Size
      label={d}
      at={cam.proj(x, y, fixed ? sheet.D / 2 : z + d / 2)}
      fontSize={fontSize}
      rotate={sheet.depth.rot}
      from={[x, y, z]}
      to={[x, y, z + d]}
    />
  )
}
