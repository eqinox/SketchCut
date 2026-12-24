import { useContext } from 'react'
import { parsePartColors } from '@/lib/cabinets/colors'
import { DISHWASHER_FRONT_FROM_FLOOR_MM, dishwasherOpening, parseDishwasherParams } from '@/lib/cabinets/dishwasher'
import { usePiecePaint } from '@/lib/cabinets/draw-3d'
import { KITCHEN_BASE_DOOR_TOP_GAP } from '@/lib/cabinets/materials'
import { PullChoiceContext } from '@/lib/cabinets/pulls'
import { useCaptureSolid, type SceneSolid } from '@/lib/cabinets/scene-solids'

type BoxSolid = Extract<SceneSolid, { kind: 'box' }>

function Part(solid: Omit<BoxSolid, 'kind'>) {
  useCaptureSolid({ kind: 'box', ...solid })
  return null
}

const WHITE = '#eef0f1'
const TUB = '#b4b9bd'
const DARK = '#2b2d30'
const WIRE = '#8c9196'

/** A dishwasher with its door, its front when it is built in, and the leg under the worktop's end. Only for the 3D. */
export function DishwasherSolid({ params, frontColor }: { params: Record<string, unknown>; frontColor?: string }) {
  const p = parseDishwasherParams(params)
  const colors = parsePartColors(params.colors)
  const T = p.thickness
  const x = p.legLeft ? T : 0
  const w = dishwasherOpening(params)
  const left = usePiecePaint('leg-left', colors.side).color
  const right = usePiecePaint('leg-right', colors.side).color
  const front = usePiecePaint('door-full', frontColor ?? colors.side).color
  const pulls = useContext(PullChoiceContext)
  const key = 'dishwasher'
  const sku = p.builtIn ? (pulls?.skuFor(key) ?? 'none') : 'none'
  const kick = DISHWASHER_FRONT_FROM_FLOOR_MM
  const bottom = p.height - kick
  // The controls of a standing machine are over its door; a built-in one has them hidden.
  const controls = p.builtIn ? 0 : 100
  const top = p.builtIn ? KITCHEN_BASE_DOOR_TOP_GAP : 4 + controls
  const doorT = p.builtIn ? T : 30
  const deep = p.depth - 20
  useCaptureSolid({
    kind: 'door',
    hingeX: x + 1.5,
    y: top,
    z: -doorT,
    width: w - 3,
    height: bottom - top - (p.builtIn ? 2 : 0),
    thickness: doorT,
    side: 'left',
    drops: true,
    openDeg: 90,
    color: p.builtIn ? front : WHITE,
    hingeFromTop: [],
    soft: true,
    ...(p.builtIn ? { piece: 'door-full' } : {}),
    pull: sku === 'none' ? undefined : { key, sku, place: pulls?.place },
  })
  const rack = (y: number) => {
    const inner = { x: x + 30, w: w - 60, z: 30, d: deep - 90 }
    return [
      ...[0, 1].map((i) => <Part key={`${y}-s${i}`} x={inner.x + i * (inner.w - 6)} y={y} z={inner.z} w={6} h={6} d={inner.d} color={WIRE} metal />),
      ...Array.from({ length: 8 }, (_, i) => (
        <Part key={`${y}-c${i}`} x={inner.x} y={y} z={inner.z + (i * (inner.d - 6)) / 7} w={inner.w} h={6} d={6} color={WIRE} metal />
      )),
    ]
  }
  return (
    <>
      {p.legLeft && <Part x={0} y={0} z={0} w={T} h={p.height} d={p.depth} color={left} piece="leg-left" />}
      {p.legRight && <Part x={p.width - T} y={0} z={0} w={T} h={p.height} d={p.depth} color={right} piece="leg-right" />}
      <Part x={x + 1} y={4} z={0} w={w - 2} h={16} d={deep} color={p.builtIn ? TUB : WHITE} />
      <Part x={x + 1} y={20} z={0} w={18} h={bottom - 20} d={deep} color={TUB} rearColor={WHITE} />
      <Part x={x + w - 19} y={20} z={0} w={18} h={bottom - 20} d={deep} color={TUB} rearColor={WHITE} />
      <Part x={x + 19} y={20} z={deep - 18} w={w - 38} h={bottom - 20} d={18} color={TUB} />
      <Part x={x + 19} y={bottom - 18} z={0} w={w - 38} h={18} d={deep - 18} color={TUB} />
      <Part x={x + 4} y={bottom} z={50} w={w - 8} h={kick} d={deep - 50} color={DARK} />
      {controls > 0 && (
        <>
          <Part x={x + 1.5} y={4} z={-doorT} w={w - 3} h={controls - 3} d={doorT} color={WHITE} />
          <Part x={x + w / 2 - 55} y={36} z={-doorT - 2} w={110} h={30} d={2} color={DARK} />
          <Part x={x + 40} y={43} z={-doorT - 3} w={16} h={16} d={3} color={TUB} metal />
        </>
      )}
      {rack(p.height * 0.36)}
      {rack(p.height * 0.68)}
    </>
  )
}
