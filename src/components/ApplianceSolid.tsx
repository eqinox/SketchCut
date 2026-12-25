import { appliancePlaces, type ApplianceKind } from '@/lib/cabinets/appliances'
import { FRIDGE_SIDE_BY_SIDE_MM, parseFridgeParams, type FridgeLook } from '@/lib/cabinets/fridge'
import { useCaptureSolid, type SceneSolid } from '@/lib/cabinets/scene-solids'
import type { InteriorLayout } from '@/lib/cabinets/zones'

type BoxSolid = Extract<SceneSolid, { kind: 'box' }>
type DoorSolid = Extract<SceneSolid, { kind: 'door' }>

// What stands before the cabinet is metal or glass: its own inside is measured by the rest.
function Part(solid: Omit<BoxSolid, 'kind' | 'assembly'>) {
  useCaptureSolid({ kind: 'box', assembly: 'detail', metal: solid.color === STEEL || solid.color === WIRE, ...solid })
  return null
}

function Door(solid: Omit<DoorSolid, 'kind' | 'openDeg' | 'hingeFromTop'> & { openDeg?: number }) {
  useCaptureSolid({ kind: 'door', openDeg: 90, hingeFromTop: [], soft: true, appliance: true, ...solid })
  return null
}

const STEEL = '#c6cacd'
const BLACK = '#17191b'
const CAVITY = '#3a3d41'
const WIRE = '#9ba0a4'
const INSIDE = '#f1f4f5'
/** The front of a built-in one stands this far before the cabinet's edges, like the doors beside it. */
const FRONT_MM = 20

type Spot = { x: number; y: number; w: number; h: number; z: number; d: number }

/** An empty box open to the front, made of thin walls. */
function Shell({ x, y, z, w, h, d, t, color }: Spot & { t: number; color: string }) {
  return (
    <>
      <Part x={x} y={y} z={z} w={w} h={t} d={d} color={color} />
      <Part x={x} y={y + h - t} z={z} w={w} h={t} d={d} color={color} />
      <Part x={x} y={y + t} z={z} w={t} h={h - 2 * t} d={d} color={color} />
      <Part x={x + w - t} y={y + t} z={z} w={t} h={h - 2 * t} d={d} color={color} />
      <Part x={x + t} y={y + t} z={z + d - t} w={w - 2 * t} h={h - 2 * t} d={t} color={color} />
    </>
  )
}

/** The oven stands on the place's bottom; its front covers the sides' edges. */
function Oven({ x, y, w, h, z, d }: Spot) {
  const face = { w: Math.min(w + 31, 595), h: Math.min(h - 4, 595) }
  const fx = x + (w - face.w) / 2
  const fy = y + h - face.h - 2
  const panel = 105
  const body = { w: Math.min(w - 4, 556), h: face.h - 20, d: Math.min(d - 20, 540) }
  const bx = x + (w - body.w) / 2
  return (
    <>
      <Shell x={bx} y={fy + 10} z={z} w={body.w} h={body.h} d={body.d} t={30} color={CAVITY} />
      {/* Behind the controls. */}
      <Part x={bx + 30} y={fy + 40} z={z} w={body.w - 60} h={panel - 34} d={body.d - 30} color={CAVITY} />
      <Part x={fx} y={fy} z={z - FRONT_MM} w={face.w} h={panel} d={FRONT_MM} color={STEEL} />
      <Part x={fx + face.w / 2 - 70} y={fy + 32} z={z - FRONT_MM - 1} w={140} h={42} d={1} color={BLACK} glass />
      {[95, face.w - 95].map((at) => (
        <Part key={at} x={fx + at - 21} y={fy + panel / 2 - 21} z={z - FRONT_MM - 22} w={42} h={42} d={22} color={WIRE} round="z" />
      ))}
      {[0.42, 0.7].flatMap((at) => [
        <Part key={`${at}-f`} x={bx + 32} y={fy + face.h * at} z={z + 20} w={body.w - 64} h={5} d={5} color={WIRE} />,
        ...Array.from({ length: 9 }, (_, i) => (
          <Part key={`${at}-${i}`} x={bx + 50 + (i * (body.w - 105)) / 8} y={fy + face.h * at} z={z + 20} w={4} h={4} d={body.d - 80} color={WIRE} />
        )),
      ])}
      <Door hingeX={fx} y={fy + panel + 3} z={z - FRONT_MM} width={face.w} height={face.h - panel - 3} thickness={FRONT_MM} side="left" drops color={BLACK} glass bar="flat" />
    </>
  )
}

/** A built-in microwave: its frame closes the place, the door is on the left of the controls. */
function Microwave({ x, y, w, h, z, d }: Spot) {
  const face = { w: Math.min(w + 31, 595), h: Math.min(h - 4, 385) }
  const fx = x + (w - face.w) / 2
  const fy = y + h - face.h - 2
  const controls = 120
  const deep = Math.min(d - 20, 340)
  return (
    <>
      <Shell x={fx + 24} y={fy + 12} z={z} w={face.w - controls - 24} h={face.h - 24} d={deep} t={20} color={INSIDE} />
      <Part x={fx + face.w - controls + 2} y={fy + 12} z={z} w={controls - 26} h={face.h - 24} d={deep} color={CAVITY} />
      <Part x={fx + face.w - controls} y={fy} z={z - FRONT_MM} w={controls} h={face.h} d={FRONT_MM} color={STEEL} />
      <Part x={fx + face.w - controls + 18} y={fy + 36} z={z - FRONT_MM - 1} w={controls - 36} h={34} d={1} color={BLACK} glass />
      {[0.45, 0.72].map((at) => (
        <Part key={at} x={fx + face.w - controls / 2 - 20} y={fy + face.h * at - 20} z={z - FRONT_MM - 18} w={40} h={40} d={18} color={WIRE} round="z" />
      ))}
      <Part x={fx + (face.w - controls) / 2 - 122} y={fy + face.h - 40} z={z + deep / 2 - 122} w={245} h={6} d={245} color={WIRE} round="y" />
      <Door hingeX={fx} y={fy} z={z - FRONT_MM} width={face.w - controls - 2} height={face.h} thickness={FRONT_MM} side="left" color={BLACK} glass bar="upright" />
    </>
  )
}

/** The inside of a fridge: shelves above, the freezer's drawers below. */
function FridgeInside({ x, y, w, h, z, d, split, color }: Spot & { split: number; color: string }) {
  const t = 35
  const drawers = split > 0 ? Math.max(1, Math.round((split - t) / 230)) : 0
  const upper = h - split
  return (
    <>
      <Shell x={x} y={y} z={z} w={w} h={h} d={d} t={t} color={color} />
      <Part x={x + t} y={y + t} z={z + d - t - 4} w={w - 2 * t} h={h - 2 * t} d={4} color={INSIDE} />
      {[x + t, x + w - t - 3].map((at) => (
        <Part key={at} x={at} y={y + t} z={z + 2} w={3} h={h - 2 * t} d={d - t - 6} color={INSIDE} />
      ))}
      {split > 0 && <Part x={x + t} y={y + upper - t / 2} z={z} w={w - 2 * t} h={t} d={d - t} color={INSIDE} />}
      {[0.28, 0.48, 0.68].map((at) => (
        <Part key={at} x={x + t + 3} y={y + upper * at} z={z + 60} w={w - 2 * t - 6} h={6} d={d - t - 70} color="#dfe9ea" />
      ))}
      <Part x={x + t + 6} y={y + upper - t / 2 - 170} z={z + 50} w={w - 2 * t - 12} h={160} d={d - t - 70} color="#e4eaeb" />
      {Array.from({ length: drawers }, (_, i) => {
        const room = split - t * 1.5
        return <Part key={i} x={x + t + 6} y={y + upper + t / 2 + (i * room) / drawers + 6} z={z + 30} w={w - 2 * t - 12} h={room / drawers - 12} d={d - t - 40} color="#e4eaeb" />
      })}
    </>
  )
}

/** The appliances in a cabinet's places. `floor` is the top of the cabinet's bottom in its drawing, `front` the edge of its sides. */
export function ApplianceSolids({ typeId, params, layout, floor, front, depth }: { typeId: string; params: Record<string, unknown>; layout: InteriorLayout; floor: number; front: number; depth: number }) {
  const T = typeof params.thickness === 'number' ? params.thickness : 18
  return (
    <>
      {appliancePlaces(typeId, params).map((place) => {
        const zone = layout.zones.find((item) => item.id === place.id)
        if (!place.kind || !zone) return null
        const spot = { x: T + zone.x0, y: floor - zone.y1, w: zone.innerW, h: zone.innerH, z: front, d: depth }
        return <OneAppliance key={place.id} kind={place.kind} spot={spot} />
      })}
    </>
  )
}

function OneAppliance({ kind, spot }: { kind: ApplianceKind; spot: Spot }) {
  if (kind === 'oven') return <Oven {...spot} />
  if (kind === 'microwave') return <Microwave {...spot} />
  // Behind the cabinet's door there is no second one: it would only hide the inside.
  const h = Math.min(spot.h - 10, 1780)
  const w = Math.min(spot.w - 10, 556)
  return (
    <FridgeInside x={spot.x + (spot.w - w) / 2} y={spot.y + spot.h - h} w={w} h={h} z={spot.z + 5} d={Math.min(spot.d - 30, 545)} split={h > 1500 ? h * 0.36 : 0} color="#dfe3e5" />
  )
}

const LOOK: Record<FridgeLook, string> = { white: '#f2f4f5', steel: STEEL, dark: '#2a2c2f' }

/** A fridge standing on its own. Only for the 3D. */
export function FridgeSolid({ params }: { params: Record<string, unknown> }) {
  const p = parseFridgeParams(params)
  const color = LOOK[p.look]
  const metal = p.look === 'steel'
  const wide = p.width >= FRIDGE_SIDE_BY_SIDE_MM
  const doorT = 60
  const foot = 30
  const h = p.height - foot
  const body = p.depth - doorT - 5
  // Low ones have a single door; the rest a fridge above and a freezer below.
  const split = wide || p.height < 1300 ? 0 : Math.round(h * 0.36)
  const half = p.width / 2
  // The doors are in the typed depth: the body starts behind them.
  const z = doorT + 5
  const door = { z: 0, thickness: doorT, color, metal, bar: 'upright' as const }
  return (
    <>
      <FridgeInside x={0} y={0} w={p.width} h={h} z={z} d={body} split={split} color={color} />
      <Part x={12} y={h} z={z + 30} w={p.width - 24} h={foot} d={body - 60} color={BLACK} />
      {wide ? (
        <>
          <Part x={half - 20} y={35} z={z} w={40} h={h - 70} d={body - 40} color={INSIDE} />
          <Door {...door} hingeX={0} y={0} width={half - 2} height={h} side="left" />
          <Door {...door} hingeX={p.width} y={0} width={half - 2} height={h} side="right" />
        </>
      ) : (
        <>
          <Door {...door} hingeX={p.hinge === 'left' ? 0 : p.width} y={0} width={p.width} height={h - split - 3} side={p.hinge} barAt={split > 0 ? 'bottom' : undefined} />
          {split > 0 && <Door {...door} hingeX={p.hinge === 'left' ? 0 : p.width} y={h - split + 3} width={p.width} height={split - 3} side={p.hinge} barAt="top" />}
        </>
      )}
    </>
  )
}
