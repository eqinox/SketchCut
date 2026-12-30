import type { PlacedPlinthBox } from '@/components/cabinet-preview/logic/plinth-box'
import { Size } from '@/components/cabinet-preview/parts/Size'
import { Board, BOX_FACES, DimLine, DRAW_DIM, DRAW_STROKE } from '@/lib/cabinets/draw-3d'

const legZ = (T: number) => Math.max(16, T)

/** The two front legs. */
export function FrontLegs({ box: { p, m, T, W, cam, sheet } }: { box: PlacedPlinthBox }) {
  const w = Math.max(18, T * 1.2)
  const inset = Math.max(28, W * 0.08)
  const leg = { y: sheet.floor - m.supportH, z: legZ(T), w, h: m.supportH, d: Math.max(w, 42), color: p.colors.leg, cam, faces: BOX_FACES }
  return (
    <>
      <Board {...leg} x={inset} pick="leg-left" />
      <Board {...leg} x={W - inset - w} pick="leg-right" />
    </>
  )
}

/** What is under the bottom, between the sides: the plinths and the inside of the left side. */
export function UnderTheBottom({ box }: { box: PlacedPlinthBox }) {
  const { p, m, T, cam, sheet: { floor }, zSide, bottomY, knee } = box
  const side = { x: 0, z: zSide, w: T, color: p.colors.side, pick: 'side-left', cam, faces: { right: true }, strokeWidth: 0 }
  if (m.noBase) return m.bottomRaise > 0 ? <Board {...side} y={floor - m.bottomRaise} h={m.bottomRaise} d={m.sideD} /> : null
  const h = p.plinthHeight
  if (p.useLegs || !(h > 0)) return null
  // No bottom and no plinth in the opening for the legs: the side is seen down to the floor.
  const seenToFloor = knee && !knee.cupboards.some((span) => Math.abs(span.x - T) < 1)
  // The second plinth stands at the back, drawn first so the front one covers it. A vanity's
  // cupboards have their own, among the other boards.
  const plinths = knee ? [] : p.plinthCount === 2 ? [m.backPlinthZ, m.plinthZ] : [m.plinthZ]
  return (
    <>
      {seenToFloor
        ? <Board {...side} y={bottomY} h={floor - bottomY} d={m.sideD} />
        : <Board {...side} y={floor - h} h={h} d={m.plinthInset} />}
      {plinths.map((z) => (
        <Board key={z} x={T} y={floor - h} z={z} w={m.plinthLength} h={h} d={T} color={p.colors.bottom} pick="plinth" cam={cam} faces={{ front: true, top: true }} />
      ))}
    </>
  )
}

/** The bottom between the sides: its top face without lines, so only its front and its back edge are drawn. */
export function BottomBoard({ box: { p, m, T, cam, zSide, bottomY }, x, w, pick, backEdge = false }: {
  box: PlacedPlinthBox
  x: number
  w: number
  pick: string
  backEdge?: boolean
}) {
  const board = { x, y: bottomY, z: zSide, w, h: T, color: p.colors.bottom, pick, cam }
  const a = cam.proj(x, bottomY, zSide + m.bottomD)
  const b = cam.proj(x + w, bottomY, zSide + m.bottomD)
  return (
    <>
      <Board {...board} d={m.bottomD} faces={{ top: true }} strokeWidth={0} />
      <Board {...board} d={1} faces={{ front: true }} />
      {backEdge && <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={DRAW_STROKE} strokeWidth={1.1} />}
    </>
  )
}

/** How high the plinth or the legs are, left of the cabinet. */
export function BaseSize({ box: { m, T, sheet, baseFont: font, tall } }: { box: PlacedPlinthBox }) {
  const h = m.supportH
  if (!(h > 0)) return null
  const { floor } = sheet
  const x = sheet.ox - Math.max(34, font * 0.75)
  const tick = Math.max(10, font * 0.22)
  const lift = tall ? Math.max(24, font * 0.75) : 12
  return (
    <g stroke={DRAW_DIM} fill={DRAW_DIM}>
      {[floor - h, floor].map((y) => <line key={y} x1={x - tick} y1={y} x2={x + tick} y2={y} strokeWidth={2} />)}
      <DimLine x1={x} y1={floor - h} x2={x} y2={floor} />
      <Size label={h} at={{ x: x - font * 0.28, y: floor - h / 2 - lift }} fontSize={font} rotate={-90} from={[-28, floor - h, legZ(T)]} to={[-28, floor, legZ(T)]} />
    </g>
  )
}
