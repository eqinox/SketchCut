import {
  Box3,
  BoxGeometry,
  AdditiveBlending,
  CanvasTexture,
  CubeCamera,
  MeshBasicMaterial,
  PlaneGeometry,
  SRGBColorSpace,
  Object3D,
  Scene,
  WebGLRenderer,
  CurvePath,
  CylinderGeometry,
  ExtrudeGeometry,
  LineCurve3,
  QuadraticBezierCurve3,
  Shape,
  TubeGeometry,
  Group,
  type Material,
  Mesh,
  MeshStandardMaterial,
  Vector2,
  Vector3,
} from 'three'
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js'
import type { DecorSheet } from '@/lib/finish-photo'
import { STEEL, type SceneSolid } from '@/lib/cabinets/scene-solids'
import { boardGeometry, boardMaterials, boardWithHoles, metalMaterial, smoothMaterial, standingWithHoles, type Disposable } from '@/lib/view3d/materials'
import { doorKey, doorMatrix, type DoorSolid } from '@/lib/view3d/door-pose'
import { addEuropeanHinge, type HingeRig } from '@/lib/view3d/hinge'
import { addPull, fitPullLength } from '@/lib/view3d/pull'
import { pullLengthMm, type DoorPullPlace } from '@/lib/cabinets/pulls'
import { EDGE_BAND_COLORS, type EdgeBand } from '@/lib/cabinets/edge-bands'
import { shadeCabinetInside } from '@/lib/view3d/cavity'

/** How thick the coloured edge stands off the board in 3D, so it shows from any side. */
const BAND_MM = 1.6

/**
 * Coloured strips on the edged ends of a board. (cx, cy, cz) is the board's centre in three.js
 * space, (w, h, d) its size along drawing x, y, z, and `dir` turns drawing directions into three.js
 * ones (drawing y grows down, z into the cabinet).
 */
function addBands(
  parent: Object3D,
  bands: EdgeBand[] | undefined,
  centre: { x: number; y: number; z: number },
  size: { x: number; y: number; z: number },
  dir: { x: number; y: number; z: number },
  bin: Disposable[],
) {
  if (!bands || bands.length === 0) return
  for (const band of bands) {
    const axis = band.face[0] as 'x' | 'y' | 'z'
    const end = band.face[1] === '0' ? -1 : 1
    const dims = { x: size.x + 0.4, y: size.y + 0.4, z: size.z + 0.4 }
    dims[axis] = BAND_MM
    const geo = new BoxGeometry(dims.x, dims.y, dims.z)
    const mat = new MeshStandardMaterial({
      color: EDGE_BAND_COLORS[band.kind],
      emissive: EDGE_BAND_COLORS[band.kind],
      emissiveIntensity: 0.35,
      roughness: 0.6,
    })
    const strip = new Mesh(geo, mat)
    const shift = end * (size[axis] / 2 + BAND_MM / 2) * dir[axis]
    strip.position.set(
      centre.x + (axis === 'x' ? shift : 0),
      centre.y + (axis === 'y' ? shift : 0),
      centre.z + (axis === 'z' ? shift : 0),
    )
    strip.userData.edgeBand = band.kind
    parent.add(strip)
    bin.push({ dispose: () => geo.dispose() }, { dispose: () => mat.dispose() })
  }
}

export type AnimatedDoor = {
  key: string
  solid: DoorSolid
  group: Group
  hinges: HingeRig[]
  apply(openDeg: number): void
}

export type AnimatedDrawer = {
  key: string
  travel: number
  /** Soft-closing slides: it slows down at the end as it shuts. */
  soft: boolean
  group: Group
  /** 0 is closed, 1 is fully out toward the viewer. */
  apply(open: number): void
}

function mirrorFace(bin: Disposable[]) {
  const mat = new MeshStandardMaterial({
    color: '#eef3f5',
    metalness: 1,
    roughness: 0.02,
    envMapIntensity: 1,
  })
  // The studio puts the room picture on every material marked like this.
  mat.userData.mirror = true
  bin.push({ dispose: () => mat.dispose() })
  return mat
}

/**
 * A real mirror: a surface that shows what stands in front of it (the room, other cabinets,
 * the floor). It sits a hair in front of the glass board, facing `outward` (+1 or -1 along z).
 */
/**
 * Mirrors show a picture of the room taken all round (a cube map). The studio takes it again
 * whenever the room changes and hands it over here; between changes nothing extra is drawn, so a
 * mirror costs nothing while the view turns, and it reflects from any angle.
 */
export function refreshMirrors(
  scene: Object3D,
  renderer: WebGLRenderer,
  cube: CubeCamera,
  showDuring: Object3D[] = [],
): boolean {
  const mirrors: MeshStandardMaterial[] = []
  const hidden: Object3D[] = []
  scene.traverse((object) => {
    const material = (object as Mesh).material
    const list = Array.isArray(material) ? material : material ? [material] : []
    const glass = list.filter((item): item is MeshStandardMaterial => item.userData.mirror === true)
    if (glass.length === 0) return
    for (const item of glass) if (!mirrors.includes(item)) mirrors.push(item)
    // A mirror must not be in its own picture.
    if (object.visible) {
      object.visible = false
      hidden.push(object)
    }
  })
  if (mirrors.length === 0) return false
  for (const object of showDuring) object.visible = true
  cube.update(renderer, scene as Scene)
  for (const object of showDuring) object.visible = false
  for (const object of hidden) object.visible = true
  for (const material of mirrors) {
    if (material.envMap !== cube.renderTarget.texture) {
      material.envMap = cube.renderTarget.texture
      material.needsUpdate = true
    }
  }
  return true
}

function mirrorFaces(bin: Disposable[]) {
  const face = mirrorFace(bin)
  const edge = new MeshStandardMaterial({ color: '#8ea0aa', metalness: 0.65, roughness: 0.28 })
  edge.userData.mirrorEdge = true
  bin.push({ dispose: () => edge.dispose() })
  return [edge, edge, edge, edge, face, face]
}

/** What a box is painted with. */
export function boxMaterials(solid: Extract<SceneSolid, { kind: 'box' }>, sheet: DecorSheet | undefined, anisotropy: number, bin: Disposable[]) {
  if (solid.mirrorGlass) return mirrorFaces(bin)
  if (solid.metal) return metalMaterial(solid.color, bin, 0.38)
  if (solid.glass || solid.round || solid.profile) return smoothMaterial(solid.color, solid.glass === true, bin)
  return boardMaterials(solid.color, sheet, solid.w, solid.h, solid.d, anisotropy, bin, solid.rearColor)
}

export function doorMaterials(solid: DoorSolid, sheet: DecorSheet | undefined, anisotropy: number, bin: Disposable[]) {
  if (solid.metal) return metalMaterial(solid.color, bin, 0.38)
  if (solid.glass) return smoothMaterial(solid.color, true, bin)
  return boardMaterials(solid.color, sheet, solid.width, solid.height, solid.thickness, anisotropy, bin)
}

/** A pipe along these points, its corners bent round. */
function pipeGeometry(box: { w: number; h: number; d: number }, tube: { r: number; points: [number, number, number][] }) {
  const at = tube.points.map(([x, y, z]) => new Vector3(x - box.w / 2, box.h / 2 - y, box.d / 2 - z))
  const path = new CurvePath<Vector3>()
  let from = at[0]!
  for (let i = 1; i < at.length; i++) {
    const corner = at[i]!
    const next = at[i + 1]
    if (!next) {
      path.add(new LineCurve3(from, corner))
      break
    }
    const bend = Math.min(tube.r * 1.7, corner.distanceTo(at[i - 1]!) * 0.49, next.distanceTo(corner) * 0.49)
    const enter = corner.clone().add(at[i - 1]!.clone().sub(corner).setLength(bend))
    const leave = corner.clone().add(next.clone().sub(corner).setLength(bend))
    path.add(new LineCurve3(from, enter))
    path.add(new QuadraticBezierCurve3(enter, corner, leave))
    from = leave
  }
  return new TubeGeometry(path, Math.min(240, Math.max(24, Math.round(path.getLength() / 12))), tube.r, 28)
}

/** A long piece with the same cross-section from end to end. */
function profileGeometry(box: { w: number; h: number; d: number }, { along, points }: { along: 'x' | 'z'; points: [number, number][] }) {
  const long = along === 'x' ? box.w : box.d
  const wide = along === 'x' ? box.d : box.w
  const shape = new Shape(points.map(([across, down]) => new Vector2(across - wide / 2, box.h / 2 - down)))
  const geo = new ExtrudeGeometry(shape, { depth: long, bevelEnabled: false })
  geo.translate(0, 0, -long / 2)
  if (along === 'x') geo.rotateY(Math.PI / 2)
  return geo
}

function addBox(
  parent: Group,
  solid: Extract<SceneSolid, { kind: 'box' }>,
  sheet: DecorSheet | undefined,
  anisotropy: number,
  bin: Disposable[],
) {
  const geo = solid.tube
    ? pipeGeometry(solid, solid.tube)
    : solid.profile
    ? profileGeometry(solid, solid.profile)
    : solid.round
    ? new CylinderGeometry(solid.w / 2, solid.w / 2, solid.round === 'y' ? solid.h : solid.d, 32)
    : solid.holes?.length
      ? boardWithHoles(solid.w, solid.h, solid.d, solid.holes)
      : solid.faceHoles?.length
        ? standingWithHoles(solid.w, solid.h, solid.d, solid.faceHoles)
      : solid.mirrorGlass || solid.metal || solid.glass
        ? new BoxGeometry(solid.w, solid.h, solid.d)
        : boardGeometry(solid.w, solid.h, solid.d)
  if (solid.round === 'z') geo.rotateX(Math.PI / 2)
  const mesh = new Mesh(geo, boxMaterials(solid, sheet, anisotropy, bin))
  mesh.userData.solid = solid
  mesh.userData.sheetUrl = sheet?.url
  mesh.position.set(solid.x + solid.w / 2, -(solid.y + solid.h / 2), -(solid.z + solid.d / 2))
  mesh.castShadow = true
  mesh.receiveShadow = true
  if (solid.piece) mesh.userData.piece = solid.piece
  parent.add(mesh)
  bin.push({ dispose: () => geo.dispose() })
  addBands(
    parent,
    solid.bands,
    { x: mesh.position.x, y: mesh.position.y, z: mesh.position.z },
    { x: solid.w, y: solid.h, z: solid.d },
    { x: 1, y: -1, z: -1 },
    bin,
  )
  // The front face (larger three.js z) of a mirror board shows the room.
  if (solid.pull && !solid.slide) addFrontHandle(parent, solid, bin)
}

/** From the top edge of a front that slides out to the upper end of its upright handle. */
const UPRIGHT_PULL_FROM_TOP_MM = 50

/** From the door's top or bottom edge to a handle lying along it. */
const FLAT_PULL_FROM_EDGE_MM = 45

/**
 * Where a door's handle goes, from the middle of the door: `x` toward the free side, `y` up.
 * Without a place it stands halfway up.
 */
function doorPullSpot(
  place: DoorPullPlace | undefined,
  length: number,
  width: number,
  height: number,
  inset: number,
): { x: number; y: number; upright: boolean } {
  const side = width / 2 - inset
  if (!place) return { x: side, y: 0, upright: true }
  const up = place.edge === 'top' ? 1 : -1
  if (place.place === 'side-upright') {
    const long = Math.min(length, height - 16)
    return { x: side, y: up * Math.max(0, height / 2 - UPRIGHT_PULL_FROM_TOP_MM - long / 2), upright: true }
  }
  const long = Math.min(length, width - 16)
  return {
    x: place.place === 'center-flat' ? 0 : Math.max(0, width / 2 - Math.min(inset, 35) - long / 2),
    y: up * Math.max(0, height / 2 - FLAT_PULL_FROM_EDGE_MM),
    upright: false,
  }
}

/** Pull on the outer face of a door board. Drawers place their own. */
function addFrontHandle(
  parent: Group,
  solid: Extract<SceneSolid, { kind: 'box' }>,
  bin: Disposable[],
) {
  if (!solid.pull || solid.pull.sku === 'none') return
  const stand = new Group()
  const pull = addPull(stand, solid.pull.sku, bin)
  const length = pullLengthMm(solid.pull.sku)
  const inset = Math.min(46, Math.max(22, Math.min(solid.w * 0.16, solid.w / 2 - 8)))
  const at = solid.pull.at ?? 'right'
  const spot = doorPullSpot(solid.pull.place, length, solid.w, solid.h, inset)
  if (spot.upright) stand.rotation.z = Math.PI / 2
  if (pull) fitPullLength(pull, length, spot.upright ? solid.h : solid.w)
  const x = solid.x + solid.w / 2 + (at === 'left' ? -spot.x : at === 'center' ? 0 : spot.x)
  // Drawing z grows into the cabinet, so the outer face is the larger three.js z.
  stand.position.set(x, -(solid.y + solid.h / 2) + spot.y + (solid.pull.raise ?? 0), -solid.z)
  parent.add(stand)
}

/** The steel bar on an appliance's door, on two posts. */
function addBar(group: Group, solid: DoorSolid, bin: Disposable[]) {
  const flat = solid.bar === 'flat'
  const length = flat ? solid.width * 0.8 : Math.min(600, solid.height * 0.7)
  const out = 38
  const stand = new Group()
  const steel = metalMaterial('#c6cacd', bin, 0.3)
  const rod = new CylinderGeometry(7, 7, length, 20)
  const post = new CylinderGeometry(5, 5, out, 12)
  const bar = new Mesh(rod, steel)
  bar.position.z = -out
  stand.add(bar)
  for (const end of [-1, 1]) {
    const leg = new Mesh(post, steel)
    leg.rotation.x = Math.PI / 2
    leg.position.set(0, end * (length / 2 - 25), -out / 2)
    stand.add(leg)
  }
  if (flat) stand.rotation.z = Math.PI / 2
  const free = solid.height / 2 - length / 2 - 40
  stand.position.set(
    flat ? 0 : solid.width / 2 - 35,
    flat ? solid.height / 2 - 35 : solid.barAt === 'top' ? free : solid.barAt === 'bottom' ? -free : 0,
    -solid.thickness / 2,
  )
  stand.traverse((part) => { part.castShadow = true })
  group.add(stand)
  bin.push({ dispose: () => { rod.dispose(); post.dispose() } })
}

function addDoor(
  parent: Group,
  solid: DoorSolid,
  sheet: DecorSheet | undefined,
  anisotropy: number,
  bin: Disposable[],
): AnimatedDoor {
  const group = new Group()
  group.matrixAutoUpdate = false
  parent.add(group)

  const geo = boardGeometry(solid.width, solid.height, solid.thickness)
  const board = new Mesh(geo, doorMaterials(solid, sheet, anisotropy, bin))
  board.userData.solid = solid
  board.userData.sheetUrl = sheet?.url
  board.castShadow = true
  board.receiveShadow = true
  group.add(board)
  bin.push({ dispose: () => geo.dispose() })
  // The door's own frame: its left end is +x for a door hinged on the left, the outer face is -z.
  addBands(
    group,
    solid.bands,
    { x: 0, y: 0, z: 0 },
    { x: solid.width, y: solid.height, z: solid.thickness },
    { x: solid.side === 'left' ? 1 : -1, y: -1, z: 1 },
    bin,
  )

  if (solid.mirror && solid.mirror.width > 1 && solid.mirror.height > 1) {
    const glass = solid.mirror
    const depth = 4
    const glassGeo = new BoxGeometry(glass.width, glass.height, depth)
    const glassMat = mirrorFace(bin)
    const glassMesh = new Mesh(glassGeo, glassMat)
    const cx =
      solid.side === 'left'
        ? -solid.width / 2 + glass.x + glass.width / 2
        : solid.width / 2 - glass.x - glass.width / 2
    const cy = solid.height / 2 - glass.y - glass.height / 2
    glassMesh.position.set(cx, cy, -solid.thickness / 2 - depth / 2)
    glassMesh.castShadow = true
    group.add(glassMesh)
    bin.push({ dispose: () => glassGeo.dispose() })
  }

  const hinges = (solid.hingeFromTop ?? []).map((fromTop) =>
    addEuropeanHinge(group, parent, solid, fromTop, bin),
  )

  if (solid.pull && solid.pull.sku !== 'none') {
    const stand = new Group()
    const arch = new Group()
    arch.rotation.x = Math.PI
    stand.add(arch)
    const pull = addPull(arch, solid.pull.sku, bin)
    const length = pullLengthMm(solid.pull.sku)
    const inset = Math.min(46, Math.max(22, solid.width * 0.16))
    const spot = doorPullSpot(solid.pull.place, length, solid.width, solid.height, inset)
    if (spot.upright) stand.rotation.z = Math.PI / 2
    if (pull) fitPullLength(pull, length, spot.upright ? solid.height : solid.width)
    stand.position.set(spot.x, spot.y + (solid.pull.raise ?? 0), -solid.thickness / 2)
    group.add(stand)
  }

  if (solid.bar) addBar(group, solid, bin)

  if (solid.number) {
    // On the outer face, so it turns with the door when it opens.
    const tag = doorNumberTag(solid.number, bin)
    tag.position.set(0, 0, -solid.thickness / 2 - 6)
    group.add(tag)
  }

  const key = doorKey(solid)
  group.userData.doorKey = key
  group.userData.pullKey = solid.pull?.key ?? key
  group.traverse((child) => {
    child.userData.doorKey = key
    child.userData.pullKey = solid.pull?.key ?? key
    if (solid.piece) child.userData.piece = solid.piece
  })

  return {
    key,
    solid,
    group,
    hinges,
    apply(openDeg) {
      group.matrix.copy(doorMatrix(solid, openDeg))
      group.updateMatrixWorld(true)
      for (const hinge of hinges) hinge.update(group.matrix)
    },
  }
}

/** A round tag with the door's number, readable from any side. */
function doorNumberTag(number: number, bin: Disposable[]) {
  const el = document.createElement('div')
  el.textContent = String(number)
  el.style.cssText =
    'min-width:26px;height:26px;padding:0 6px;border-radius:13px;background:#1d4ed8;color:#fff;' +
    'font:700 15px/26px system-ui,sans-serif;text-align:center;box-shadow:0 1px 3px rgba(0,0,0,.35);pointer-events:none'
  bin.push({ dispose: () => el.remove() })
  return new CSS2DObject(el)
}

function addRail(
  parent: Group,
  solid: Extract<SceneSolid, { kind: 'rail' }>,
  bin: Disposable[],
) {
  const radius = Math.max(4, Math.min(solid.h, solid.d) / 2)
  const a = new Vector3(solid.x, -(solid.y + solid.h / 2), -(solid.z0 + solid.d / 2))
  const b = new Vector3(solid.x + solid.w, -(solid.y + solid.h / 2), -(solid.z1 + solid.d / 2))
  const dir = b.clone().sub(a)
  const length = dir.length()
  if (!(length > 1)) return
  const geo = new CylinderGeometry(radius, radius, length, 24)
  const mat = metalMaterial(solid.color, bin, 0.28)
  const mesh = new Mesh(geo, mat)
  mesh.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), dir.multiplyScalar(1 / length))
  mesh.position.copy(a.add(b).multiplyScalar(0.5))
  mesh.castShadow = true
  parent.add(mesh)
  bin.push({ dispose: () => geo.dispose() })
}

function addDrawer(
  parent: Group,
  id: string,
  travel: number,
  soft: boolean,
  parts: Extract<SceneSolid, { kind: 'box' }>[],
  sheets: ReadonlyMap<string, DecorSheet>,
  anisotropy: number,
  bin: Disposable[],
): AnimatedDrawer {
  const group = new Group()
  parent.add(group)
  for (const part of parts) {
    addBox(group, part, sheets.get(part.color.toLowerCase()), anisotropy, bin)
  }
  const front = parts.find((part) => part.pull && part.d <= part.w && part.d <= part.h)
  if (front?.pull && front.pull.sku !== 'none') {
    const upright = front.pull.upright === true
    const stand = new Group()
    if (upright) stand.rotation.z = Math.PI / 2
    group.add(stand)
    const pull = addPull(stand, front.pull.sku, bin)
    const length = pullLengthMm(front.pull.sku)
    if (pull) fitPullLength(pull, length, upright ? front.h : front.w)
    const down = upright ? Math.min(front.h / 2, UPRIGHT_PULL_FROM_TOP_MM + length / 2) : front.h / 2
    stand.position.set(front.x + front.w / 2, -(front.y + down) + (front.pull.raise ?? 0), -front.z)
  }
  const pullKey = front?.pull?.key ?? id.replace(/@-?\d+:-?\d+$/, '')
  group.userData.drawerKey = id
  group.userData.pullKey = pullKey
  group.traverse((child) => {
    child.userData.drawerKey = id
    child.userData.pullKey = pullKey
  })
  return {
    key: id,
    travel,
    soft,
    group,
    apply(open) {
      const pull = open <= 0 ? 0 : open >= 1 ? travel : travel * open
      group.position.z = pull
    },
  }
}

const X_AXIS = new Vector3(1, 0, 0)

const UP = new Vector3(0, 1, 0)

/** Drawing millimetres (y down, z into the cabinet) to the 3D picture's space. */
function scenePoint([x, y, z]: [number, number, number]) {
  return new Vector3(x, -y, -z)
}

/**
 * The slat frame of a bed. It behaves like a door that opens upward: one click lifts the foot
 * end, the next lowers it. The gas springs stretch with it.
 */
function addLift(
  parent: Group,
  solid: Extract<SceneSolid, { kind: 'lift' }>,
  bin: Disposable[],
): AnimatedDoor {
  const pivot = new Vector3(0, -solid.pivotY, -solid.pivotZ)
  const group = new Group()
  group.position.copy(pivot)
  parent.add(group)
  const steel = metalMaterial('#1c1c1e', bin, 0.5)
  const addPart = (into: Group, part: { x: number; y: number; z: number; w: number; h: number; d: number; color: string }, shift: Vector3) => {
    const geo = new BoxGeometry(part.w, part.h, part.d)
    const isSteel = part.color === STEEL
    const mat = isSteel ? steel : new MeshStandardMaterial({ color: part.color, roughness: 0.7, metalness: 0 })
    const mesh = new Mesh(geo, mat)
    mesh.position.set(part.x + part.w / 2, -(part.y + part.h / 2), -(part.z + part.d / 2)).sub(shift)
    mesh.castShadow = true
    mesh.receiveShadow = true
    into.add(mesh)
    bin.push({ dispose: () => geo.dispose() })
    if (!isSteel) bin.push({ dispose: () => (mat as MeshStandardMaterial).dispose() })
  }
  for (const part of solid.parts) addPart(group, part, pivot)
  // The base bar stays on the bed side; it is not part of what lifts.
  for (const part of solid.base ?? []) addPart(parent, part, new Vector3())
  // A gas spring: a thick black body from the bed, a thin shiny rod to the frame.
  const bodyGeo = new CylinderGeometry(11, 11, 1, 16)
  const rodGeo = new CylinderGeometry(4.5, 4.5, 1, 12)
  const bodyMat = metalMaterial('#1f2937', bin, 0.45)
  const rodMat = metalMaterial('#cbd5e1', bin, 0.2)
  bin.push({ dispose: () => bodyGeo.dispose() }, { dispose: () => rodGeo.dispose() })
  // Flat steel arms between a pin on the base bar and a pin on the frame's bar.
  const armGeo = new BoxGeometry(1, 1, 1)
  bin.push({ dispose: () => armGeo.dispose() })
  const arms = (solid.arms ?? []).map((arm) => {
    const mesh = new Mesh(armGeo, steel)
    mesh.castShadow = true
    parent.add(mesh)
    return { a: scenePoint(arm.a), b: scenePoint(arm.b).sub(pivot), mesh }
  })
  const struts = solid.struts.map((strut) => {
    const body = new Mesh(bodyGeo, bodyMat)
    const rod = new Mesh(rodGeo, rodMat)
    body.castShadow = true
    parent.add(body, rod)
    return { a: scenePoint(strut.a), b: scenePoint(strut.b).sub(pivot), body, rod }
  })
  const place = (mesh: Mesh, from: Vector3, to: Vector3) => {
    const dir = to.clone().sub(from)
    const length = Math.max(1, dir.length())
    mesh.scale.set(1, length, 1)
    mesh.quaternion.setFromUnitVectors(UP, dir.multiplyScalar(1 / length))
    mesh.position.copy(from).add(to).multiplyScalar(0.5)
  }
  const key = `lift:${solid.key}`
  group.userData.doorKey = key
  group.userData.pullKey = key
  group.traverse((child) => {
    child.userData.doorKey = key
    child.userData.pullKey = key
  })
  const apply = (openDeg: number) => {
    const angle = -(openDeg * Math.PI) / 180
    group.rotation.x = angle
    group.updateMatrixWorld(true)
    for (const arm of arms) {
      const end = arm.b.clone().applyAxisAngle(X_AXIS, angle).add(pivot)
      const dir = end.clone().sub(arm.a)
      const length = Math.max(1, dir.length())
      arm.mesh.quaternion.setFromUnitVectors(UP, dir.multiplyScalar(1 / length))
      // 5 mm steel, 24 mm wide, laid flat against the side.
      arm.mesh.scale.set(5, length + 24, 24)
      arm.mesh.position.copy(arm.a).add(end).multiplyScalar(0.5)
    }
    for (const strut of struts) {
      const end = strut.b.clone().applyAxisAngle(X_AXIS, angle).add(pivot)
      const span = end.distanceTo(strut.a)
      // The body keeps its length; the rod makes up the rest as the frame rises.
      const bodyLength = Math.min(span * 0.62, 260)
      const split = strut.a.clone().lerp(end, bodyLength / Math.max(1, span))
      place(strut.body, strut.a, split)
      place(strut.rod, split, end)
    }
  }
  apply(0)
  // The studio only needs the open angle from a door; the rest of the shape does not apply here.
  const asDoor = {
    kind: 'door',
    hingeX: 0,
    y: 0,
    z: 0,
    width: 0,
    height: 0,
    thickness: 0,
    side: 'left',
    openDeg: solid.openDeg,
    color: '',
  } as DoorSolid
  return { key, solid: asDoor, group, hinges: [], apply }
}

/** How far the glow spreads on the board past the glass edge. */
const GLOW_SPREAD_MM = 150

/**
 * The halo of an LED strip behind a mirror: a soft light on the board around the glass. It is
 * switched like a door opens: lit when "closed" (the usual state), dark when "open".
 */
function addGlow(parent: Group, solid: Extract<SceneSolid, { kind: 'glow' }>, bin: Disposable[]): AnimatedDoor {
  const w = solid.w + 2 * GLOW_SPREAD_MM
  const h = solid.h + 2 * GLOW_SPREAD_MM
  const scale = 512 / Math.max(w, h)
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(16, Math.round(w * scale))
  canvas.height = Math.max(16, Math.round(h * scale))
  const ctx = canvas.getContext('2d')
  if (ctx) {
    const s = GLOW_SPREAD_MM * scale
    // The strip is a little in from the glass edge; its light blurs outward onto the board.
    ctx.shadowColor = 'rgba(255,255,255,1)'
    ctx.shadowBlur = s * 0.9
    ctx.fillStyle = 'rgba(255,255,255,0.9)'
    const inset = 30 * scale
    ctx.fillRect(s + inset, s + inset, canvas.width - 2 * (s + inset), canvas.height - 2 * (s + inset))
    ctx.shadowBlur = s * 0.35
    ctx.fillRect(s + inset, s + inset, canvas.width - 2 * (s + inset), canvas.height - 2 * (s + inset))
  }
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  const mat = new MeshBasicMaterial({
    map,
    color: solid.color,
    transparent: true,
    blending: AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  })
  const geo = new PlaneGeometry(w, h)
  const glow = new Mesh(geo, mat)
  // Just in front of the board face, facing the room (+z in three.js is toward the viewer).
  glow.position.set(solid.x + solid.w / 2, -(solid.y + solid.h / 2), -solid.z + 0.6)
  glow.renderOrder = 3
  parent.add(glow)
  bin.push({ dispose: () => geo.dispose() }, { dispose: () => mat.dispose() }, { dispose: () => map.dispose() })
  const key = `light:${solid.key}`
  glow.userData.doorKey = key
  glow.userData.pullKey = key
  const openDeg = 90
  const apply = (deg: number) => {
    const on = 1 - Math.min(1, Math.max(0, deg / openDeg))
    // Stays in the scene when dark, so a click can switch it on again.
    mat.opacity = on
  }
  apply(0)
  const asDoor = { kind: 'door', hingeX: 0, y: 0, z: 0, width: 0, height: 0, thickness: 0, side: 'left', openDeg, color: '' } as DoorSolid
  return { key, solid: asDoor, group: glow as unknown as Group, hinges: [], apply }
}

/** The light of one strip fades into the next one's over this much past its ends. */
const LED_BLEND_MM = 60

const LED_COVER_OFF = '#ecebe6'

/** All the lights under the wall cabinets in this part of the scene, on or off. */
export function switchLed(root: Object3D, on: boolean) {
  root.traverse((child) => {
    if (child.userData.ledLight) child.visible = on
    if (!child.userData.ledCover) return
    const mat = (child as Mesh).material as MeshStandardMaterial
    mat.color.set(on ? '#000000' : LED_COVER_OFF)
    mat.emissiveIntensity = on ? 1 : 0
  })
}

/** The aluminium channel the strip lies in, and how thick its walls are. The cover closes it at the bottom. */
const LED_CHANNEL = { w: 17, h: 8, wall: 1.2 }

/**
 * The light under the back edge of a wall cabinet, as it is fitted: an aluminium channel screwed to the
 * bottom, the LED strip stuck in it and a milky cover clicked over. Then its light down the wall, only in
 * the room. None of it counts in the cabinet's size or takes a click. `switchLed` puts it on and off.
 */
function addUnderLight(parent: Group, solid: Extract<SceneSolid, { kind: 'glow' }>, onWall: boolean, bin: Disposable[]) {
  const add = <M extends Material>(geo: BoxGeometry | PlaneGeometry, mat: M) => {
    geo.boundingBox = new Box3()
    const mesh = new Mesh(geo, mat)
    mesh.raycast = () => {}
    parent.add(mesh)
    bin.push({ dispose: () => geo.dispose() }, { dispose: () => mat.dispose() })
    return mesh
  }
  const { w: across, h: high, wall } = LED_CHANNEL
  /** `down` is from the cabinet's bottom, `out` from the wall. */
  const part = (down: number, out: number, h: number, d: number, mat: Material, short = 0) => {
    const mesh = add(new BoxGeometry(solid.w - short, h, d), mat)
    mesh.position.set(solid.x + solid.w / 2, -(solid.y + down + h / 2), -solid.z + out + d / 2)
    return mesh
  }
  const aluminium = metalMaterial('#c9ccce', bin, 0.38)
  part(0, 0, wall, across, aluminium)
  part(0, 0, high, wall, aluminium)
  part(0, across - wall, high, wall, aluminium)
  part(wall, (across - 8) / 2, 0.6, 8, smoothMaterial('#f4f1e4', false, bin))
  const cover = part(high - 1.2, wall, 1.8, across - 2 * wall, new MeshStandardMaterial({ color: LED_COVER_OFF, emissive: solid.color, roughness: 0.55, toneMapped: false }))
  cover.userData.ledCover = true
  switchLed(cover, true)
  if (!onWall) return
  const w = solid.w + 2 * LED_BLEND_MM
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 128
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const image = ctx.createImageData(canvas.width, canvas.height)
  for (let row = 0; row < canvas.height; row++) {
    const far = row / (canvas.height - 1)
    const down = 0.75 * Math.exp(-3.2 * far) * (1 - far)
    for (let col = 0; col < canvas.width; col++) {
      const at = ((col + 0.5) / canvas.width) * w
      const across = Math.min(1, at / (2 * LED_BLEND_MM), (w - at) / (2 * LED_BLEND_MM))
      image.data.set([255, 255, 255, Math.round(255 * down * across)], (row * canvas.width + col) * 4)
    }
  }
  ctx.putImageData(image, 0, 0)
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  bin.push({ dispose: () => map.dispose() })
  const shine = new MeshBasicMaterial({ map, color: solid.color, transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false })
  const light = add(new PlaneGeometry(w, solid.h), shine)
  // Light is no board: the pass that darkens the corners must not see it.
  light.onBeforeRender = (_renderer, _scene, _camera, geometry, used) => geometry.setDrawRange(0, used === shine ? Infinity : 0)
  light.userData.ledLight = true
  light.position.set(solid.x + solid.w / 2, -(solid.y + solid.h / 2), -solid.z + 0.6)
  light.renderOrder = 3
}

export function buildCabinet(
  parent: Group,
  solids: SceneSolid[],
  sheets: ReadonlyMap<string, DecorSheet>,
  anisotropy: number,
  bin: Disposable[],
  /** Darker inside the carcass toward the back. Off for loose pieces (the assembly film). */
  insideShade = true,
  /** It stands in the room: light under it falls on the wall. */
  onWall = false,
): { doors: AnimatedDoor[]; drawers: AnimatedDrawer[] } {
  const doors: AnimatedDoor[] = []
  const drawers: AnimatedDrawer[] = []
  const buckets = new Map<string, { travel: number; soft: boolean; parts: Extract<SceneSolid, { kind: 'box' }>[] }>()
  for (const solid of solids) {
    if (solid.kind === 'dim') continue
    if (solid.kind === 'lift') {
      doors.push(addLift(parent, solid, bin))
      continue
    }
    if (solid.kind === 'glow' && solid.under) {
      addUnderLight(parent, solid, onWall, bin)
      continue
    }
    if (solid.kind === 'glow') {
      doors.push(addGlow(parent, solid, bin))
      continue
    }
    const sheet = solid.kind === 'rail' ? undefined : sheets.get(solid.color.toLowerCase())
    if (solid.kind === 'box' && solid.slide) {
      const bucket = buckets.get(solid.slide.id) ?? { travel: solid.slide.travel, soft: solid.slide.soft === true, parts: [] }
      bucket.parts.push(solid)
      buckets.set(solid.slide.id, bucket)
    } else if (solid.kind === 'box') addBox(parent, solid, sheet, anisotropy, bin)
    else if (solid.kind === 'door') doors.push(addDoor(parent, solid, sheet, anisotropy, bin))
    else if (solid.kind === 'rail') addRail(parent, solid, bin)
  }
  for (const [id, bucket] of buckets) {
    drawers.push(addDrawer(parent, id, bucket.travel, bucket.soft, bucket.parts, sheets, anisotropy, bin))
  }
  if (insideShade) shadeCabinetInside(parent, solids)
  return { doors, drawers }
}
