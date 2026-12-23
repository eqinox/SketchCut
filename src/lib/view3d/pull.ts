import {
  BoxGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  QuadraticBezierCurve3,
  SphereGeometry,
  TubeGeometry,
  Vector3,
} from 'three'
import { balkanFinish, type BalkanPull } from '@/lib/cabinets/balkanyug'
import { balkanOf, pullLengthMm, taraPull, type PullSku } from '@/lib/cabinets/pulls'
import { metalMaterial, type Disposable } from '@/lib/view3d/materials'

/**
 * Bow pull in its own frame: length along +X, grip width along Y, the bow
 * rising toward +Z. The feet sit on z = 0, which the caller puts on the front.
 */
export function addPull(parent: Group, sku: PullSku, bin: Disposable[]): Group | null {
  if (sku === 'none') return null
  const root = new Group()
  // So the room can bring the camera right up to a handle.
  root.userData.pullRoot = true
  parent.add(root)
  if (sku === 'normal') addPlainBar(root, bin)
  else if (sku === 'tara-96' || sku === 'tara-160') addTara(root, sku, bin)
  else {
    const balkan = balkanOf(sku)
    if (balkan) addBalkan(root, balkan, bin)
    else addPlainBar(root, bin)
  }
  return root
}

/**
 * A Balkan Yug handle by its kind, size and colour: a bar on two feet, a knob, a profile or a
 * recessed plate. The shape is drawn after the kind; the shop's photo shows the exact model.
 */
function addBalkan(parent: Group, pull: BalkanPull, bin: Disposable[]) {
  const finish = balkanFinish(pull.color)
  const mat = new MeshStandardMaterial({ ...finish, envMapIntensity: 1 })
  bin.push({ dispose: () => mat.dispose() })
  const add = (geo: BoxGeometry | CylinderGeometry | SphereGeometry | TubeGeometry, x: number, y: number, z: number) => {
    bin.push({ dispose: () => geo.dispose() })
    const mesh = new Mesh(geo, mat)
    mesh.position.set(x, y, z)
    mesh.castShadow = true
    mesh.receiveShadow = true
    parent.add(mesh)
    return mesh
  }
  const length = pullLengthMm(`by-${pull.code}`)
  if (pull.kind === 'knob') {
    // A knob: a short neck and a round head.
    const d = Math.max(16, Math.min(60, pull.sizeMm ?? 30))
    const neck = add(new CylinderGeometry(d * 0.22, d * 0.3, d * 0.55, 16), 0, 0, d * 0.27)
    neck.rotation.x = Math.PI / 2
    const head = add(new SphereGeometry(d / 2, 24, 16), 0, 0, d * 0.55 + d * 0.32)
    head.scale.set(1, 1, 0.65)
    return
  }
  if (pull.kind === 'profile') {
    // A profile along the edge: a thin flat strip standing a little off the front, with a lip.
    add(new BoxGeometry(length, 6, 18), 0, 0, 9)
    add(new BoxGeometry(length, 22, 3), 0, -8, 18)
    return
  }
  if (pull.kind === 'recessed') {
    // Set into the front: a flat plate with a dark hollow for the fingers.
    add(new BoxGeometry(length, 34, 2.5), 0, 0, 1.25)
    const hollowMat = new MeshStandardMaterial({ color: '#202124', metalness: 0.2, roughness: 0.7 })
    bin.push({ dispose: () => hollowMat.dispose() })
    const hollowGeo = new BoxGeometry(length - 10, 20, 1)
    bin.push({ dispose: () => hollowGeo.dispose() })
    const hollow = new Mesh(hollowGeo, hollowMat)
    hollow.position.set(0, 0, 2.6)
    parent.add(hollow)
    return
  }
  // A bar on two feet; an antique one bows like the Tara.
  const holes = pull.sizeMm ?? 128
  const rise = 26
  if (pull.kind === 'antique') {
    const curve = new QuadraticBezierCurve3(
      new Vector3(-length / 2 + 6, 0, 4),
      new Vector3(0, 0, rise + 6),
      new Vector3(length / 2 - 6, 0, 4),
    )
    add(new TubeGeometry(curve, 40, 4.5, 10, false), 0, 0, 0)
    for (const sign of [-1, 1]) add(new BoxGeometry(14, 14, 5), (sign * holes) / 2, 0, 2.5)
    return
  }
  const radius = holes >= 256 ? 7 : 6
  for (const sign of [-1, 1]) {
    const foot = add(new CylinderGeometry(radius * 0.75, radius * 0.75, rise, 12), (sign * holes) / 2, 0, rise / 2)
    foot.rotation.x = Math.PI / 2
  }
  const bar = add(new BoxGeometry(length, radius * 1.8, radius * 1.4), 0, 0, rise)
  bar.geometry.translate(0, 0, 0)
}

function addPlainBar(parent: Group, bin: Disposable[]) {
  const mat = metalMaterial('#c5c8ce', bin, 0.4)
  const length = 128
  const rise = 28
  const radius = 6
  const span = 96
  const postGeo = new CylinderGeometry(radius * 0.7, radius * 0.7, rise, 12)
  const barGeo = new CylinderGeometry(radius, radius, length, 16)
  bin.push({ dispose: () => postGeo.dispose() }, { dispose: () => barGeo.dispose() })
  for (const sign of [-1, 1]) {
    const post = new Mesh(postGeo, mat)
    post.rotation.x = Math.PI / 2
    post.position.set((sign * span) / 2, 0, rise / 2)
    post.castShadow = true
    parent.add(post)
  }
  const bar = new Mesh(barGeo, mat)
  bar.rotation.z = Math.PI / 2
  bar.position.set(0, 0, rise)
  bar.castShadow = true
  parent.add(bar)
}

function addTara(parent: Group, sku: 'tara-96' | 'tara-160', bin: Disposable[]) {
  const spec = taraPull(sku)
  if (!spec) return
  const mat = metalMaterial('#e6e9ee', bin, 0.32)
  const footLen = Math.min(38, Math.max(24, (spec.l - spec.c) * 0.72))
  const footH = 5
  const footW = spec.w + 2
  const barR = Math.max(3.1, spec.w * 0.22)
  const peak = Math.max(footH + 4, spec.h - barR)
  const footGeo = new BoxGeometry(footLen, footW, footH)
  bin.push({ dispose: () => footGeo.dispose() })
  for (const sign of [-1, 1]) {
    const foot = new Mesh(footGeo, mat)
    foot.position.set(sign * (spec.l / 2 - footLen / 2), 0, footH / 2)
    foot.castShadow = true
    foot.receiveShadow = true
    parent.add(foot)
  }
  const x0 = -spec.l / 2 + footLen * 0.55
  const x1 = -x0
  const curve = new QuadraticBezierCurve3(
    new Vector3(x0, 0, footH * 0.65),
    new Vector3(0, 0, peak),
    new Vector3(x1, 0, footH * 0.65),
  )
  const tube = new TubeGeometry(curve, 48, barR, 12, false)
  bin.push({ dispose: () => tube.dispose() })
  const bar = new Mesh(tube, mat)
  bar.scale.set(1, spec.w / (barR * 2), 1)
  bar.castShadow = true
  bar.receiveShadow = true
  parent.add(bar)
}

/** Shrink a pull along its length so it stays on the front. */
export function fitPullLength(pull: Group, length: number, span: number) {
  const room = span - 16
  if (length > 8 && room > 8 && length > room) pull.scale.x = room / length
}
