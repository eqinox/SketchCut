import type { Duct } from '@/lib/cabinets/duct'
import { type KitchenWallParams } from '@/lib/cabinets/kitchen-wall'
import { useCaptureSolid, type SceneSolid } from '@/lib/cabinets/scene-solids'

type BoxSolid = Extract<SceneSolid, { kind: 'box' }>

// All of it counts as metal: the cabinet's own inside is measured only by its boards.
function Part(solid: Omit<BoxSolid, 'kind' | 'metal' | 'assembly'>) {
  useCaptureSolid({ kind: 'box', metal: true, assembly: 'detail', ...solid })
  return null
}

const STEEL = '#c6cacd'
const FILTER = '#83888c'
const DARK = '#1d1f22'
const LAMP = '#fdf6df'
const PIPE = '#d3d6d8'
/** How high a built-in hood is inside the cabinet, and how far its rim goes past the opening. */
const BUILT_IN_BODY_MM = 180
const RIM_MM = 12

/** The hood's pipe where it goes through this cabinet, bent toward the hole in the wall. */
export function DuctSolid({ duct, floor, depth }: { duct: Duct; floor: number; depth: number }) {
  const r = duct.dia / 2
  return (
    <>
      {duct.paths.map(({ points }, i) => {
        const at = points.map((point) => [point.x, floor - point.y, depth - point.b] as const)
        const min = [0, 1, 2].map((axis) => Math.min(...at.map((point) => point[axis]!)) - r)
        const size = [0, 1, 2].map((axis) => Math.max(...at.map((point) => point[axis]!)) + r - min[axis]!)
        return (
          <Part
            key={i}
            x={min[0]!}
            y={min[1]!}
            z={min[2]!}
            w={size[0]!}
            h={size[1]!}
            d={size[2]!}
            color={PIPE}
            tube={{ r, points: at.map((point) => [point[0] - min[0]!, point[1] - min[1]!, point[2] - min[2]!]) }}
          />
        )
      })}
    </>
  )
}

/**
 * The hood of a wall cabinet and its pipe up through the shelves. Bought by the client: only for the 3D.
 * `top` and `floor` are the cabinet's upper and lower edge in its drawing.
 */
export function HoodSolid({ p, top, floor, depth }: { p: KitchenWallParams; top: number; floor: number; depth: number }) {
  const T = p.thickness
  const builtIn = p.hoodShape === 'rect'
  // A built-in one is inside the cabinet: only its rim shows below. The other hangs whole under it, its front level with the doors.
  const w = builtIn ? Math.min(p.width - 4, p.hoodRectW + RIM_MM * 2) : p.width - 2
  const deep = Math.min(depth - 4, p.hoodRectD + RIM_MM * 2)
  // The light's channel runs behind a built-in one: its rim ends before it.
  const d = builtIn ? Math.min(deep, p.led ? (depth + deep) / 2 - 29 : deep) : depth + T
  const h = builtIn ? 4 : p.hoodHeight - 3
  const x = (p.width - w) / 2
  const z = builtIn ? (depth - deep) / 2 : depth - d
  const under = floor + h
  const duct = p.hoodDiameter
  const body = builtIn ? Math.min(BUILT_IN_BODY_MM, p.height - T * 2) : 0
  const pipeEnd = builtIn ? floor - T - body : floor
  const filters = p.hoodMotors
  const filterW = (w - 50 - (filters - 1) * 12) / filters
  return (
    <>
      <Part x={x} y={floor} z={z} w={w} h={h} d={d} color={STEEL} hangs />
      {Array.from({ length: filters }, (_, i) => (
        <Part key={i} x={x + 25 + i * (filterW + 12)} y={under} z={z + d * 0.32} w={filterW} h={3} d={d * 0.55} color={FILTER} hangs />
      ))}
      {[0.2, 0.8].map((at) => (
        <Part key={at} x={x + w * at - 20} y={under} z={z + d * 0.16 - 20} w={40} h={3} d={40} color={LAMP} round="y" hangs />
      ))}
      {!builtIn && (
        <>
          <Part x={x + w / 2 - 75} y={under - 34} z={z - 1} w={150} h={22} d={1} color={DARK} hangs />
          {[-45, -15, 15, 45].map((shift) => (
            <Part key={shift} x={x + w / 2 + shift - 5} y={under - 28} z={z - 3} w={10} h={10} d={2} color={STEEL} round="z" hangs />
          ))}
        </>
      )}
      {builtIn && (
        <Part x={(p.width - p.hoodRectW) / 2 + 2} y={floor - T - body} z={(depth - p.hoodRectD) / 2 + 2} w={p.hoodRectW - 4} h={body} d={p.hoodRectD - 4} color={STEEL} />
      )}
      {!p.duct && pipeEnd - top - T > 10 && (
        <Part x={p.width / 2 - duct / 2} y={top + T} z={depth / 2 - duct / 2} w={duct} h={pipeEnd - top - T} d={duct} color={PIPE} round="y" />
      )}
    </>
  )
}
