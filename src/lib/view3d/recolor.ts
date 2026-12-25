import { Color, type Group, type Material, type Mesh, type MeshStandardMaterial } from 'three'
import type { DecorSheet } from '@/lib/finish-photo'
import type { SceneSolid } from '@/lib/cabinets/scene-solids'
import { doorMaterials, boxMaterials } from '@/lib/view3d/assemble'
import { shadeCabinetInside } from '@/lib/view3d/cavity'
import type { Disposable } from '@/lib/view3d/materials'

type Painted = Extract<SceneSolid, { kind: 'box' | 'door' }>

const isPainted = (solid: SceneSolid): solid is Painted => solid.kind === 'box' || solid.kind === 'door'

/** Everything about a solid except its colour. */
function shapeOf(solid: SceneSolid): string {
  if (!isPainted(solid)) return JSON.stringify(solid)
  const { color: _color, ...rest } = solid
  void _color
  return JSON.stringify('rearColor' in rest && rest.rearColor ? { ...rest, rearColor: 'x' } : rest)
}

const rearOf = (solid: Painted) => (solid.kind === 'box' ? (solid.rearColor ?? '') : '')

/** Each board in the picture with what it is to become. Null when more than the colours is different. */
function pairUp(root: Group, before: SceneSolid[], after: SceneSolid[]): [Mesh, Painted][] | null {
  if (before.length !== after.length) return null
  const others = (list: SceneSolid[]) =>
    list
      .filter((solid) => !isPainted(solid))
      .map(shapeOf)
      .sort()
      .join('\n')
  if (others(before) !== others(after)) return null
  // By shape and not by order: a recoloured board comes last in the list.
  const free = new Map<string, Mesh[]>()
  root.traverse((object) => {
    const solid = object.userData.solid as Painted | undefined
    if (!solid) return
    const key = shapeOf(solid)
    const list = free.get(key)
    if (list) list.push(object as Mesh)
    else free.set(key, [object as Mesh])
  })
  const pairs: [Mesh, Painted][] = []
  for (const solid of after) {
    if (!isPainted(solid)) continue
    const mesh = free.get(shapeOf(solid))?.shift()
    if (!mesh) return null
    pairs.push([mesh, solid])
  }
  return pairs
}

const otherColor = (mesh: Mesh, solid: Painted) => {
  const now = mesh.userData.solid as Painted
  return now.color.toLowerCase() !== solid.color.toLowerCase() || rearOf(now) !== rearOf(solid)
}

/** The boards that will get another colour. Empty when the cabinet changes in some other way. */
export function boardsToRecolor(root: Group, before: SceneSolid[], after: SceneSolid[]): Mesh[] {
  if (before === after) return []
  return (pairUp(root, before, after) ?? []).flatMap(([mesh, solid]) => (otherColor(mesh, solid) ? [mesh] : []))
}

/**
 * Puts the new colours on the boards that changed and leaves everything else as it is: no board is
 * made again and open doors stay open. Gives back the changed boards, or null when the cabinet has
 * to be built anew.
 */
export function recolorCabinet(
  root: Group,
  before: SceneSolid[],
  after: SceneSolid[],
  sheets: ReadonlyMap<string, DecorSheet>,
  anisotropy: number,
  bin: Disposable[],
): Mesh[] | null {
  const pairs = pairUp(root, before, after)
  if (!pairs) return null
  const changed: Mesh[] = []
  for (const [mesh, solid] of pairs) {
    const sheet = sheets.get(solid.color.toLowerCase())
    if (!otherColor(mesh, solid) && mesh.userData.sheetUrl === sheet?.url) continue
    for (const old of new Set(materialsOf(mesh))) {
      ;(old as MeshStandardMaterial).map?.dispose()
      old.dispose()
    }
    mesh.material = solid.kind === 'box' ? boxMaterials(solid, sheet, anisotropy, bin) : doorMaterials(solid, sheet, anisotropy, bin)
    mesh.userData.solid = solid
    mesh.userData.sheetUrl = sheet?.url
    changed.push(mesh)
  }
  if (changed.length > 0) shadeCabinetInside(root, after)
  return changed
}

function materialsOf(mesh: Mesh): Material[] {
  return Array.isArray(mesh.material) ? mesh.material : [mesh.material]
}

const PULSE = new Color('#2f7dff')
const FADE_MS = 700

/**
 * The sign on the boards themselves that their colour is changing: they pulse while the new decor is
 * being made and it fades away once they have it.
 */
export function createPulse() {
  let items: { material: MeshStandardMaterial; base: Color; glow: Color; strength: number }[] = []
  let mode: 'wait' | 'fade' | null = null
  let since = 0
  const paint = (amount: number) => {
    for (const { material, base, glow, strength } of items) {
      // Light boards show it in their own colour, dark ones by glowing a little.
      material.color.copy(base).lerp(PULSE, amount * 0.38)
      material.emissive.copy(glow).lerp(PULSE, amount)
      material.emissiveIntensity = strength + (0.14 - strength) * amount
    }
  }
  const stop = () => {
    paint(0)
    items = []
    mode = null
  }
  const start = (next: 'wait' | 'fade', meshes: Mesh[]) => {
    stop()
    if (meshes.length === 0) return
    items = [...new Set(meshes.flatMap(materialsOf))].flatMap((material) => {
      const mat = material as MeshStandardMaterial
      return mat.isMeshStandardMaterial ? [{ material: mat, base: mat.color.clone(), glow: mat.emissive.clone(), strength: mat.emissiveIntensity }] : []
    })
    mode = next
    since = performance.now()
  }
  return {
    wait: (meshes: Mesh[]) => start('wait', meshes),
    fade: (meshes: Mesh[]) => start('fade', meshes),
    /** The wait is over (the fade is left to finish). */
    endWait: () => {
      if (mode === 'wait') stop()
    },
    stop,
    /** Called on every frame; true while there is something to draw. */
    update(now: number): boolean {
      if (!mode) return false
      const passed = Math.max(0, now - since)
      if (mode === 'wait') paint(0.5 - 0.5 * Math.cos((passed / 900) * Math.PI * 2))
      else if (passed >= FADE_MS) stop()
      else paint(0.8 * (1 - passed / FADE_MS))
      return true
    },
  }
}
