import { Box3, Matrix4, Vector3, type Mesh } from 'three'
import { OBB } from 'three/addons/math/OBB.js'

/**
 * Boxes for telling when moving fronts run into something: a drawer into a door that is not
 * open far enough, a door into an open drawer, a hinge, a wall or the next cabinet.
 *
 * Every part is an oriented box (its own shape turned with it), so a door at 45° is a thin slab
 * at 45°, not the big square around it.
 */

const local = new Matrix4()
const centre = new Vector3()
const ax = new Vector3()
const ay = new Vector3()
const az = new Vector3()

/** Parts smaller than this (screws, slots) are left out: they never decide a stop. */
const SMALLEST_MM = 3

/**
 * The box of a mesh in the frame given by `frameInverse` (the room's furniture frame), made a
 * little smaller by `shrink` on every side, so parts that only touch (a door flush with the
 * wall, two cabinets side by side) do not count as running into each other.
 */
export function meshObb(mesh: Mesh, frameInverse: Matrix4, shrink = 0): OBB | null {
  const geometry = mesh.geometry
  if (!geometry.boundingBox) geometry.computeBoundingBox()
  const box = geometry.boundingBox
  if (!box || box.isEmpty()) return null
  local.multiplyMatrices(frameInverse, mesh.matrixWorld)
  box.getCenter(centre).applyMatrix4(local)
  local.extractBasis(ax, ay, az)
  const sx = ax.length()
  const sy = ay.length()
  const sz = az.length()
  if (!(sx > 0 && sy > 0 && sz > 0)) return null
  const hx = ((box.max.x - box.min.x) / 2) * sx
  const hy = ((box.max.y - box.min.y) / 2) * sy
  const hz = ((box.max.z - box.min.z) / 2) * sz
  if (Math.max(hx, hy, hz) * 2 < SMALLEST_MM) return null
  ax.divideScalar(sx)
  ay.divideScalar(sy)
  az.divideScalar(sz)
  const obb = new OBB()
  obb.center.copy(centre)
  obb.halfSize.set(Math.max(0.2, hx - shrink), Math.max(0.2, hy - shrink), Math.max(0.2, hz - shrink))
  // Columns are the box's own axes (a mirrored frame flips one; the test only needs the lines).
  obb.rotation.set(ax.x, ay.x, az.x, ax.y, ay.y, az.y, ax.z, ay.z, az.z)
  return obb
}

/** A box lying square in the frame. */
export function squareObb(min: Vector3, max: Vector3): OBB {
  const obb = new OBB()
  obb.center.copy(min).add(max).multiplyScalar(0.5)
  obb.halfSize.copy(max).sub(min).multiplyScalar(0.5)
  return obb
}

/** Grows `into` by the square box round this one. */
export function addObb(into: Box3, obb: OBB): void {
  const m = obb.rotation.elements
  const h = obb.halfSize
  // The matrix is stored column by column: each row gives how far the box reaches on one axis.
  const rx = Math.abs(m[0]!) * h.x + Math.abs(m[3]!) * h.y + Math.abs(m[6]!) * h.z
  const ry = Math.abs(m[1]!) * h.x + Math.abs(m[4]!) * h.y + Math.abs(m[7]!) * h.z
  const rz = Math.abs(m[2]!) * h.x + Math.abs(m[5]!) * h.y + Math.abs(m[8]!) * h.z
  into.expandByPoint(ax.set(obb.center.x - rx, obb.center.y - ry, obb.center.z - rz))
  into.expandByPoint(ax.set(obb.center.x + rx, obb.center.y + ry, obb.center.z + rz))
}

/** Whether two boxes overlap. A quick test on the round hull first: most pairs are far apart. */
export function obbsHit(a: OBB, b: OBB): boolean {
  const reach = a.halfSize.length() + b.halfSize.length()
  if (a.center.distanceToSquared(b.center) > reach * reach) return false
  return a.intersectsOBB(b)
}
