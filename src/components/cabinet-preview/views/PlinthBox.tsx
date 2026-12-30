import type { ReactNode } from 'react'
import { usePicture } from '@/components/cabinet-preview/contexts'
import type { PlacedPiece } from '@/components/cabinet-preview/logic/drawing-order'
import { railPlace } from '@/components/cabinet-preview/logic/clothes-rails'
import { insideDims } from '@/components/cabinet-preview/logic/inside-dims'
import { dimLabelBox } from '@/components/cabinet-preview/logic/number-boxes'
import { doorAlignedOpeningMm, slidingDoorDimSpans } from '@/components/cabinet-preview/logic/open-spans'
import { placePlinthBox, plinthBox, type PlacedPlinthBox } from '@/components/cabinet-preview/logic/plinth-box'
import { depthSizeNumber } from '@/components/cabinet-preview/logic/sheet'
import { SOFT_STEEL } from '@/components/cabinet-preview/logic/slides'
import { slidingLeafFront, trackSizes } from '@/components/cabinet-preview/logic/sliding-tracks'
import { CaptureOnly } from '@/components/cabinet-preview/parts/capture'
import { CabinetDrawings } from '@/components/cabinet-preview/parts/cards'
import { Fascias } from '@/components/cabinet-preview/parts/Fascias'
import { FrontsOnCabinet } from '@/components/cabinet-preview/parts/Fronts'
import { InsideDims } from '@/components/cabinet-preview/parts/InsideDims'
import { InteriorInOrder } from '@/components/cabinet-preview/parts/Interior'
import { Legend } from '@/components/cabinet-preview/parts/Legend'
import { BackPiece, NailedBack } from '@/components/cabinet-preview/parts/NailedBack'
import { PlacedSketch } from '@/components/cabinet-preview/parts/PlacedSketch'
import { BaseSize, BottomBoard, FrontLegs, UnderTheBottom } from '@/components/cabinet-preview/parts/plinth/Base'
import { MirrorBoard, MirrorBoardSize } from '@/components/cabinet-preview/parts/plinth/MirrorBoard'
import { SlidingDoors, SlidingTracks, TrackSizes } from '@/components/cabinet-preview/parts/plinth/SlidingDoors'
import { OuterLines, OuterNumbers, Size } from '@/components/cabinet-preview/parts/Size'
import type { ViewProps } from '@/components/cabinet-preview/props'
import { SLIDING_BOTTOM_TRACK_MM, topBays } from '@/lib/cabinets'
import { BETWEEN_FACES, Board, BOX_FACES, DimLine, DRAW_DIM, SIDE_LEFT_TOP, SIDE_RIGHT, type DrawFaces } from '@/lib/cabinets/draw-3d'
import { parseMirrorSpec } from '@/lib/cabinets/mirror'
import { formatMm } from '@/lib/utils'

const NAMES: Record<string, string> = { vanity: 'Тоалетка 3D', box: 'Кутия 3D', nightstand: 'Нощно шкафче 3D' }

/** Everything on a plinth, on legs or straight on the floor: nightstand, vanity, section, box and wardrobe. */
export function PlinthBoxPreview({ typeId, view }: { typeId: string; view: ViewProps }) {
  const box = plinthBox(typeId, view.params)
  const { p, layout } = box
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
          top={p.topStyle === 'panel' ? 'Плот' : p.topStyle === 'fascia' ? 'Бленда надолу' : null}
          foot={p.useLegs ? { name: 'Крачета', color: p.colors.leg } : p.noBase ? null : { name: 'Цокъл', color: p.colors.bottom }}
          slidingDoors={box.slidingDoors}
          joints={jointsOf(p.topStyle, box.topInner)}
        />
      }
    >
      <PlinthBoxFront box={box} view={view} />
    </CabinetDrawings>
  )
}

function jointsOf(topStyle: string, topInner: boolean): string {
  if (topStyle === 'fascia') return 'страниците външни на дъното, бленда надолу 3 мм навътре'
  if (topStyle !== 'panel') return 'страниците външни на дъното, отворен корпус отгоре'
  return topInner
    ? 'страниците външни на дъното и плота, плотът между тях'
    : 'страниците външни на дъното, плотът външен върху страниците, ъгълчета отвътре'
}

function PlinthBoxFront({ box: cabinet, view }: { box: ReturnType<typeof plinthBox>; view: ViewProps }) {
  const { marks, model, coveredTop, hideDoors } = usePicture()
  const box = placePlinthBox(cabinet, view, { marks, coveredTop })
  const { p, m, layout, knee, T, W, sheet, cam, zSide, zBack, sideY, innerTopY, bottomY, frame } = box
  const { topY, floor, font } = sheet
  const { colors: wood } = p
  const inside = insideOf(box, view, model)
  const rows = marks ? inside.rowsBelow : 0
  // With a cabinet on top the overall width moves under this one, below the inner widths, so the
  // two numbers never sit on each other.
  const coveredY = floor + rows + font * 0.75
  const below = (marks ? Math.max(52, box.baseFont * 0.85) : 16) + (coveredTop ? font * 1.25 : 0) + rows
  const fronts = { openDoors: view.openDoors, color: view.frontColor }
  const overlayFronts = view.showFronts && <FrontsOnCabinet frame={frame} layer="overlay" {...fronts} />
  const slidingDoors = view.showFronts && !hideDoors && <SlidingDoors box={box} open={view.openDoors} color={view.frontColor} />
  const side = { z: zSide, w: T, d: m.sideD, color: wood.side, cam }
  const top = { y: topY, w: m.topW, h: T, d: m.topD, color: wood.rail, pick: 'top', cam }

  return (
    <PlacedSketch
      sheet={sheet}
      frame={frame}
      below={below}
      frontZ={zSide}
      label={NAMES[box.typeId] ?? (m.sliding ? 'Гардероб 3D' : 'Секция 3D')}
      appliances={{ layout, floor: bottomY, front: zSide, depth: m.sideD }}
    >
      {p.useLegs && <FrontLegs box={box} />}
      {knee && <MirrorBoard box={box} mirror={parseMirrorSpec(view.params.boardMirror)} />}
      {p.hasBack && <Back box={box} color={view.backColor} />}
      {/* The back is nailed behind the bottom, so the bottom is drawn over it. */}
      {m.bottomOuter && <Board x={0} y={bottomY} z={0} w={W} h={T} d={p.depth} color={wood.bottom} pick="bottom" cam={cam} faces={BOX_FACES} />}
      <Board x={0} y={innerTopY} h={box.innerH} {...side} pick="side-left" faces={{ right: true }} />
      <UnderTheBottom box={box} />
      {p.hangers && <Hangers box={box} />}
      <Board x={0} y={sideY} h={m.sideH} {...side} pick="side-left" faces={{ front: true }} />
      {!m.coveringTop && <Board x={0} y={topY} h={T} {...side} pick="side-left" faces={SIDE_LEFT_TOP} />}
      {!m.bottomOuter && !knee && <BottomBoard box={box} x={T} w={m.bottomW} pick="bottom" backEdge />}

      <InteriorInOrder
        frame={frame}
        depth={m.partitionD}
        movable={{ z: box.zShelf, d: m.shelfD }}
        colors={wood}
        page={(specIndex) => pageOf(box, specIndex)}
        others={cupboardBoards(box)}
        runnersTo={zBack}
        fronts={view.showFronts ? fronts : null}
        paperH={sheet.vbH(below)}
      />

      {/* Behind sliding doors the outer drawer fronts stand over the dividers. */}
      {m.sliding && overlayFronts}
      {m.sliding && <SlidingTracks box={box} />}
      {/* Closed, they stand between the sides: the right side comes in front of their edge. */}
      {!view.openDoors && slidingDoors}
      <Board x={W - T} y={sideY} h={m.sideH} {...side} pick="side-right" faces={SIDE_RIGHT} />
      {p.topStyle === 'fascia' && <Fascias bays={topBays(layout, m.innerW, m.innerH, true)} T={T} y={topY} z={zSide} h={p.railWidth} color={wood.rail} cam={cam} />}
      {m.innerTopPanel && <Board x={T} z={zSide} {...top} faces={BETWEEN_FACES} />}
      {/* Before the top: it lies over them and hides their upper edge. */}
      {!m.sliding && overlayFronts}
      {m.coveringTop && <Board x={0} z={0} {...top} faces={BOX_FACES} />}

      {marks && m.sliding && view.showDimLines && <TrackSizes box={box} />}
      {view.openDoors && slidingDoors}

      {marks && (
        <>
          <InsideDims {...inside} />
          {knee && <MirrorBoardSize box={box} />}
          <OuterNumbers sheet={sheet} coveredY={coveredY} z={zSide} />
          <BoardSizes box={box} bottomX={inside.bottomX} />
          <BaseSize box={box} />
          {view.showDimLines && <OuterLines sheet={sheet} coveredY={coveredY} />}
        </>
      )}
    </PlacedSketch>
  )
}

/** Where a page from the bottom to the top stands. */
function pageOf(box: PlacedPlinthBox, specIndex: number) {
  const { m, T, knee, sideY, zPage: z } = box
  const d = m.partitionD
  // Beside the opening for the legs they are the sides of the cupboards and reach the floor.
  if (knee && specIndex < knee.pagesToFloor) return { y: sideY, z, h: m.sideH, d }
  const under = railedCupboards(box) ? T : 0
  return { y: box.innerTopY + under, z, h: box.innerH - under, d }
}

/** The sizes inside this cabinet, clear of the numbers of its bottom and of its tracks. */
function insideOf(box: PlacedPlinthBox, view: ViewProps, model: boolean) {
  const { p, m, T, sheet, frame, cam, small, zSide } = box
  const { lower, inset } = trackSizes(box)
  const threeDoors = m.sliding && p.slidingEdges.length >= 3
  return insideDims({
    sheet, frame, innerH: m.innerH, fontSize: small,
    depths: {
      front: zSide, bottom: m.bottomOuter ? 0 : zSide, fixed: box.pageZ, shelf: box.zShelf,
      top: m.coveringTop ? 0 : zSide, openTop: !m.hasTopPanel,
    },
    railAt: (rail) => railPlace(frame, m.partitionD, model, rail),
    page: (specIndex) => pageOf(box, specIndex),
    openings: view.showOpeningDims,
    doorWidths: view.showFronts ? slidingDoorDimSpans(box.leaves, (leaf, edge) => slidingLeafFront(box, leaf, edge)) : [],
    widthOf: threeDoors ? (span) => doorAlignedOpeningMm(span, m.innerW, T) : undefined,
    rows: true,
    floorTrack: m.sliding ? SLIDING_BOTTOM_TRACK_MM : 0,
    written:
      m.sliding && view.showDimLines
        ? [lower, inset].map((size) => {
            const at = depthSizeNumber(cam, size, small)
            return dimLabelBox(at.x, at.y, formatMm(size.d), small, false)
          })
        : [],
    bottomNumber: box.knee ? undefined : { ...cam.proj(...bottomMiddle(box)), label: formatMm(m.bottomW) },
  })
}

/** The middle of the bottom's front edge. */
function bottomMiddle({ m, T, W, zSide, bottomY }: PlacedPlinthBox): [number, number, number] {
  return [W / 2, bottomY + T / 2, m.bottomOuter ? 0 : zSide]
}

/** On the boards themselves: how deep the side and a set-back divider are, how wide the bottom or the opening for the legs is. */
function BoardSizes({ box, bottomX }: { box: PlacedPlinthBox; bottomX: number }) {
  const { m, layout, knee, T, W, sheet, cam, small, zSide, zPage, sideY } = box
  const rotate = sheet.depth.rot
  const sideAt = sideY + m.sideH * 0.4
  const sideNumber = cam.proj(W, sideAt, zSide + m.sideD / 2)
  const [, bottomAt, bottomZ] = bottomMiddle(box)
  const bottomX0 = m.bottomOuter ? 0 : T
  const page = layout.partitions.at(-1)
  const pageX = T + (page?.xRight ?? 0)
  // A page under a shelf ends there: its number is on the page, not over it.
  const pageH = page?.riseMm ?? box.innerH
  const pageAt = box.bottomY - pageH + Math.max(56, pageH * 0.16)
  const pageNumber = cam.proj(pageX, pageAt, zPage + m.partitionD / 2)
  const [a, b] = [cam.proj(pageX, pageAt, zPage), cam.proj(pageX, pageAt, zPage + m.partitionD)]
  const kneeAt = (sideY + sheet.floor) / 2
  return (
    <>
      <Size label={m.sideD} at={{ x: sideNumber.x + 10, y: sideNumber.y }} fontSize={small} rotate={rotate} from={[W + 16, sideAt, zSide]} to={[W + 16, sideAt, zSide + m.sideD]} />
      {page && m.partitionD + 0.5 < m.sideD && (
        <g stroke={DRAW_DIM} fill={DRAW_DIM}>
          <DimLine x1={a.x} y1={a.y} x2={b.x} y2={b.y} />
          <Size label={m.partitionD} at={{ x: pageNumber.x + 12, y: pageNumber.y }} fontSize={small} rotate={rotate} from={[pageX, pageAt, zPage]} to={[pageX, pageAt, zPage + m.partitionD]} />
        </g>
      )}
      {knee ? (
        <Size label={`отвор ${formatMm(knee.w)}`} at={cam.proj(knee.x + knee.w / 2, kneeAt, zSide)} fontSize={small} from={[knee.x, kneeAt, zSide]} to={[knee.x + knee.w, kneeAt, zSide]} />
      ) : (
        <Size label={m.bottomW} at={{ x: bottomX, y: cam.proj(...bottomMiddle(box)).y }} fontSize={small} from={[bottomX0, bottomAt, bottomZ]} to={[bottomX0 + m.bottomW, bottomAt, bottomZ]} />
      )}
    </>
  )
}

/** The hardboard: over the whole cabinet, or a piece on each cupboard of a vanity. */
function Back({ box: { m, p, layout, knee, T, W, cam, sheet, zBack }, color }: { box: PlacedPlinthBox; color: string }) {
  const back = { y: sheet.topY, z: zBack, h: p.height - m.supportH, color, cam }
  if (!knee) return <NailedBack {...back} W={W} layout={layout} T={T} />
  return knee.backs.map((span) => <BackPiece key={span.x} {...back} x={span.x} w={span.w} pick={`back-${Math.round(span.x)}`} />)
}

/** The two hangers in the upper corners. Only in the 3D picture. */
function Hangers({ box: { T, W, innerTopY, zBack } }: { box: PlacedPlinthBox }) {
  return [T, W - T - 36].map((x) => (
    <CaptureOnly key={x} solid={{ kind: 'box', x, y: innerTopY, z: zBack - 22, w: 36, h: 62, d: 16, color: SOFT_STEEL, metal: true, assembly: 'detail' }} />
  ))
}

/** With a cupboard on each side of the opening every one is its own box: a front and a back rail between its sides, under the top. */
function railedCupboards({ knee }: PlacedPlinthBox): boolean {
  return knee?.cupboards.length === 2
}

/** The boards of a vanity with an opening for the legs: every cupboard has its own plinth, bottom and rails. */
function cupboardBoards(box: PlacedPlinthBox): PlacedPiece[] {
  const { p, m, knee, T, W, cam, sheet, zSide, zBack, sideY, bottomY } = box
  if (!knee) return []
  const { colors: wood } = p
  const out: PlacedPiece[] = []
  const add = (key: string, at: Omit<PlacedPiece, 'key' | 'node'>, node: ReactNode) => out.push({ key, ...at, node })
  const board = (key: string, at: Omit<PlacedPiece, 'key' | 'node'>, color: string, faces: DrawFaces, pick = key) =>
    add(key, at, <Board {...at} color={color} pick={pick} cam={cam} faces={faces} />)

  board('fascia-knee', { x: knee.x, y: sideY, z: zBack - T, w: knee.w, h: box.kneeBoardH, d: T }, wood.rail, { front: true })
  if (p.useLegs) return out
  for (const { x, w } of knee.cupboards) {
    const at = Math.round(x)
    const ends = { front: true, top: true, right: !(Math.abs(x + w - (W - T)) < 1), left: !(Math.abs(x - T) < 1) }
    const plinth = { x, y: sheet.floor - p.plinthHeight, w, h: p.plinthHeight, d: T }
    if (p.plinthCount === 2) board(`plinth-back-${at}`, { ...plinth, z: m.backPlinthZ }, wood.bottom, ends, `plinth-${at}`)
    board(`plinth-${at}`, { ...plinth, z: m.plinthZ }, wood.bottom, ends)
    add(`bottom-${at}`, { x, y: bottomY, z: zSide, w, h: T, d: m.bottomD }, <BottomBoard box={box} x={x} w={w} pick={`bottom-${at}`} />)
    if (railedCupboards(box)) {
      const rail = { x, y: sideY, w, h: T, d: Math.min(p.railWidth, m.sideD / 2) }
      board(`rail-back-${at}`, { ...rail, z: zBack - rail.d }, wood.rail, BETWEEN_FACES)
      board(`rail-front-${at}`, { ...rail, z: zSide }, wood.rail, BETWEEN_FACES)
    }
  }
  return out
}
