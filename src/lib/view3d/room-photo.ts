import { wakeOnCall } from '@/lib/view3d/wake-on-call'
import { closingDuration, closingValue, type Closing } from '@/lib/view3d/front-motion'
import { constantWheelZoom } from '@/lib/view3d/wheel-zoom'
import {
  ACESFilmicToneMapping,
  CubeCamera,
  HalfFloatType,
  WebGLCubeRenderTarget,
  Box3,
  Box3Helper,
  BoxGeometry,
  BufferGeometry,
  Line,
  LineBasicMaterial,
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  MOUSE,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  Plane,
  MeshStandardMaterial,
  Matrix4,
  Object3D,
  Path,
  PointLight,
  RectAreaLight,
  CylinderGeometry,
  Shape,
  ShapeGeometry,
  PCFShadowMap,
  PMREMGenerator,
  PerspectiveCamera,
  PlaneGeometry,
  Raycaster,
  RepeatWrapping,
  SRGBColorSpace,
  Scene,
  CanvasTexture,
  DoubleSide,
  TextureLoader,
  Texture,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { columnBox, columnOf, dragSpot, seamsOf, type Side, type Standing } from '@/lib/room-place'
import { attachJoysticks } from '@/lib/view3d/joysticks'
import { attachWalker, type WalkBox } from '@/lib/view3d/walk'
import { CSS2DObject, CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js'
import { addDimensions, addOverallDimensions } from '@/lib/view3d/dimensions'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { shootPhoto } from '@/lib/view3d/photo-shot'
import { goRound, makeLens, type LensSpot } from '@/lib/view3d/lens'
import { graphicsQuality, makePictureDrawer, qualityPixelRatio, qualityShadowSize } from '@/lib/view3d/quality'
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js'
import type { DecorSheet } from '@/lib/finish-photo'
import type { SceneSolid } from '@/lib/cabinets/scene-solids'
import { SKIRTING_OAK, bumpBehind, bumpsAt, pieceLimits, pullToWallsAndBumps, skirtingOf, type RoomPlan } from '@/lib/room'
import {
  DRAFT_OPENING_ID,
  WENGE,
  WENGE_TEXTURE,
  RADIATOR_DEPTH,
  RADIATOR_GAP,
  RADIATOR_SECTION,
  alongGrowsRight,
  fixtureInsert,
  glazed,
  sashCount,
  isFixture,
  onWallFace,
  windowFrame,
  openingColor,
  openingTop,
  obstacleBoxes,
  openingsIn,
  wallLimits,
  wallLength,
  type RoomOpening,
  type RoomWall,
} from '@/lib/room-openings'
import { buildCabinet, refreshMirrors, switchLed } from '@/lib/view3d/assemble'
import { boardsToRecolor, createPulse, recolorCabinet } from '@/lib/view3d/recolor'
import { addObb, meshObb, obbsHit, squareObb } from '@/lib/view3d/collide'
import { DOOR_ENOUGH_DEG, type FrontRef, type Knock, type KnockWhat } from '@/lib/knocks'
import type { OBB } from 'three/addons/math/OBB.js'
import type { Disposable } from '@/lib/view3d/materials'

/** How long a finger stays on a handle for the lens to open, and how far beside it still counts. */
const HOLD_MS = 450
const PULL_REACH_PX = 30

export type RoomPlacement = {
  id: string
  x: number
  y: number
  lift: number
  turn: 0 | 1 | 2 | 3
  /** Footprint on the floor, after the turn. */
  w: number
  d: number
  solids: SceneSolid[]
  /** The cabinet's own outer size (legs in the height), before the turn. Written on the picture. */
  size?: { w: number; h: number; d: number }
  /**
   * Which sizes to write. `outer` (default): only width, height and depth.
   * `detail`: every size from the drawing, for the cabinet being edited. `none`: nothing.
   * `picked`: the outer ones, only while the cabinet is picked.
   */
  dims?: 'outer' | 'detail' | 'none' | 'picked'
  /** A short note written over the cabinet, such as its price for the client. */
  tag?: string
  /** Boards at the front of its place, with nothing behind them (a plinth, a filler). */
  byFront?: boolean
  /** A bed: how high the mattress reaches from its bottom. Nothing slides or swings in below that. */
  fullUpTo?: number
  /** Real furniture: no other cabinet is dragged through it (a worktop only follows its cabinets). */
  solid?: boolean
  /** The piece under it in one column: the two are dragged together. */
  on?: string
}

/** Things that slide along the picked worktop when they are dragged: a hob, a sink. */
export type RoomSlide = {
  /** The worktop's piece id. */
  id: string
  /** Which way they go, and the height of the worktop's face. */
  axis: 'x' | 'y'
  top: number
  /** `key` is the `piece` name of its parts. */
  limit: (key: string, by: number) => StretchResult | null
  done: (key: string, by: number) => void
}

export type RoomFront = {
  id: string
  kind: 'door' | 'drawer'
  open: boolean
}

export type RoomHit =
  | { kind: 'opening'; id: string; wall: RoomWall; along: number; up: number }
  | { kind: 'wall'; wall: RoomWall; along: number; up: number }
  | { kind: 'busy' }

/** A rectangle on the floor, in room mm: x from the left wall, y from the front wall. */
export type FloorRect = { x: number; y: number; w: number; d: number }

/** Lamp on or off, day or night, and the windows' blinds down (true) or up. */
export type RoomLighting = { lamp: boolean; night: boolean; blinds?: boolean; /** The LED strips under the wall cabinets. Missing: on. */ led?: boolean }

export type RoomView = { camera: [number, number, number]; target: [number, number, number]; fov: number }

/** What a pull on one side comes to: how far it goes, the box it makes, and what is written on it. */
export type StretchResult = { by: number; box: Standing; text: string; bad?: boolean }

export type RoomStretch = {
  /** The picked cabinet as it stands. */
  box: Standing
  sides: Side[]
  limit: (side: Side, by: number) => StretchResult
  done: (side: Side, by: number) => void
}

export type RoomStudio = {
  /**
   * A still photo of the current view, better than the live picture: soft shadows, smooth edges,
   * shaded corners. Takes a few seconds; `onProgress` gets 0..1. Null when it could not be made.
   */
  photo(onProgress?: (done: number) => void): Promise<Blob | null>
  /** Where the camera stands and looks, in scene mm, to send along with a question about the picture. */
  view(): RoomView
  /** Puts the camera back where `view()` said, to see the same picture. */
  setView(view: RoomView): void
  setRoom(
    room: RoomPlan,
    placements: RoomPlacement[],
    sheets: ReadonlyMap<string, DecorSheet>,
    focusId?: string,
  ): void
  /**
   * What `setRoom` will get once its decors are ready: the boards that will change colour pulse
   * until then. Null: nothing is on its way.
   */
  setComing(placements: RoomPlacement[] | null): void
  /** Opens a shut door or drawer, and shuts an open one. */
  toggle(id: string): void
  fronts(): RoomFront[]
  /** The doors and drawers that run into something as they open. Worked out a moment after each change. */
  knocks(): Knock[]
  onKnocks(listener: (knocks: Knock[]) => void): () => void
  /** A front was stopped on its way open: which one, and by what. */
  onStopped(listener: (front: FrontRef, what: KnockWhat) => void): () => void
  /** Turns the camera to these fronts and opens them one after another, to see where they stop. */
  showFronts(ids: string[]): void
  /** Steps back so the whole room is in the picture, to place cabinets in it. */
  showRoom(): void
  /** Brings the camera right up to a handle; again: to the next one. False when there are no handles. */
  showPull(): boolean
  /** Whether the camera is at a handle, and back to where it was before. */
  atPull(): boolean
  leavePull(): void
  /** What the cursor is on: an opening, a clear wall, or a cabinet in front of the wall. */
  hit(clientX: number, clientY: number, ignoreId?: string): RoomHit | null
  /** The wall the cursor points at, including through a window hole. */
  aimWall(clientX: number, clientY: number): { wall: RoomWall; along: number; up: number } | null
  /** Where the cursor falls on one wall, so a new opening can be drawn from here to there. */
  aimOn(clientX: number, clientY: number, wall: RoomWall): { along: number; up: number } | null
  /** Draw a temporary opening list without rebuilding the furniture. */
  preview(openings: RoomOpening[]): void
  setSelected(id: string | null): void
  /** Outlines one placed cabinet (a room piece id), or none. */
  setPicked(id: string | null): void
  /** Called when a click lands on a cabinet (its piece id) or on empty room (null). */
  onPick(listener: (id: string | null) => void): () => void
  /**
   * When on, the left button drags a rectangle on the floor instead of turning the camera.
   * The finished rectangle goes to `onSketch`, in room mm (x from the left wall, y from the front wall).
   */
  setDrawing(on: boolean): void
  onSketch(listener: (rect: FloorRect) => void): () => void
  /** The floor spot a finger over the picture points at, kept in the room. Null when it is outside the picture. */
  floorUnder(clientX: number, clientY: number): { x: number; y: number } | null
  /** Shows a drawn rectangle on the floor, or hides it. */
  showSketch(rect: FloorRect | null): void
  /** When on, the picked cabinet can be dragged over the floor with the left button. */
  setMovable(on: boolean): void
  /**
   * Round grips on the sides of the picked cabinet: pulled with the mouse or a finger they make it
   * wider, taller or deeper. `limit` says how far a pull really goes. Null: no grips.
   */
  setStretch(stretch: RoomStretch | null): void
  /** What can be dragged along the picked worktop. */
  setSlide(slide: RoomSlide | null): void
  /**
   * When on, Shift + drag moves any cabinet (it gets picked as it is grabbed), whether or not
   * moving is on. Without Shift the drag still turns the view.
   */
  setShiftMove(on: boolean): void
  /** A dragged cabinet was dropped: its piece id and new spot, in room mm. */
  onMoved(listener: (id: string, x: number, y: number) => void): () => void
  /** Left button orbits while navigating. A drawing tool takes that button. */
  setNavigate(on: boolean): void
  /**
   * The room's light: the ceiling lamp in the middle on or off, and day or night outside.
   * Daylight (or moonlight) comes in only through a window, and only a little.
   */
  setLighting(lighting: RoomLighting): void
  /**
   * Walking round the room as in a game: W A S D and the mouse, or a thumb stick on a phone.
   * A click or tap opens and shuts doors and drawers. Off goes back to turning round the room.
   */
  setWalk(on: boolean | 'free'): void
  /**
   * W A S D move the camera where it looks (E / Q straight up and down, Shift faster) while the
   * mouse keeps turning round the room. Nothing stops it but the floor. For the design view.
   */
  setKeyFly(on: boolean): void
  /** Opens every door and drawer, or shuts them all. */
  setAllFronts(open: boolean): void
  subscribe(listener: () => void): () => void
  dispose(): void
}

const plankTextures = new Map<string, CanvasTexture>()

/** One square of the texture is 1200 mm of floor: six boards, each 200 mm wide. */
function floorTexture(color: string): CanvasTexture {
  const cached = plankTextures.get(color)
  if (cached) return cached
  const canvas = document.createElement('canvas')
  canvas.width = 768
  canvas.height = 768
  const ctx = canvas.getContext('2d')
  const base = new Color(color)
  if (ctx) {
    ctx.fillStyle = `#${base.getHexString()}`
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    const boards = 6
    const board = canvas.height / boards
    let seed = [...color].reduce((sum, ch) => sum + ch.charCodeAt(0), 1)
    const rand = () => {
      seed = (seed * 16807) % 2147483647
      return (seed & 0xffff) / 0xffff
    }
    for (let row = 0; row < boards; row++) {
      const tone = (rand() - 0.5) * 0.08
      const tint = base.clone().offsetHSL(0, 0, tone)
      ctx.fillStyle = `#${tint.getHexString()}`
      ctx.fillRect(0, row * board, canvas.width, board - 2)
      ctx.strokeStyle = 'rgba(60,40,20,0.18)'
      ctx.lineWidth = 2
      const joint = (0.28 + rand() * 0.44) * canvas.width
      const shift = row % 2 === 0 ? 0 : canvas.width * 0.37
      ctx.beginPath()
      ctx.moveTo((joint + shift) % canvas.width, row * board)
      ctx.lineTo((joint + shift) % canvas.width, (row + 1) * board)
      ctx.stroke()
      ctx.globalAlpha = 0.045
      ctx.strokeStyle = '#3a2a18'
      for (let line = 0; line < 5; line++) {
        const y = row * board + 8 + rand() * (board - 16)
        ctx.beginPath()
        ctx.moveTo(0, y)
        ctx.lineTo(canvas.width, y + (rand() - 0.5) * 6)
        ctx.stroke()
      }
      ctx.globalAlpha = 1
    }
  }
  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  tex.wrapS = RepeatWrapping
  tex.wrapT = RepeatWrapping
  tex.anisotropy = 8
  plankTextures.set(color, tex)
  return tex
}

/**
 * A photo made into a seamless tile, in two passes. First left to right: the photo shifted by
 * half its width (whose left and right edges meet exactly when repeated) shows at the sides, the
 * photo itself in the middle, with a soft blend between. Then the same top to bottom on that.
 * Repeated copies then flow into one another with no hard cut line.
 */
function seamlessTile(img: HTMLImageElement, canvas: HTMLCanvasElement, onlyAlong = false) {
  const scale = Math.min(1, (onlyAlong ? 1024 : 512) / Math.max(img.naturalWidth, img.naturalHeight, 1))
  const w = Math.max(2, Math.round(img.naturalWidth * scale))
  const h = Math.max(2, Math.round(img.naturalHeight * scale))
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return
  ctx.drawImage(img, 0, 0, w, h)
  // The blend runs over a third of the way in from each edge, eased so no step shows.
  const ease = (t: number) => {
    const c = Math.max(0, Math.min(1, t))
    return c * c * (3 - 2 * c)
  }
  const pass = (src: Uint8ClampedArray, alongX: boolean): Uint8ClampedArray => {
    const dst = new Uint8ClampedArray(src.length)
    const hx = alongX ? Math.floor(w / 2) : 0
    const hy = alongX ? 0 : Math.floor(h / 2)
    for (let y = 0; y < h; y++) {
      const sy = (y + hy) % h
      for (let x = 0; x < w; x++) {
        const m = alongX ? ease(Math.min(x, w - 1 - x) / (w / 3)) : ease(Math.min(y, h - 1 - y) / (h / 3))
        const sx = (x + hx) % w
        const a = (y * w + x) * 4
        const b = (sy * w + sx) * 4
        dst[a] = src[a]! * m + src[b]! * (1 - m)
        dst[a + 1] = src[a + 1]! * m + src[b + 1]! * (1 - m)
        dst[a + 2] = src[a + 2]! * m + src[b + 2]! * (1 - m)
        dst[a + 3] = 255
      }
    }
    return dst
  }
  const first = pass(ctx.getImageData(0, 0, w, h).data, true)
  const out = ctx.createImageData(w, h)
  // A board (the skirting) is blended only along its length: its top and bottom edges stay as they are.
  out.data.set(onlyAlong ? first : pass(first, false))
  ctx.putImageData(out, 0, 0)
}

/** A photo laid over a wall, the floor, the ceiling or a bump, as a seamless tile. Made once per picture. */
const photoTextures = new Map<string, Texture>()
const photoWaits = new Map<string, Promise<void>>()
function photoTexture(url: string, onLoad: () => void, onlyAlong = false): Texture {
  const key = onlyAlong ? `${url}#along` : url
  const cached = photoTextures.get(key)
  if (cached) return cached
  let done = () => {}
  photoWaits.set(key, new Promise((resolve) => (done = resolve)))
  // The ready decors (the laminate) are tiles already, laid out board by board: used as they are.
  if (url.startsWith('/textures/') && !onlyAlong) {
    const ready = new TextureLoader().load(
      url,
      () => {
        done()
        onLoad()
      },
      undefined,
      () => done(),
    )
    ready.colorSpace = SRGBColorSpace
    ready.wrapS = RepeatWrapping
    ready.wrapT = RepeatWrapping
    ready.anisotropy = 8
    photoTextures.set(url, ready)
    return ready
  }
  // No picture until the tile is made: a size given once cannot change on the graphics card.
  const tex = new Texture()
  tex.colorSpace = SRGBColorSpace
  tex.wrapS = RepeatWrapping
  tex.wrapT = RepeatWrapping
  tex.anisotropy = 8
  const img = new Image()
  img.onload = () => {
    const canvas = document.createElement('canvas')
    seamlessTile(img, canvas, onlyAlong)
    // Copies made before the photo came (one per wall or bump) share this picture and update too.
    tex.image = canvas
    tex.needsUpdate = true
    done()
    onLoad()
  }
  img.onerror = () => done()
  img.src = url
  photoTextures.set(key, tex)
  return tex
}

/** Loads a photo for the floor, a wall or the ceiling before the room gets it. */
export function loadRoomPicture(url: string): Promise<void> {
  photoTexture(url, () => {})
  return photoWaits.get(url) ?? Promise.resolve()
}

/** Texture coordinates in millimetres on every face of a box, so a pattern keeps its size on all sides. */
function millimetreUV(mesh: Mesh) {
  const pos = mesh.geometry.getAttribute('position')
  const normal = mesh.geometry.getAttribute('normal')
  const uv = mesh.geometry.getAttribute('uv')
  for (let i = 0; i < uv.count; i++) {
    const nx = Math.abs(normal.getX(i))
    const ny = Math.abs(normal.getY(i))
    const [u, v] = nx > 0.5 ? [pos.getZ(i), pos.getY(i)] : ny > 0.5 ? [pos.getX(i), pos.getZ(i)] : [pos.getX(i), pos.getY(i)]
    uv.setXY(i, u, v)
  }
  uv.needsUpdate = true
}

/** The venge wood photo, loaded once. Its grain runs up and down. */
let wengeTexture: Texture | null = null
function wenge(onLoad: () => void): Texture {
  if (wengeTexture) return wengeTexture
  const tex = new TextureLoader().load(WENGE_TEXTURE, onLoad)
  tex.colorSpace = SRGBColorSpace
  tex.wrapS = RepeatWrapping
  tex.wrapT = RepeatWrapping
  tex.anisotropy = 8
  // Texture coordinates are millimetres: one copy of the photo per 600 mm.
  tex.repeat.set(1 / 600, 1 / 600)
  wengeTexture = tex
  return tex
}

/** Venetian blind slats: one light slat with its shadow line, repeated every 25 mm. */
let slatTexture: CanvasTexture | null = null
function slats(): CanvasTexture {
  if (slatTexture) return slatTexture
  const canvas = document.createElement('canvas')
  canvas.width = 8
  canvas.height = 32
  const ctx = canvas.getContext('2d')
  if (ctx) {
    const g = ctx.createLinearGradient(0, 0, 0, 32)
    g.addColorStop(0, '#fbf8f1')
    g.addColorStop(0.7, '#e9e2d3')
    g.addColorStop(0.82, '#cfc6b4')
    g.addColorStop(0.9, '#8f877a')
    g.addColorStop(1, '#efe9dc')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 8, 32)
  }
  slatTexture = new CanvasTexture(canvas)
  slatTexture.colorSpace = SRGBColorSpace
  slatTexture.wrapS = RepeatWrapping
  slatTexture.wrapT = RepeatWrapping
  return slatTexture
}

/**
 * Fine plaster: grey noise the walls and the ceiling take as a faint relief, so they are not
 * flat plastic. One square is 600 mm. Not on the light setting.
 */
let plaster: CanvasTexture | null = null
function plasterTexture(): CanvasTexture {
  if (plaster) return plaster
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  const ctx = canvas.getContext('2d')
  if (ctx) {
    const image = ctx.createImageData(256, 256)
    let seed = 7
    const rand = () => {
      seed = (seed * 16807) % 2147483647
      return (seed & 0xffff) / 0xffff
    }
    // Two layers: fine grain, and soft blotches of a trowel four times larger.
    const coarse: number[] = []
    for (let i = 0; i < 64 * 64; i++) coarse.push(rand())
    for (let y = 0; y < 256; y++) {
      for (let x = 0; x < 256; x++) {
        const c = coarse[((y >> 2) % 64) * 64 + ((x >> 2) % 64)]!
        const v = 128 + (rand() - 0.5) * 70 + (c - 0.5) * 40
        const at = (y * 256 + x) * 4
        image.data[at] = v
        image.data[at + 1] = v
        image.data[at + 2] = v
        image.data[at + 3] = 255
      }
    }
    ctx.putImageData(image, 0, 0)
  }
  plaster = new CanvasTexture(canvas)
  plaster.wrapS = RepeatWrapping
  plaster.wrapT = RepeatWrapping
  return plaster
}

function wallMaterial(color: string) {
  return new MeshStandardMaterial({
    color,
    roughness: 0.9,
    metalness: 0,
    envMapIntensity: 0.22,
  })
}

/**
 * A photograph of the whole room. The camera stands inside, about eye height,
 * with daylight from a window on the left wall.
 */
export function mountRoomStudio(host: HTMLElement): RoomStudio {
  const quality = graphicsQuality()
  const renderer = new WebGLRenderer({ antialias: quality !== 'low', alpha: false })
  renderer.setPixelRatio(qualityPixelRatio(quality))
  renderer.outputColorSpace = SRGBColorSpace
  renderer.toneMapping = ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.08
  renderer.shadowMap.enabled = quality !== 'low'
  renderer.shadowMap.type = PCFShadowMap
  // Shadows do not change when only the camera turns, so they are worked out again only when
  // something in the scene changes (see the render loop).
  renderer.shadowMap.autoUpdate = false
  renderer.domElement.style.width = '100%'
  renderer.domElement.style.height = '100%'
  renderer.domElement.style.display = 'block'
  renderer.domElement.style.touchAction = 'none'
  // A held finger must not start the phone's text selection.
  renderer.domElement.style.setProperty('user-select', 'none')
  renderer.domElement.style.setProperty('-webkit-user-select', 'none')
  renderer.domElement.style.setProperty('-webkit-touch-callout', 'none')
  if (getComputedStyle(host).position === 'static') host.style.position = 'relative'
  host.appendChild(renderer.domElement)
  const labels = new CSS2DRenderer()
  labels.domElement.style.position = 'absolute'
  labels.domElement.style.inset = '0'
  labels.domElement.style.pointerEvents = 'none'
  host.appendChild(labels.domElement)
  renderer.setSize(host.clientWidth || 960, host.clientHeight || 640, false)
  renderer.setClearColor(0xc5d4e0)

  const scene = new Scene()
  const pmrem = new PMREMGenerator(renderer)
  const envRoom = new RoomEnvironment()
  const env = pmrem.fromScene(envRoom, 0.04).texture
  scene.environment = env
  scene.environmentIntensity = 0.42
  envRoom.traverse((child) => {
    const mesh = child as Mesh
    if (!mesh.isMesh) return
    mesh.geometry.dispose()
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
    mats.forEach((mat) => mat.dispose())
  })
  pmrem.dispose()

  const camera = new PerspectiveCamera(38, 1, 30, 80000)
  const picture = makePictureDrawer(renderer, scene, camera, quality)
  const lens = makeLens(host, renderer, scene)
  const controls = new OrbitControls(camera, renderer.domElement)
  controls.enableDamping = true
  controls.dampingFactor = 0.08
  controls.panSpeed = 4
  // Zoom right up to any detail: the wheel goes toward the spot under the pointer, with no stop
  // close in. The near plane follows the distance, so nothing close gets cut away.
  controls.minDistance = 2
  controls.maxDistance = 12000
  controls.zoomToCursor = true
  controls.addEventListener('change', () => {
    // OrbitControls pans slower the closer the camera is. Speed it back up so a drag with the
    // right button moves the room as fast close in as it does from a normal view of it.
    const distance = camera.position.distanceTo(controls.target)
    controls.panSpeed = 4 * Math.max(1, 2500 / Math.max(1, distance))
    const want = Math.min(30, Math.max(0.5, camera.position.distanceTo(controls.target) / 60))
    if (Math.abs(camera.near - want) < 0.01) return
    camera.near = want
    camera.updateProjectionMatrix()
  })
  controls.maxPolarAngle = Math.PI * 0.58
  controls.minPolarAngle = 0.55
  controls.target.set(-2000, 900, 2200)
  controls.addEventListener('start', () => {
    userMoved = true
  })

  // Light comes from the ceiling lamp and, through a window, from outside. Only a faint even
  // glow stays besides, so a dark room is still readable.
  RectAreaLightUniformsLib.init()
  let lighting: RoomLighting = { lamp: true, night: false, blinds: true }
  // Blinds a click turned the other way from the room-wide setting, by window id.
  const blindsFlipped = new Set<string>()
  const blindsDown = (opening: { id: string }) => (lighting.blinds !== false) !== blindsFlipped.has(opening.id)
  // The window the daylight comes through has its blinds down: less light gets in.
  let mainWindowShaded = false
  let hasWindow = false
  const ambient = new HemisphereLight(0xfff4e4, 0xb7ab9a, 0.1)
  scene.add(ambient)
  // Sunlight (or moonlight) through the window: the walls cast shadows, so it falls only
  // through the opening.
  const sun = new DirectionalLight(0xfff3e2, 1.2)
  sun.castShadow = true
  sun.shadow.mapSize.setScalar(qualityShadowSize(quality, 2048))
  sun.shadow.radius = quality === 'high' ? 4 : 2
  sun.shadow.bias = -0.00025
  sun.shadow.normalBias = 6
  // The soft glow of the sky from the window opening itself.
  const skyGlow = new RectAreaLight(0xdfeaf7, 1, 1000, 1000)
  // The ceiling lamp in the middle of the room: a round fitting and a warm light under it.
  const lamp = new PointLight(0xffe2b8, 5e6, 0, 2)
  lamp.castShadow = true
  lamp.shadow.mapSize.setScalar(qualityShadowSize(quality, 1024))
  // A lamp is not a point: its shadows fade at the edge (about 1–2 cm under a shelf) instead of
  // cutting from black to white. And the white walls throw light back into them, so they are
  // never quite black.
  lamp.shadow.radius = quality === 'high' ? 14 : 8
  lamp.shadow.intensity = 0.8
  // The depth bias is tiny: a larger one let the light in 3–4 cm under every shelf, where the
  // shelf meets the back. Nothing stands closer than 10 cm to the lamp, so the near plane is there.
  lamp.shadow.camera.near = 100
  lamp.shadow.camera.far = 30000
  lamp.shadow.bias = -0.00003
  lamp.shadow.normalBias = 4
  const lampGeo = new CylinderGeometry(170, 190, 55, 48)
  const lampMat = new MeshStandardMaterial({ color: '#f7f5f0', emissive: '#fff1d6', emissiveIntensity: 1.6, roughness: 0.6 })
  const lampShade = new Mesh(lampGeo, lampMat)
  const fill = new DirectionalLight(0xd7e4f4, 0)
  // Mirror in X so the right wall stays on the right of the picture, the same
  // way as the plan. A negative scale keeps the wall faces one-sided: from
  // outside a wall you still see into the room, not the back of the wall.
  const view = new Group()
  view.scale.x = -1
  scene.add(view)
  view.add(sun)
  view.add(sun.target)
  view.add(fill)
  view.add(skyGlow)
  view.add(lamp)
  view.add(lampShade)

  const shell = new Group()
  view.add(shell)
  const furniture = new Group()
  view.add(furniture)

  const floorMat = new MeshPhysicalMaterial({
    color: '#ffffff',
    roughness: 0.42,
    metalness: 0,
    clearcoat: 0.14,
    clearcoatRoughness: 0.38,
    envMapIntensity: 0.28,
  })
  const floor = new Mesh(new PlaneGeometry(1, 1), floorMat)
  floor.rotation.x = -Math.PI / 2
  floor.receiveShadow = true
  shell.add(floor)

  const walls = wallMaterial('#f3efe6')
  const ceilingMat = new MeshStandardMaterial({ color: '#f6f4f0', roughness: 0.94, metalness: 0, envMapIntensity: 0.15 })
  // Medium and strong: plaster relief on the walls and ceiling, the board joints sunk into the floor.
  const relief = quality !== 'low'
  const ceilingPlaster = relief ? plasterTexture().clone() : null
  if (relief) {
    // The walls are measured in mm: one square of plaster every 600 mm.
    const wallPlaster = plasterTexture().clone()
    wallPlaster.repeat.set(1 / 600, 1 / 600)
    walls.bumpMap = wallPlaster
    walls.bumpScale = quality === 'high' ? 1.2 : 0.8
    ceilingMat.bumpMap = ceilingPlaster
    ceilingMat.bumpScale = 0.6
  }
  const trimMat = new MeshStandardMaterial({ color: '#f7f4ef', roughness: 0.72, metalness: 0 })
  const frameMat = new MeshStandardMaterial({ color: '#f4f1eb', roughness: 0.55, metalness: 0 })
  const glassMat = new MeshStandardMaterial({
    color: '#d5e6f5',
    emissive: '#f4f8fc',
    emissiveIntensity: 0.85,
    roughness: 0.08,
    metalness: 0,
    envMapIntensity: 0.4,
  })

  const makePlane = (material: MeshStandardMaterial | MeshPhysicalMaterial) => {
    const mesh = new Mesh(new PlaneGeometry(1, 1), material)
    mesh.receiveShadow = true
    // Walls and ceiling block the light from outside: it reaches in only through a window.
    mesh.castShadow = true
    shell.add(mesh)
    return mesh
  }
  const ceiling = makePlane(ceilingMat)
  const backWall = makePlane(walls)
  const frontWall = makePlane(walls)
  const leftWall = makePlane(walls)
  const rightWall = makePlane(walls)
  ceiling.receiveShadow = false

  const trimGeo = new BoxGeometry(1, 1, 1)
  const trims = [0, 1, 2, 3].map(() => {
    const mesh = new Mesh(trimGeo, trimMat)
    mesh.receiveShadow = true
    shell.add(mesh)
    return mesh
  })

  const frameGeo = new BoxGeometry(1, 1, 1)
  const frames = [0, 1, 2, 3].map(() => {
    const mesh = new Mesh(frameGeo, frameMat)
    mesh.castShadow = true
    shell.add(mesh)
    return mesh
  })
  const glass = new Mesh(new PlaneGeometry(1, 1), glassMat)
  glass.rotation.y = Math.PI / 2
  shell.add(glass)
  glass.visible = false
  for (const mesh of frames) mesh.visible = false
  for (const mesh of trims) mesh.visible = false

  const wallOf: Record<RoomWall, Mesh> = {
    front: frontWall,
    back: backWall,
    left: leftWall,
    right: rightWall,
  }
  for (const name of Object.keys(wallOf) as RoomWall[]) wallOf[name].userData.roomWall = name
  // Mirrors show a picture of the room taken all round from its middle (see refreshMirrors).
  // From inside the room every wall and the ceiling face the camera, so the picture is whole.
  const mirrorShot = new WebGLCubeRenderTarget(512, { type: HalfFloatType })
  const mirrorCamera = new CubeCamera(20, 40000, mirrorShot)
  scene.add(mirrorCamera)
  let mirrorsDirty = true
  let mirrorsAgainAt = 0
  const features = new Group()
  shell.add(features)
  let featureBin: Disposable[] = []
  let selectedOpening: string | null = null
  let paintedRoom: RoomPlan | null = null
  let paintedList: RoomOpening[] = []

  let bin: Disposable[] = []
  let userMoved = false
  let disposed = false
  let frame = 0

  type Angle = {
    now: number
    target: number
    kind: 'door' | 'drawer'
    from: number
    glide: number
    /** Where it was last sent: open or shut. A front stopped by something on the way keeps this. */
    goal: boolean
    /** While it shuts: soft (damper) or plain (knock), see front-motion. */
    close?: Closing | null
  }
  const DRAWER_GLIDE_S = 0.7
  let allFrontsTicket = 0
  const angles = new Map<string, Angle>()
  type Mover = {
    id: string
    kind: 'door' | 'drawer'
    openDeg: number
    /** How it shuts; missing for a lamp or a bed's lift. */
    shut?: Omit<Closing, 'from' | 't'>
    apply: (value: number) => void
    /** The cabinet it belongs to. */
    pieceId: string
    /** Its parts, to tell when it runs into something. Empty: it never stops (a lamp, a bed lift). */
    meshes: Mesh[]
    /** Parts inside the cabinet (a hinge's arm): they only meet the cabinet's own fronts. */
    inside?: Set<Mesh>
    /** What has to be brought up to date after `apply` before its parts are measured. */
    refresh: () => void
    /** The cabinet's group, to know which way is its front. */
    stand: Object3D
    /** A bed's lift: its frame, only for telling beforehand what it runs into. */
    frame?: Mesh[]
    /** All the room it takes from shut to open. Worked out when first needed. */
    sweep?: Box3
  }
  let movers: Mover[] = []
  // What moving fronts can run into, besides each other: the hinge plates inside each cabinet,
  // each cabinet's own body (for the cabinet next to it), the walls, bumps and radiators.
  /** `own`: a part of the same cabinet (a front, a hinge plate), which inside parts can meet. */
  type Solid = { key: string; obb: OBB; own?: boolean; what: KnockWhat }
  let hingePlates = new Map<string, Mesh[]>()
  /** Each cabinet's boards that do not move, for the fronts of the others. Measured when first needed. */
  type PieceBody = { pieceId: string; meshes: Mesh[]; block: OBB | null; boards?: { obb: OBB; box: Box3 }[] }
  /** What the furniture was last built from, to repaint only the boards when nothing but colours changes. */
  let laid: { room: RoomPlan; placements: RoomPlacement[] } | null = null
  let laidRoots = new Map<string, { root: Group; stand: Group; at: Vector3; solids: SceneSolid[] }>()
  /** Something was dragged by hand since: then all is laid again. */
  let handled = false
  const pulse = createPulse()
  let pieceBodies: PieceBody[] = []
  let roomSolids: Solid[] = []
  /** What stands out of the walls: sockets, switches, window sills, a room door's handle and casing. */
  let wallThings: { solid: Solid; box: Box3 }[] | null = null
  /** Doors in the room swing as far as real 110° hinges let them, unless something is in the way. */
  const ROOM_DOOR_OPEN_DEG = 110
  /** Parts that only touch (flush with a wall, side by side) are not a collision. */
  const TOUCH_MM = 1.5
  const frameInverse = new Matrix4()
  const partsOf = (mover: Mover): OBB[] => partsWithPlace(mover).map((part) => part.obb)
  const partsWithPlace = (mover: Mover): { obb: OBB; inside: boolean }[] => {
    const out: { obb: OBB; inside: boolean }[] = []
    for (const mesh of mover.meshes) {
      const obb = meshObb(mesh, frameInverse, TOUCH_MM)
      if (obb) out.push({ obb, inside: mover.inside?.has(mesh) ?? false })
    }
    return out
  }
  const wallThingsNow = () => {
    if (wallThings) return wallThings
    const out: { solid: Solid; box: Box3 }[] = []
    const { width, depth } = roomSize
    features.updateWorldMatrix(true, true)
    features.children.forEach((mesh, index) => {
      if (!(mesh instanceof Mesh)) return
      const opening = paintedList.find((item) => item.id === mesh.userData.openingId)
      if (!opening || opening.id === DRAFT_OPENING_ID) return
      // The hole for a hood's pipe is level with the wall.
      if (opening.kind === 'vent') return
      const kind = isFixture(opening.kind)
        ? opening.kind === 'switch' ? 'switch' : 'socket'
        : opening.kind === 'window' ? 'sill' : opening.kind === 'door' ? 'roomDoor' : null
      if (!kind) return
      const obb = meshObb(mesh, frameInverse, 0)
      if (!obb) return
      const box = new Box3()
      addObb(box, obb)
      // Only the part of an opening that comes out into the room, past the wall's face.
      if (box.max.x < 2 || box.min.x > width - 2 || box.max.z < 2 || box.min.z > depth - 2) return
      out.push({ solid: { key: `on-wall:${index}`, obb, what: { kind } }, box })
    })
    wallThings = out
    return out
  }
  const boardsOf = (body: PieceBody) => {
    body.boards ??= [
      ...body.meshes.flatMap((mesh) => meshObb(mesh, frameInverse, TOUCH_MM) ?? []),
      ...(body.block ? [body.block] : []),
    ].map((obb) => {
      const box = new Box3()
      addObb(box, obb)
      return { obb, box }
    })
    return body.boards
  }
  /** The room a front takes from shut to open. Leaves it where it was. */
  const sweepOf = (mover: Mover): Box3 => {
    if (mover.sweep) return mover.sweep
    const box = new Box3()
    const stops = mover.kind === 'drawer' ? [0, 1] : [0, 0.25, 0.5, 0.75, 1].map((share) => share * mover.openDeg)
    for (const value of stops) {
      mover.apply(value)
      mover.refresh()
      for (const obb of partsOf(mover)) addObb(box, obb)
    }
    mover.apply(angles.get(mover.id)?.now ?? 0)
    mover.refresh()
    // Between two stops a door's edge bulges out a little more.
    if (mover.kind === 'door') box.expandByScalar(60)
    mover.sweep = box
    return box
  }
  const refOf = (mover: Mover): FrontRef => ({ id: mover.id, pieceId: mover.pieceId, kind: mover.frame ? 'lift' : mover.kind })
  /**
   * Everything a mover can run into, where it is now: `own` in its own cabinet, `others` in the
   * room and on the other cabinets. Only what stands in the room it takes is looked at.
   */
  const solidsFor = (mover: Mover, which: { own: boolean; others: boolean } = { own: true, others: true }): Solid[] => {
    const out: Solid[] = []
    if (which.others) {
      const sweep = sweepOf(mover)
      out.push(...roomSolids)
      for (const thing of wallThingsNow()) if (sweep.intersectsBox(thing.box)) out.push(thing.solid)
      for (const body of pieceBodies) {
        if (body.pieceId === mover.pieceId) continue
        boardsOf(body).forEach((board, index) => {
          if (sweep.intersectsBox(board.box)) out.push({ key: `piece:${body.pieceId}#${index}`, obb: board.obb, what: { kind: 'piece', pieceId: body.pieceId } })
        })
      }
      for (const other of movers) {
        if (other.pieceId === mover.pieceId || other.meshes.length === 0 || !sweep.intersectsBox(sweepOf(other))) continue
        const open = (angles.get(other.id)?.now ?? 0) > 0.02
        const what: KnockWhat = open ? { kind: 'front', front: refOf(other) } : { kind: 'piece', pieceId: other.pieceId }
        partsOf(other).forEach((obb, index) => out.push({ key: `${other.id}#${index}`, obb, what }))
      }
    }
    if (which.own) {
      for (const other of movers) {
        if (other === mover || other.pieceId !== mover.pieceId || other.meshes.length === 0) continue
        // Drawers slide side by side and doors swing side by side: only a door and a drawer meet.
        if (other.kind === mover.kind) continue
        partsOf(other).forEach((obb, index) => out.push({ key: `${other.id}#${index}`, obb, own: true, what: { kind: 'front', front: refOf(other) } }))
      }
      if (mover.kind === 'drawer') {
        ;(hingePlates.get(mover.pieceId) ?? []).forEach((mesh, index) => {
          const obb = meshObb(mesh, frameInverse, 0)
          if (obb) out.push({ key: `plate#${index}`, obb, own: true, what: { kind: 'hinge' } })
        })
      }
    }
    return out
  }
  /** Which of its parts touch which solid at this value. */
  const contactsAt = (mover: Mover, value: number, solids: Solid[]): Map<string, KnockWhat> => {
    mover.apply(value)
    mover.refresh()
    const found = new Map<string, KnockWhat>()
    partsWithPlace(mover).forEach((part, index) => {
      for (const solid of solids) {
        if (part.inside && !solid.own) continue
        if (obbsHit(part.obb, solid.obb)) found.set(`${index}|${solid.key}`, solid.what)
      }
    })
    return found
  }
  /**
   * How far a front can go from `from` toward `to` before it runs into something it was not
   * already touching. What it touches where it is now, or when it is shut (a drawer drawn into a
   * hinge, or right up to the back by the wall), never holds it.
   */
  let stoppedBy: KnockWhat | null = null
  const reachable = (mover: Mover, from: number, to: number, given?: Solid[]): number => {
    stoppedBy = null
    if (mover.meshes.length === 0 || from === to) return to
    frameInverse.copy(furniture.matrixWorld).invert()
    const solids = given ?? solidsFor(mover)
    const start = new Set(contactsAt(mover, from, solids).keys())
    if (from !== 0) for (const key of contactsAt(mover, 0, solids).keys()) start.add(key)
    const blocked = (value: number) => {
      for (const [key, what] of contactsAt(mover, value, solids)) {
        if (start.has(key)) continue
        stoppedBy = what
        return true
      }
      return false
    }
    let result = to
    if (blocked(to)) {
      let lo = from
      let hi = to
      for (let i = 0; i < 8; i++) {
        const mid = (lo + hi) / 2
        if (blocked(mid)) hi = mid
        else lo = mid
      }
      result = lo
    }
    mover.apply(result)
    mover.refresh()
    return result
  }
  /** From shut toward `to` in small steps, so nothing thin on the way is jumped over. */
  const firstStop = (mover: Mover, to: number, solids: Solid[]): { reach: number; what: KnockWhat } | null => {
    const steps = mover.kind === 'drawer' ? 6 : Math.max(1, Math.ceil(to / 10))
    for (let i = 1; i <= steps; i++) {
      const next = (to * i) / steps
      const from = (to * (i - 1)) / steps
      // What it touches while shut never counts, so each step is measured from there.
      const reach = reachable(mover, from, next, solids)
      const what = stoppedBy as KnockWhat | null
      if (reach !== next && what) return { reach, what }
    }
    return null
  }
  /**
   * Opens every front in turn (without showing it) and notes what it runs into: the room, another
   * cabinet, its own door that has no room to open, or a front of another cabinet when both are open.
   */
  const findKnocks = (): Knock[] => {
    furniture.updateWorldMatrix(true, true)
    frameInverse.copy(furniture.matrixWorld).invert()
    const now = new Map([...angles].map(([id, angle]) => [id, angle.now]))
    const put = (mover: Mover, value: number) => {
      const angle = angles.get(mover.id)
      if (angle) angle.now = value
      mover.apply(value)
      mover.refresh()
    }
    for (const mover of movers) put(mover, 0)
    const out: Knock[] = []
    const reached = new Map<string, number>()
    const fullOf = (mover: Mover) => (mover.kind === 'drawer' ? 1 : mover.openDeg)
    const swept = movers.flatMap((mover) => (mover.frame ? [{ ...mover, meshes: mover.frame, sweep: undefined }] : mover.meshes.length > 0 ? [mover] : []))
    for (const mover of swept) {
      const stop = firstStop(mover, fullOf(mover), solidsFor(mover, { own: false, others: true }))
      put(mover, 0)
      reached.set(mover.id, stop?.reach ?? fullOf(mover))
      if (!stop) continue
      const enough = mover.kind === 'drawer' ? 0.98 : mover.frame ? mover.openDeg - 2 : DOOR_ENOUGH_DEG
      if (stop.reach < enough) out.push({ front: refOf(mover), what: stop.what, reach: stop.reach, travel: mover.shut?.travel ?? 0 })
    }
    // A drawer behind a door that cannot open wide enough.
    for (const mover of movers) {
      if (mover.kind !== 'drawer' || (reached.get(mover.id) ?? 0) < 0.98) continue
      const doors = movers.filter((other) => other.kind === 'door' && other.pieceId === mover.pieceId && other.meshes.length > 0)
      if (doors.length === 0) continue
      for (const door of doors) put(door, reached.get(door.id) ?? 0)
      const stop = firstStop(mover, 1, solidsFor(mover, { own: true, others: false }))
      for (const door of doors) put(door, 0)
      put(mover, 0)
      if (stop && stop.reach < 0.98) out.push({ front: refOf(mover), what: stop.what, reach: stop.reach, travel: mover.shut?.travel ?? 0 })
    }
    // Two fronts of different cabinets that meet only when both are open.
    // Two doors side by side, both wide open, only touch handles: that is not worth a warning.
    const cap = (mover: Mover, other: Mover) =>
      Math.min(reached.get(mover.id) ?? 0, mover.kind === 'drawer' ? 1 : other.kind === 'door' ? 80 : 90)
    const plain = movers.filter((mover) => mover.meshes.length > 0)
    plain.forEach((a, i) => {
      for (const b of plain.slice(i + 1)) {
        if (a.pieceId === b.pieceId || !sweepOf(a).intersectsBox(sweepOf(b))) continue
        for (const [still, moving] of [[a, b], [b, a]] as const) {
          put(still, cap(still, moving))
          const front = { kind: 'front', front: refOf(still) } as const
          const solids = partsOf(still).map((obb, index): Solid => ({ key: `${still.id}#${index}`, obb, what: front }))
          const stop = firstStop(moving, cap(moving, still), solids)
          put(still, 0)
          put(moving, 0)
          if (!stop) continue
          out.push({ front: refOf(moving), what: front, reach: stop.reach, travel: moving.shut?.travel ?? 0, together: true })
          break
        }
      }
    })
    for (const [id, value] of now) {
      const angle = angles.get(id)
      if (angle) angle.now = value
    }
    for (const mover of movers) {
      mover.apply(angles.get(mover.id)?.now ?? 0)
      mover.refresh()
    }
    return out
  }
  let knockList: Knock[] = []
  let knockTimer = 0
  const knockListeners = new Set<(knocks: Knock[]) => void>()
  const stopListeners = new Set<(front: FrontRef, what: KnockWhat) => void>()
  const checkKnocks = () => {
    window.clearTimeout(knockTimer)
    knockTimer = window.setTimeout(() => {
      if (disposed) return
      knockList = findKnocks()
      for (const listener of knockListeners) listener(knockList)
    }, 350)
  }
  const raycaster = new Raycaster()
  const pointer = new Vector2()

  const freshAngle = (kind: 'door' | 'drawer'): Angle => ({ now: 0, target: 0, kind, from: 0, glide: 1, goal: false })
  const keepAngle = (id: string, kind: 'door' | 'drawer') => {
    const existing = angles.get(id)
    if (!existing || existing.kind !== kind) angles.set(id, freshAngle(kind))
  }
  const tagAnim = (object: Object3D, id: string) => {
    object.traverse((child) => {
      child.userData.roomAnim = id
    })
  }
  const applyMotion = () => {
    for (const mover of movers) mover.apply(angles.get(mover.id)?.now ?? 0)
  }
  const listeners = new Set<() => void>()
  const notify = () => {
    for (const listener of listeners) listener()
  }
  const isOpen = (id: string) => {
    const angle = angles.get(id)
    if (!angle) return false
    return angle.goal
  }

  // Keep drawing for a short while after anything happens (a click, a drag, new content).
  let drawUntil = 0
  let wasBusy = false
  let lastDraw = 0
  // Until when shadows are worked out again: after new content or a moved cabinet.
  let shadowUntil = performance.now() + 2000
  const invalidate = (ms = 600) => {
    drawUntil = Math.max(drawUntil, performance.now() + ms)
  }
  const wake = () => invalidate()
  // Thumb sticks for the camera on a phone or tablet.
  const stopSticks = attachJoysticks(host, camera, controls, () => invalidate())
  // Walking round the room as in a game. Built later (it needs the door toggle), off at first.
  let walkOn = false
  // W A S D while the mouse turns round the room (the design view). Keys held now.
  let keyFlyOn = false
  const flyKeys = new Set<string>()
  let flyFast = false
  const FLY_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyE', 'KeyQ', 'KeyC', 'Space'])
  const flyTyping = (target: EventTarget | null) => {
    const el = target as HTMLElement | null
    return !!el && !!el.tagName && (el.isContentEditable || ['INPUT', 'SELECT', 'TEXTAREA'].includes(el.tagName))
  }
  const onFlyDown = (event: KeyboardEvent) => {
    flyFast = event.shiftKey
    if (!keyFlyOn || walkOn || !FLY_KEYS.has(event.code)) return
    if (event.ctrlKey || event.metaKey || event.altKey || flyTyping(event.target)) return
    // A cabinet form open over the picture keeps its keys.
    if (document.querySelector('[role="dialog"]')) return
    event.preventDefault()
    flyKeys.add(event.code)
    userMoved = true
    invalidate()
  }
  const onFlyUp = (event: KeyboardEvent) => {
    flyFast = event.shiftKey
    flyKeys.delete(event.code)
  }
  const onFlyBlur = () => flyKeys.clear()
  window.addEventListener('keydown', onFlyDown)
  window.addEventListener('keyup', onFlyUp)
  window.addEventListener('blur', onFlyBlur)
  const flyLook = new Vector3()
  const flyRight = new Vector3()
  const flyStep = new Vector3()
  /** Moves the camera and the spot it turns round together, so the mouse still turns from there. */
  const keyFly = (dt: number): boolean => {
    if (!keyFlyOn || walkOn || flyKeys.size === 0) return false
    const forward = (flyKeys.has('KeyW') ? 1 : 0) - (flyKeys.has('KeyS') ? 1 : 0)
    const side = (flyKeys.has('KeyD') ? 1 : 0) - (flyKeys.has('KeyA') ? 1 : 0)
    const lift = (flyKeys.has('KeyE') || flyKeys.has('Space') ? 1 : 0) - (flyKeys.has('KeyQ') || flyKeys.has('KeyC') ? 1 : 0)
    if (!forward && !side && !lift) return false
    camera.getWorldDirection(flyLook)
    flyRight.crossVectors(flyLook, camera.up).normalize()
    flyStep
      .copy(flyLook)
      .multiplyScalar(forward)
      .addScaledVector(flyRight, side)
      .addScaledVector(camera.up, lift)
    if (flyStep.lengthSq() === 0) return false
    flyStep.normalize().multiplyScalar((flyFast ? 2800 : 1500) * dt)
    // Only the floor stops it. Walls do not, but it goes no further than 8 m round the room, so
    // the room is never lost. (World x is the room's x turned round.)
    const far = 8000
    const at = camera.position
    const keep = (value: number, step: number, low: number, high: number) =>
      Math.max(low, Math.min(high, value + step)) - value
    flyStep.x = keep(at.x, flyStep.x, -(roomSize.width + far), far)
    flyStep.y = keep(at.y, flyStep.y, 120, roomHeight + far)
    flyStep.z = keep(at.z, flyStep.z, -far, roomSize.depth + far)
    camera.position.add(flyStep)
    controls.target.add(flyStep)
    return true
  }
  let walker: ReturnType<typeof attachWalker> | null = null
  // Not on every mouse move: only hovering changes nothing in the picture.
  for (const type of ['pointerdown', 'pointerup', 'wheel', 'keydown'] as const) {
    host.addEventListener(type, wake, { passive: true })
  }
  window.addEventListener('pointerup', wake, { passive: true })
  const stopWheelZoom = constantWheelZoom({
    host,
    canvas: renderer.domElement,
    camera,
    controls,
    scene,
    step: () => 125,
    maxDistance: () => controls.maxDistance,
    onChange: () => {
      invalidate()
    },
  })
  // Where „the whole room“ put the camera. While nobody has moved it since, a bigger or smaller
  // picture shows the whole room again.
  let wholeRoom: { eye: Vector3; target: Vector3 } | null = null
  const showWholeRoom = () => {
    const { width, depth } = roomSize
    if (walkOn || !(width > 0)) return
    userMoved = true
    // Far enough for the back wall to fit across. The front wall is open from the outside.
    const across = Math.tan((camera.fov * Math.PI) / 360) * camera.aspect
    const away = Math.max((width * 0.54) / across, depth * 1.25)
    const target = new Vector3(-width / 2, roomHeight * 0.32, depth * 0.6)
    const eye = new Vector3(-width / 2, roomHeight * 0.95, depth - away)
    controls.maxDistance = Math.max(controls.maxDistance, eye.distanceTo(target) * 1.3)
    camera.position.copy(eye)
    controls.target.copy(target)
    controls.update()
    wholeRoom = { eye: camera.position.clone(), target }
    invalidate(400)
  }
  const resize = () => {
    invalidate()
    const width = host.clientWidth || 960
    const height = host.clientHeight || 640
    renderer.setSize(width, height, false)
    picture.setSize(width, height)
    labels.setSize(width, height)
    camera.aspect = width / Math.max(1, height)
    camera.updateProjectionMatrix()
    if (wholeRoom && camera.position.distanceTo(wholeRoom.eye) < 5 && controls.target.distanceTo(wholeRoom.target) < 5) showWholeRoom()
  }
  const observer = new ResizeObserver(resize)
  observer.observe(host)
  resize()

  let last = performance.now()
  // While a photo is being made, the live picture waits: the photo uses the same drawing board.
  let shooting = false
  const tick = (now: number) => {
    if (disposed) return
    frame = requestAnimationFrame(tick)
    if (shooting) return
    const delta = Math.min(0.05, (now - last) / 1000)
    last = now
    let moving = false
    for (const [id, angle] of angles) {
      // A front stops where it runs into something; it stays there until it is clicked again.
      const step = (next: number): number => {
        const mover = movers.find((item) => item.id === id)
        if (!mover) return next
        const reached = reachable(mover, angle.now, next)
        if (reached !== next) {
          angle.target = reached
          angle.glide = 1
          if (angle.goal && stoppedBy) for (const listener of stopListeners) listener(refOf(mover), stoppedBy)
        }
        return reached
      }
      // Shutting: soft-closing fronts slow down at the end, plain ones knock shut.
      if (angle.target === 0 && (angle.close || angle.now > 0.0001)) {
        const how = movers.find((item) => item.id === id)?.shut
        if (how) {
          if (!angle.close) angle.close = { from: angle.now, t: 0, ...how }
          angle.close.t += delta
          const done = angle.close.t >= closingDuration(angle.close)
          angle.now = step(done ? 0 : closingValue(angle.close))
          if (done) {
            angle.close = null
            angle.glide = 1
          }
          moving = true
          continue
        }
      }
      if (angle.close) angle.close = null
      if (angle.kind === 'drawer') {
        if (angle.glide >= 1 && angle.now === angle.target) continue
        angle.glide = Math.min(1, angle.glide + delta / DRAWER_GLIDE_S)
        let next = angle.target
        if (angle.glide < 1) {
          const eased = 1 - (1 - angle.glide) ** 3
          next = angle.from + (angle.target - angle.from) * eased
        }
        angle.now = step(next)
        moving = true
        continue
      }
      const gap = angle.target - angle.now
      if (Math.abs(gap) < 0.05) {
        if (angle.now !== angle.target) {
          angle.now = step(angle.target)
          moving = true
        }
        continue
      }
      moving = true
      angle.now = step(angle.now + gap * (1 - Math.exp(-delta * 7)))
    }
    if (moving) applyMotion()
    if (pulse.update(now)) invalidate(100)
    // Draw only when something changed: the camera turned, a door is moving, or the picture was
    // touched or updated a moment ago. A still picture costs nothing, which matters with mirrors.
    // While walking the orbit controls stay still: they would pull the camera back round their target.
    const flew = keyFly(delta)
    const turned = walkOn ? (walker?.update(delta) ?? false) : controls.update() || flew
    const busy = moving || turned
    if (wasBusy && !busy) invalidate(250)
    wasBusy = busy
    if (moving || turned || now < drawUntil || now - lastDraw > 1000) {
      if (moving || now < shadowUntil) renderer.shadowMap.needsUpdate = true
      // Mirrors follow the camera on every drawn frame, so the reflection is right from any angle;
      // lighter while the view moves, full sharpness on the frame after it stops.
      if (mirrorsDirty || (mirrorsAgainAt && now > mirrorsAgainAt)) {
        // Stand in the middle of the room at about eye height, then photograph all round.
        const middle = view.localToWorld(new Vector3(roomSize.width / 2, 1300, roomSize.depth / 2))
        mirrorCamera.position.copy(middle)
        refreshMirrors(scene, renderer, mirrorCamera)
        // Once more a moment later, when the board photos have loaded.
        mirrorsAgainAt = mirrorsDirty ? now + 1500 : 0
        mirrorsDirty = false
      }
      lens.draw()
      picture.draw()
      labels.render(scene, camera)
      lastDraw = now
    }
  }
  frame = requestAnimationFrame(tick)

  /** Sends the ray through a spot on the screen; without one, through the middle, where the walking cross is. */
  const aimAt = (event: { clientX: number; clientY: number } | null): boolean => {
    if (event) {
      const rect = renderer.domElement.getBoundingClientRect()
      if (rect.width < 1 || rect.height < 1) return false
      pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1
      pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1
    } else pointer.set(0, 0)
    raycaster.setFromCamera(pointer, camera)
    return true
  }
  const hitMoving = (event: { clientX: number; clientY: number } | null) => {
    if (!aimAt(event)) return null
    const hits = raycaster.intersectObjects(furniture.children, true)
    for (const hit of hits) {
      let current: Object3D | null = hit.object
      while (current) {
        if (typeof current.userData.roomAnim === 'string') return current.userData.roomAnim
        current = current.parent
      }
    }
    return null
  }
  /** The window under the pointer (or the middle of the picture), when nothing stands in front of it. */
  const windowAt = (event: { clientX: number; clientY: number } | null): string | null => {
    if (!aimAt(event)) return null
    const hits = raycaster.intersectObjects([features, furniture, ...Object.values(wallOf)], true)
    const first = hits.find((hit) => !(hit.object instanceof Box3Helper) && hit.object.visible)
    const id = first?.object.userData.openingId
    if (typeof id !== 'string') return null
    return paintedList.some((opening) => opening.id === id && glazed(opening) && opening.blinds !== false) ? id : null
  }
  const flipBlinds = (id: string) => {
    if (blindsFlipped.has(id)) blindsFlipped.delete(id)
    else blindsFlipped.add(id)
    if (paintedRoom) paintOpenings(paintedRoom, paintedList)
    shadowUntil = performance.now() + 600
    invalidate(800)
  }
  const toggle = (id: string) => {
    const mover = movers.find((item) => item.id === id)
    const angle = angles.get(id)
    if (!mover || !angle) return
    if (angle.kind === 'drawer') {
      angle.from = angle.now
      angle.glide = 0
      angle.goal = !angle.goal
      angle.target = angle.goal ? 1 : 0
      notify()
      return
    }
    angle.goal = !angle.goal
    angle.target = angle.goal ? mover.openDeg : 0
    notify()
  }
  /** Where the pointer is over the worktop's face, along the way its things slide. */
  const alongSlide = (event: PointerEvent): number | null => {
    if (!slide) return null
    if (!aimAt(event)) return null
    view.updateMatrixWorld(true)
    const ray = raycaster.ray.clone().applyMatrix4(view.matrixWorld.clone().invert())
    const point = ray.intersectPlane(new Plane(new Vector3(0, 1, 0), -slide.top), new Vector3())
    return point ? (slide.axis === 'x' ? point.x : point.z) : null
  }
  /** The hob or sink of the picked worktop under the pointer. */
  const hitSlide = (event: PointerEvent): string | null => {
    if (!slide || slide.id !== pickedId || hitPiece(event) !== pickedId) return null
    const first = raycaster.intersectObjects([...Object.values(wallOf), furniture], true).find((hit) => !(hit.object instanceof Box3Helper))
    const key = first?.object.userData.piece
    return typeof key === 'string' && key.startsWith('top:') ? key : null
  }
  const hitPiece = (event: PointerEvent) => {
    if (!aimAt(event)) return null
    const hits = raycaster.intersectObjects([...Object.values(wallOf), furniture], true)
    const first = hits.find((hit) => !(hit.object instanceof Box3Helper))
    let current: Object3D | null = first?.object ?? null
    while (current) {
      if (typeof current.userData.roomPiece === 'string') return current.userData.roomPiece as string
      current = current.parent
    }
    return null
  }

  // The selected cabinet gets an orange box around it. It is rebuilt with the furniture.
  let pickedId: string | null = null
  let pickedAtWall = false
  let pickedBox: Box3Helper | null = null
  const pickListeners = new Set<(id: string | null) => void>()
  /** In a room with many cabinets only the picked one has its sizes written. */
  const showPickedSizes = () => {
    for (const stand of furniture.children) {
      const marks = stand.userData.sizeMarks as Object3D | undefined
      if (marks) marks.visible = stand.userData.roomPiece === pickedId
    }
  }
  const outlinePicked = () => {
    if (pickedBox) {
      pickedBox.removeFromParent()
      pickedBox.geometry.dispose()
      ;(pickedBox.material as { dispose(): void }).dispose()
      pickedBox = null
    }
    if (!pickedId) return
    const stand = furniture.children.find((child) => child.userData.roomPiece === pickedId)
    if (!stand) return
    furniture.updateMatrixWorld(true)
    // Around the worktop itself, without the tap over it and the bowl under it.
    const box = new Box3()
    stand.traverse((child) => {
      const part = String(child.userData.piece ?? '')
      if ((child as Mesh).isMesh && part !== 'splash' && part !== 'strip' && !part.startsWith('top:')) box.expandByObject(child)
    })
    if (box.isEmpty()) return
    // Box3Helper draws in world space, so undo the furniture's own transform.
    const inverse = furniture.matrixWorld.clone().invert()
    box.applyMatrix4(inverse)
    box.expandByScalar(12)
    // Green while the back stands against a wall, orange otherwise.
    pickedBox = new Box3Helper(box, new Color(pickedAtWall ? '#16a34a' : '#ea580c'))
    pickedBox.renderOrder = 10
    ;(pickedBox.material as { depthTest: boolean }).depthTest = false
    furniture.add(pickedBox)
  }

  // ── Floor tools: drawing a cabinet and dragging one ─────────────────────────
  // The furniture lives in `view`, whose local x is mm from the left wall and z is mm from the front wall.
  const floorPlane = new Plane(new Vector3(0, 1, 0), 0)
  const floorAt = (clientX: number, clientY: number): { x: number; y: number } | null => {
    if (!aimAt({ clientX, clientY })) return null
    view.updateMatrixWorld(true)
    const ray = raycaster.ray.clone().applyMatrix4(view.matrixWorld.clone().invert())
    const point = ray.intersectPlane(floorPlane, new Vector3())
    return point ? { x: point.x, y: point.z } : null
  }
  const snap10 = (value: number) => Math.round(value / 10) * 10

  const sketchMat = new MeshBasicMaterial({ color: '#f97316', transparent: true, opacity: 0.45, depthWrite: false })
  const sketchMesh = new Mesh(new BoxGeometry(1, 1, 1), sketchMat)
  sketchMesh.visible = false
  sketchMesh.renderOrder = 5
  view.add(sketchMesh)
  const showSketchRect = (rect: FloorRect | null) => {
    if (!rect || rect.w < 1 || rect.d < 1) {
      sketchMesh.visible = false
      return
    }
    sketchMesh.visible = true
    sketchMesh.scale.set(rect.w, 6, rect.d)
    sketchMesh.position.set(rect.x + rect.w / 2, 4, rect.y + rect.d / 2)
  }

  let drawingOn = false
  let movableOn = false
  let shiftMoveOn = false
  const sketchListeners = new Set<(rect: FloorRect) => void>()
  const movedListeners = new Set<(id: string, x: number, y: number) => void>()
  type FloorDrag =
    | { kind: 'sketch'; pointerId: number; start: { x: number; y: number }; rect: FloorRect }
    | {
        kind: 'move'
        pointerId: number
        id: string
        stand: Object3D
        startPos: Vector3
        /** The rest of its column, moved along. */
        mates: { stand: Object3D; startPos: Vector3 }[]
        grab: { x: number; y: number }
        moved: number
        at: { x: number; y: number }
        from: { x: number; y: number }
        /** Grabbed with Shift: a press without moving only picks it, it opens no door. */
        shift: boolean
      }
    | { kind: 'size'; pointerId: number; side: Side; pull: (x: number, y: number) => number; by: number }
    | { kind: 'slide'; pointerId: number; key: string; from: number; by: number }
  let slide: RoomSlide | null = null
  let floorDrag: FloorDrag | null = null
  /** The cabinets as they stand (no worktops): none goes through another. */
  let standingSolids: Standing[] = []

  // ── Grips on the sides of the picked cabinet ────────────────────────────────
  let stretch: RoomStretch | null = null
  const grips = new Group()
  view.add(grips)
  let gripBin: Disposable[] = []
  const stretchMat = new MeshBasicMaterial({ color: '#2563eb', transparent: true, opacity: 0.3, depthWrite: false })
  const stretchMesh = new Mesh(new BoxGeometry(1, 1, 1), stretchMat)
  stretchMesh.visible = false
  stretchMesh.renderOrder = 7
  stretchMesh.raycast = () => {}
  view.add(stretchMesh)
  const stretchTagEl = document.createElement('div')
  stretchTagEl.style.cssText =
    'color:#fff;background:#2563eb;font:700 16px/1.2 system-ui,sans-serif;padding:3px 9px;border-radius:6px;white-space:nowrap;pointer-events:none'
  const stretchTag = new CSS2DObject(stretchTagEl)
  stretchTag.visible = false
  view.add(stretchTag)
  const showStretch = (at: StretchResult | null) => {
    stretchMesh.visible = !!at
    stretchTag.visible = !!at
    if (!at) return
    const { box } = at
    stretchMesh.scale.set(box.w + 4, box.h + 4, box.d + 4)
    stretchMesh.position.set(box.x + box.w / 2, box.lift + box.h / 2, box.y + box.d / 2)
    stretchTag.position.copy(stretchMesh.position)
    const color = at.bad ? '#dc2626' : '#2563eb'
    stretchMat.color.set(color)
    stretchTagEl.style.background = color
    stretchTagEl.textContent = at.text
  }
  const showGrips = () => {
    for (const item of gripBin) item.dispose()
    gripBin = []
    grips.clear()
    const box = stretch?.box
    if (!stretch || !box || walkOn || drawingOn || floorDrag || box.id !== pickedId) return
    const mid = new Vector3(box.x + box.w / 2, box.lift + box.h / 2, box.y + box.d / 2)
    for (const side of stretch.sides) {
      const at = mid.clone()
      if (side === 'left') at.x = box.x
      if (side === 'right') at.x = box.x + box.w
      // Low on the front, so the doors and handles stay free to press.
      if (side === 'front') at.set(mid.x, box.lift + box.h * (box.lift > 0 ? 0.3 : 0.12), box.y)
      if (side === 'back') at.z = box.y + box.d
      if (side === 'top') at.y = box.lift + box.h
      if (side === 'bottom') at.y = box.lift
      const el = document.createElement('div')
      el.dataset.grip = side
      el.title = 'Дръпни, за да смениш размера'
      el.style.cssText = 'width:34px;height:34px;display:grid;place-items:center;pointer-events:auto;touch-action:none;cursor:grab;user-select:none;-webkit-user-select:none'
      const dot = document.createElement('div')
      dot.style.cssText =
        'width:22px;height:22px;border-radius:50%;background:#2563eb;border:2px solid #fff;box-shadow:0 1px 5px rgba(0,0,0,.5);color:#fff;display:grid;place-items:center;font:700 13px/1 system-ui,sans-serif;pointer-events:none'
      dot.textContent = side === 'left' || side === 'right' ? '↔' : side === 'top' || side === 'bottom' ? '↕' : '⤢'
      el.appendChild(dot)
      const grip = new CSS2DObject(el)
      grip.position.copy(at)
      grips.add(grip)
      gripBin.push({ dispose: () => el.remove() })
    }
    invalidate()
  }
  /** How many mm along a side's own direction the pointer went, as it looks on the screen. */
  const pullAlong = (side: Side, start: { x: number; y: number }) => {
    const rect = renderer.domElement.getBoundingClientRect()
    view.updateWorldMatrix(true, false)
    const from = grips.localToWorld(gripSpot.clone())
    const dir = new Vector3(side === 'left' ? -1 : side === 'right' ? 1 : 0, side === 'bottom' ? -1 : side === 'top' ? 1 : 0, side === 'front' ? -1 : side === 'back' ? 1 : 0)
    const to = grips.localToWorld(gripSpot.clone().addScaledVector(dir, 100))
    const perMm = rect.height / (2 * Math.tan((camera.fov * Math.PI) / 360) * Math.max(100, camera.position.distanceTo(from)))
    const nearer = camera.position.distanceTo(to) < camera.position.distanceTo(from)
    const a = from.project(camera)
    const b = to.project(camera)
    const sx = (((b.x - a.x) / 2) * rect.width) / 100
    const sy = ((-(b.y - a.y) / 2) * rect.height) / 100
    const len = Math.hypot(sx, sy)
    // Looked at end on, the side hardly moves on the screen: then down is nearer, up is further.
    const [ux, uy] = len < perMm * 0.05 ? [0, nearer ? 1 : -1] : [sx / len, sy / len]
    const scale = Math.max(len, perMm * 0.35)
    return (x: number, y: number) => ((x - start.x) * ux + (y - start.y) * uy) / scale
  }
  const gripSpot = new Vector3()
  let roomSize = { width: 0, depth: 0 }

  // ── Against the wall ────────────────────────────────────────────────────────
  // Near a wall the cabinet is pulled onto it, and a green strip on the wall shows the back touches.
  const WALL_PULL_MM = 80
  type Foot = { w: number; d: number; h: number }
  const footOf = (stand: Object3D): Foot | null => {
    const foot = stand.userData.roomFoot as Foot | undefined
    return foot && foot.w > 0 && foot.d > 0 ? foot : null
  }
  /** How deep a niche lets the cabinet go past this wall where it stands (0 when there is none). */
  const nicheRoom = (wall: 'front' | 'back' | 'left' | 'right', from: number, to: number) => {
    let deepest = 0
    for (const opening of paintedList) {
      if (opening.kind !== 'niche' || opening.wall !== wall) continue
      const shared = Math.min(to, opening.along + opening.span) - Math.max(from, opening.along)
      if (shared > 40) deepest = Math.max(deepest, opening.depth)
    }
    return deepest
  }
  /**
   * Pulls a spot onto the walls it is close to, and keeps the cabinet inside the room. In front
   * of a niche it may go on into it; on drop the plan decides how far the cabinet really fits
   * (only the parts low enough for the niche go in, as with a combined cabinet).
   */
  const pullToWalls = (spot: { x: number; y: number }, foot: Foot, lift: number, from?: { x: number; y: number }) => {
    const maxX = Math.max(0, roomSize.width - foot.w)
    const maxY = Math.max(0, roomSize.depth - foot.d)
    const intoLeft = nicheRoom('left', spot.y, spot.y + foot.d)
    const intoRight = nicheRoom('right', spot.y, spot.y + foot.d)
    const intoFront = nicheRoom('front', spot.x, spot.x + foot.w)
    const intoBack = nicheRoom('back', spot.x, spot.x + foot.w)
    let x = Math.max(-intoLeft, Math.min(maxX + intoRight, spot.x))
    let y = Math.max(-intoFront, Math.min(maxY + intoBack, spot.y))
    const near = (a: number, b: number) => Math.abs(a - b) <= WALL_PULL_MM
    if (near(x, 0)) x = 0
    else if (near(x, maxX)) x = maxX
    else if (intoLeft && near(x, -intoLeft)) x = -intoLeft
    else if (intoRight && near(x, maxX + intoRight)) x = maxX + intoRight
    if (near(y, 0)) y = 0
    else if (near(y, maxY)) y = maxY
    else if (intoFront && near(y, -intoFront)) y = -intoFront
    else if (intoBack && near(y, maxY + intoBack)) y = maxY + intoBack
    // A bump is wall too: the cabinet is pulled onto its faces and never stands inside it.
    if (paintedRoom) return pullToWallsAndBumps(paintedRoom, { x, y }, foot, lift, foot.h, WALL_PULL_MM, false, from)
    return { x: Math.round(x), y: Math.round(y) }
  }
  /** Which wall the back of the cabinet is against, if any. Turn 0 has its back to the back wall. */
  const wallBehind = (spot: { x: number; y: number }, foot: Foot, turn: number): 'back' | 'right' | 'front' | 'left' | null => {
    const near = (a: number, b: number) => Math.abs(a - b) < 1.5
    if (turn === 0 && near(spot.y + foot.d, roomSize.depth)) return 'back'
    if (turn === 1 && near(spot.x + foot.w, roomSize.width)) return 'right'
    if (turn === 2 && near(spot.y, 0)) return 'front'
    if (turn === 3 && near(spot.x, 0)) return 'left'
    return null
  }
  const wallMat = new MeshBasicMaterial({ color: '#16a34a', transparent: true, opacity: 0.35, depthWrite: false })
  const wallMark = new Mesh(new BoxGeometry(1, 1, 1), wallMat)
  wallMark.visible = false
  wallMark.renderOrder = 6
  view.add(wallMark)
  /** Shows (or hides) the green strip behind a cabinet whose back touches a wall. */
  // ── How far the picked cabinet is from the walls and bumps beside it ────────
  // Orange lines with the millimetres, like the ones for windows: left, right and behind (and in
  // front when a bump is there). Drawn over everything, so they show through the cabinet.
  const gapGroup = new Group()
  view.add(gapGroup)
  let gapBin: Disposable[] = []
  const gapMat = new LineBasicMaterial({ color: '#c2410c', depthTest: false })
  const clearGaps = () => {
    for (const item of gapBin) item.dispose()
    gapBin = []
    gapGroup.clear()
  }
  const showPieceGaps = (stand: Object3D | undefined, spot: { x: number; y: number } | undefined) => {
    clearGaps()
    const foot = stand ? footOf(stand) : null
    if (!stand || !foot || !spot || !paintedRoom || walkOn) return
    const lift = Number(stand.userData.roomLift ?? 0)
    const lim = pieceLimits(paintedRoom, spot, foot, lift, foot.h)
    const y = lift + Math.min(foot.h, 1600) / 2
    const line = (a: Vector3, b: Vector3, mm: number) => {
      if (mm < 0.5 || mm > 3000) return
      const geo = new BufferGeometry().setFromPoints([a, b])
      const mesh = new Line(geo, gapMat)
      mesh.renderOrder = 20
      mesh.raycast = () => {}
      gapGroup.add(mesh)
      gapBin.push(geo)
      const el = document.createElement('div')
      el.textContent = String(Math.round(mm))
      el.style.cssText =
        'color:#fff;background:#c2410c;font:700 12px/1.2 system-ui,sans-serif;padding:1px 6px;border-radius:4px;white-space:nowrap;pointer-events:none'
      const tag = new CSS2DObject(el)
      tag.position.copy(a).add(b).multiplyScalar(0.5)
      gapGroup.add(tag)
      gapBin.push({ dispose: () => el.remove() })
    }
    const midZ = spot.y + foot.d / 2
    const midX = spot.x + foot.w / 2
    line(new Vector3(lim.left, y, midZ), new Vector3(spot.x, y, midZ), spot.x - lim.left)
    line(new Vector3(spot.x + foot.w, y, midZ), new Vector3(lim.right, y, midZ), lim.right - spot.x - foot.w)
    line(new Vector3(midX, y, spot.y + foot.d), new Vector3(midX, y, lim.back), lim.back - spot.y - foot.d)
    if (lim.frontBump) line(new Vector3(midX, y, lim.front), new Vector3(midX, y, spot.y), spot.y - lim.front)
  }
  // ── Where the picked cabinet stands right against another one ───────────────
  // A green sheet in the joint, seen through the cabinets, and the word for it.
  const seamGroup = new Group()
  view.add(seamGroup)
  const seamMat = new MeshBasicMaterial({ color: '#16a34a', transparent: true, opacity: 0.55, depthTest: false, depthWrite: false })
  const seamGeo = new BoxGeometry(1, 1, 1)
  let seamTags: HTMLElement[] = []
  const showSeams = (piece: Omit<Standing, 'turn'> | null) => {
    for (const el of seamTags) el.remove()
    seamTags = []
    seamGroup.clear()
    if (!piece || walkOn) return
    // The cabinets of one column belong together: only the joints with others are shown.
    const column = columnOf(piece.id, standingSolids)
    for (const seam of seamsOf(piece, standingSolids.filter((other) => !column.includes(other)))) {
      const thick = 14
      const sheet = new Mesh(seamGeo, seamMat)
      sheet.scale.set(Math.max(thick, seam.w), Math.max(thick, seam.h), Math.max(thick, seam.d))
      sheet.position.set(seam.x + seam.w / 2, seam.z + seam.h / 2, seam.y + seam.d / 2)
      sheet.renderOrder = 19
      sheet.raycast = () => {}
      seamGroup.add(sheet)
      const el = document.createElement('div')
      el.textContent = '✓ Слепени'
      el.dataset.seam = seam.id
      el.style.cssText =
        'color:#fff;background:#16a34a;font:700 13px/1.2 system-ui,sans-serif;padding:2px 8px;border-radius:5px;white-space:nowrap;pointer-events:none;box-shadow:0 1px 4px rgba(0,0,0,.4)'
      const tag = new CSS2DObject(el)
      // Just under the joint, clear of the grips and the sizes.
      tag.position.set(seam.x + seam.w / 2, seam.z, seam.y)
      tag.center.set(0.5, -0.4)
      seamGroup.add(tag)
      seamTags.push(el)
    }
  }
  const showPieceSeams = (stand: Object3D | undefined, spot: { x: number; y: number } | undefined) => {
    const own = stand && standingSolids.find((piece) => piece.id === stand.userData.roomPiece)
    showSeams(own && spot ? { ...own, x: spot.x, y: spot.y } : null)
  }
  const markWall = (stand: Object3D | undefined, spot: { x: number; y: number } | undefined) => {
    markWallStrip(stand, spot)
    showPieceGaps(stand, spot)
    showPieceSeams(stand, spot)
  }
  const markWallStrip = (stand: Object3D | undefined, spot: { x: number; y: number } | undefined) => {
    const foot = stand ? footOf(stand) : null
    const turn = Number(stand?.userData.roomTurn ?? 0)
    const wall = foot && spot ? wallBehind(spot, foot, turn) : null
    const lift = Number(stand?.userData.roomLift ?? 0)
    // Or the back against a bump's face: a bump is wall too.
    const face = !wall && foot && spot && paintedRoom ? bumpBehind(bumpsAt(paintedRoom, lift, foot.h), spot, foot, turn) : null
    pickedAtWall = wall != null || face != null
    const tall = (foot?.h ?? 0) + 40
    const y = lift + tall / 2 - 20
    const skin = 8
    if (face && foot) {
      wallMark.visible = true
      const len = Math.max(1, face.to - face.from)
      if (face.axis === 'y') {
        wallMark.scale.set(len, tall, skin)
        wallMark.position.set(face.from + len / 2, y, face.at + (turn === 0 ? -skin / 2 : skin / 2))
      } else {
        wallMark.scale.set(skin, tall, len)
        wallMark.position.set(face.at + (turn === 1 ? -skin / 2 : skin / 2), y, face.from + len / 2)
      }
      return
    }
    if (!wall || !foot || !spot) {
      wallMark.visible = false
      return
    }
    wallMark.visible = true
    if (wall === 'back' || wall === 'front') {
      wallMark.scale.set(foot.w, tall, skin)
      wallMark.position.set(spot.x + foot.w / 2, y, wall === 'back' ? roomSize.depth - skin / 2 : skin / 2)
    } else {
      wallMark.scale.set(skin, tall, foot.d)
      wallMark.position.set(wall === 'right' ? roomSize.width - skin / 2 : skin / 2, y, spot.y + foot.d / 2)
    }
  }
  const markPickedWall = () => {
    const stand = pickedId ? furniture.children.find((child) => child.userData.roomPiece === pickedId) : undefined
    markWall(stand, stand?.userData.roomSpot as { x: number; y: number } | undefined)
  }
  const clampRoom = (p: { x: number; y: number }) => ({
    x: Math.max(0, Math.min(roomSize.width, snap10(p.x))),
    y: Math.max(0, Math.min(roomSize.depth, snap10(p.y))),
  })

  // Capture phase on the host, so the camera controls on the canvas never see a drag that is ours.
  const onHostDown = (event: PointerEvent) => {
    if (walkOn || event.button !== 0 || floorDrag) return
    const gripEl = (event.target as HTMLElement | null)?.closest?.<HTMLElement>('[data-grip]')
    if (gripEl && stretch) {
      event.stopPropagation()
      event.preventDefault()
      const side = gripEl.dataset.grip as Side
      const grip = grips.children.find((child) => (child as CSS2DObject).element === gripEl)
      if (!grip) return
      gripSpot.copy(grip.position)
      floorDrag = { kind: 'size', pointerId: event.pointerId, side, pull: pullAlong(side, { x: event.clientX, y: event.clientY }), by: 0 }
      showGrips()
      showStretch(stretch.limit(side, 0))
      renderer.domElement.style.cursor = 'grabbing'
      return
    }
    if (drawingOn) {
      const at = floorAt(event.clientX, event.clientY)
      if (!at) return
      event.stopPropagation()
      event.preventDefault()
      const start = clampRoom(at)
      floorDrag = { kind: 'sketch', pointerId: event.pointerId, start, rect: { ...start, w: 0, d: 0 } }
      showSketchRect(null)
      return
    }
    const sliding = hitSlide(event)
    const from0 = sliding ? alongSlide(event) : null
    if (sliding && from0 != null) {
      event.stopPropagation()
      event.preventDefault()
      floorDrag = { kind: 'slide', pointerId: event.pointerId, key: sliding, from: from0, by: 0 }
      showStretch(slide?.limit(sliding, 0) ?? null)
      invalidate(400)
      renderer.domElement.style.cursor = 'grabbing'
      return
    }
    // Shift + drag moves any cabinet; with «Мести» on, the picked one moves without Shift.
    const shift = shiftMoveOn && event.shiftKey
    if (!shift && (!movableOn || !pickedId)) return
    const grabbed = hitPiece(event)
    if (!grabbed || (!shift && grabbed !== pickedId)) return
    if (grabbed !== pickedId) {
      pickedId = grabbed
      markPickedWall()
      outlinePicked()
      showPickedSizes()
      for (const listener of pickListeners) listener(grabbed)
    }
    const stand = furniture.children.find((child) => child.userData.roomPiece === pickedId)
    const at = floorAt(event.clientX, event.clientY)
    const from = stand?.userData.roomSpot as { x: number; y: number } | undefined
    if (!stand || !at || !from) return
    event.stopPropagation()
    event.preventDefault()
    floorDrag = {
      kind: 'move',
      pointerId: event.pointerId,
      id: pickedId,
      stand,
      startPos: stand.position.clone(),
      mates: columnOf(pickedId ?? '', standingSolids).flatMap((piece) => {
        const mate = piece.id === pickedId ? undefined : furniture.children.find((child) => child.userData.roomPiece === piece.id)
        return mate ? [{ stand: mate, startPos: mate.position.clone() }] : []
      }),
      grab: { x: at.x - from.x, y: at.y - from.y },
      moved: 0,
      at: { ...from },
      from: { ...from },
      shift,
    }
    showGrips()
    renderer.domElement.style.cursor = 'grabbing'
  }
  const onFloorMove = (event: PointerEvent) => {
    const held = floorDrag
    if (!held || event.pointerId !== held.pointerId) return
    invalidate(400)
    if (held.kind === 'slide') {
      const at = alongSlide(event)
      const now = at == null ? null : slide?.limit(held.key, at - held.from)
      if (!now) return
      held.by = now.by
      showStretch(now)
      return
    }
    if (held.kind === 'size') {
      const now = stretch?.limit(held.side, held.pull(event.clientX, event.clientY))
      if (!now) return
      held.by = now.by
      showStretch(now)
      showSeams(now.box)
      return
    }
    const at = floorAt(event.clientX, event.clientY)
    if (!at) return
    if (held.kind === 'sketch') {
      const end = clampRoom(at)
      held.rect = {
        x: Math.min(held.start.x, end.x),
        y: Math.min(held.start.y, end.y),
        w: Math.abs(end.x - held.start.x),
        d: Math.abs(end.y - held.start.y),
      }
      showSketchRect(held.rect)
      return
    }
    const foot = footOf(held.stand)
    const loose = { x: snap10(at.x - held.grab.x), y: snap10(at.y - held.grab.y) }
    // Out of a bump the cabinet goes back the way it came, so it stops at the bump's face.
    const column = columnOf(held.id, standingSolids)
    // A column goes as one box, so what stops its lower cabinet stops the upper one too.
    const whole = column.length > 1 ? columnBox(column) : null
    const off = whole ? { x: held.from.x - whole.x, y: held.from.y - whole.y } : { x: 0, y: 0 }
    const inner = (spot: { x: number; y: number }) => ({ x: spot.x - off.x, y: spot.y - off.y })
    const lift = whole?.lift ?? Number(held.stand.userData.roomLift ?? 0)
    const body = whole ?? foot
    const byWalls = body ? pullToWalls(inner(loose), body, lift, inner(held.at)) : loose
    // And another cabinet stops it: it slides along it, and stays right beside it when close.
    const own = whole ?? column[0]
    const spot =
      paintedRoom && own
        ? dragSpot(paintedRoom, inner(held.at), byWalls, own, standingSolids.filter((piece) => !column.includes(piece)))
        : byWalls
    const { x, y } = { x: spot.x + off.x, y: spot.y + off.y }
    markWall(held.stand, { x, y })
    held.moved = Math.max(held.moved, Math.abs(x - held.from.x), Math.abs(y - held.from.y))
    held.at = { x, y }
    for (const { stand, startPos } of [held, ...held.mates]) stand.position.set(startPos.x + (x - held.from.x), startPos.y, startPos.z + (y - held.from.y))
    // The cabinet moved, so its shadow moves with it.
    shadowUntil = performance.now() + 400
    outlinePicked()
  }
  const onFloorUp = (event: PointerEvent) => {
    const held = floorDrag
    if (!held || event.pointerId !== held.pointerId) return
    handled = true
    floorDrag = null
    renderer.domElement.style.cursor = ''
    if (held.kind === 'slide') {
      showStretch(null)
      invalidate()
      if (event.type !== 'pointercancel' && held.by !== 0) slide?.done(held.key, held.by)
      return
    }
    if (held.kind === 'size') {
      showStretch(null)
      showGrips()
      markPickedWall()
      invalidate()
      if (event.type !== 'pointercancel' && held.by !== 0) stretch?.done(held.side, held.by)
      return
    }
    if (held.kind === 'sketch') {
      for (const listener of sketchListeners) listener(held.rect)
      return
    }
    // Put it back: the room is rebuilt at the new spot only if the plan accepts the move.
    for (const { stand, startPos } of [held, ...held.mates]) stand.position.copy(startPos)
    markPickedWall()
    outlinePicked()
    showGrips()
    if (held.moved >= 10) {
      for (const listener of movedListeners) listener(held.id, held.at.x, held.at.y)
      return
    }
    // Pressed and let go without moving: a click, not a drag. On a door, a drawer or a bed's
    // lifting frame of this cabinet it opens or closes it, as it does when nothing can be dragged.
    if (held.shift) return
    const moving = hitMoving(event)
    if (moving && moving.startsWith(`${held.id}:`)) toggle(moving)
  }
  host.addEventListener('pointerdown', onHostDown, true)
  window.addEventListener('pointermove', onFloorMove)
  window.addEventListener('pointerup', onFloorUp)
  window.addEventListener('pointercancel', onFloorUp)

  let downX = 0
  let downY = 0
  let pressed = false
  const onDown = (event: PointerEvent) => {
    if (walkOn || event.button !== 0) return
    pressed = true
    downX = event.clientX
    downY = event.clientY
  }
  const onUp = (event: PointerEvent) => {
    if (!pressed) return
    pressed = false
    if (Math.hypot(event.clientX - downX, event.clientY - downY) > 10) return
    const pieceId = hitPiece(event)
    const moving = hitMoving(event)
    // First click picks the cabinet. A door or drawer of the picked cabinet opens on the next click.
    // With nobody listening for picks (the shared link), a door opens on the first click.
    if (moving && (pickListeners.size === 0 || (pieceId === pickedId && moving.startsWith(`${pieceId}:`)))) {
      toggle(moving)
      return
    }
    // On the shared link (nobody picks things) a click on a window puts its blinds up or down.
    if (!moving && pickListeners.size === 0) {
      const win = windowAt(event)
      if (win) {
        flipBlinds(win)
        return
      }
    }
    for (const listener of pickListeners) listener(pieceId)
  }
  const onMove = (event: PointerEvent) => {
    if (floorDrag) return
    if (walkOn) {
      renderer.domElement.style.cursor = document.pointerLockElement ? 'none' : 'grab'
      return
    }
    if (drawingOn) {
      renderer.domElement.style.cursor = 'crosshair'
      return
    }
    const over = hitPiece(event)
    const grabs = hitSlide(event) || over && ((movableOn && over === pickedId) || (shiftMoveOn && event.shiftKey))
    renderer.domElement.style.cursor = grabs ? 'grab' : over ? 'pointer' : ''
  }
  const pointerDoc = renderer.domElement.ownerDocument
  renderer.domElement.addEventListener('pointerdown', onDown)
  pointerDoc.addEventListener('pointerup', onUp)
  renderer.domElement.addEventListener('pointermove', onMove)

  walker = attachWalker({
    host,
    canvas: renderer.domElement,
    camera,
    // A click or tap while walking opens or shuts the door, drawer or bed frame it lands on.
    onTap: (clientX, clientY) => {
      const at = clientX == null || clientY == null ? null : { clientX, clientY }
      const moving = hitMoving(at)
      if (moving) toggle(moving)
      else {
        // A click on a window puts its blinds up or down.
        const win = windowAt(at)
        if (win) flipBlinds(win)
      }
      invalidate()
    },
    onChange: () => invalidate(),
  })
  // Where the furniture stands: the walk starts at a free spot, looking at it.
  let walkBoxes: WalkBox[] = []
  let roomHeight = 2600
  const orbitSticks = () => host.querySelector<HTMLElement>('[data-orbit-sticks]')

  // ── Bringing the camera to a front or a handle ──────────────────────────────
  /** Stands the camera `far` from this spot (furniture frame), a little to the side of `out`, inside the room. */
  const lookAtSpot = (spot: Vector3, out: Vector3, far: number, rise: number) => {
    const inRoom = (p: Vector3) => p.x > 240 && p.x < roomSize.width - 240 && p.z > 240 && p.z < roomSize.depth - 240
    const inCabinet = (p: Vector3) => walkBoxes.some((box) => p.x > box.x - 60 && p.x < box.x + box.w + 60 && p.z > box.z - 60 && p.z < box.z + box.d + 60)
    const at = new Vector3()
    let best: Vector3 | null = null
    for (const share of [1, 0.75, 0.5]) {
      for (const deg of [25, -25, 50, -50, 0, 70, -70]) {
        at.copy(out).applyAxisAngle(new Vector3(0, 1, 0), (deg * Math.PI) / 180).multiplyScalar(far * share).add(spot)
        at.y = Math.max(140, Math.min(roomHeight - 140, spot.y + rise * share))
        if (inRoom(at) && !inCabinet(at)) {
          best = at.clone()
          break
        }
      }
      if (best) break
    }
    // Nowhere free in front of it: look over whatever stands there.
    best ??= new Vector3(
      Math.max(240, Math.min(roomSize.width - 240, spot.x + out.x * far * 0.6)),
      Math.min(roomHeight - 140, spot.y + 900),
      Math.max(240, Math.min(roomSize.depth - 240, spot.z + out.z * far * 0.6)),
    )
    userMoved = true
    view.updateWorldMatrix(true, true)
    const target = furniture.localToWorld(spot.clone())
    camera.position.copy(furniture.localToWorld(best))
    camera.lookAt(target)
    if (walkOn) walker?.placeFromCamera()
    else {
      controls.target.copy(target)
      controls.update()
    }
    invalidate(900)
  }
  const outOf = (mover: Mover) => {
    // A cabinet's front looks along its own +z (toward the viewer in its drawing).
    const out = new Vector3(0, 0, -1).applyAxisAngle(new Vector3(0, 1, 0), mover.stand.rotation.y)
    return out.setY(0).normalize()
  }
  let pullAt = -1
  let beforePull: RoomView | null = null
  const pullSpots = () =>
    movers.flatMap((mover) => {
      const roots = new Set<Object3D>()
      for (const mesh of mover.meshes) {
        let up: Object3D | null = mesh
        while (up && up !== mover.stand) {
          if (up.userData.pullRoot) roots.add(up)
          up = up.parent
        }
      }
      return [...roots].map((root) => ({ mover, root }))
    })
  const showPull = (): boolean => {
    const spots = pullSpots()
    if (spots.length === 0) return false
    pullAt = (pullAt + 1) % spots.length
    const { mover, root } = spots[pullAt]!
    furniture.updateWorldMatrix(true, true)
    const box = new Box3().setFromObject(root).applyMatrix4(furniture.matrixWorld.clone().invert())
    const size = box.getSize(new Vector3())
    if (!beforePull) beforePull = { camera: camera.position.toArray(), target: walkOn ? camera.getWorldDirection(new Vector3()).multiplyScalar(1000).add(camera.position).toArray() : controls.target.toArray(), fov: camera.fov }
    // Far enough for the whole handle to fit across the picture, narrow as it is on a phone.
    const half = Math.tan((camera.fov * Math.PI) / 360)
    const across = Math.max(Math.hypot(size.x, size.z), 60) * 1.9
    const tall = Math.max(size.y, 60) * 2.2
    const far = Math.max(220, across / 2 / (half * Math.max(0.2, camera.aspect)), tall / 2 / half)
    lookAtSpot(box.getCenter(new Vector3()), outOf(mover), far, far * 0.3)
    notify()
    return true
  }
  const leavePull = () => {
    const back = beforePull
    beforePull = null
    pullAt = -1
    if (back) {
      camera.position.set(...back.camera)
      if (walkOn) {
        camera.lookAt(...back.target)
        walker?.placeFromCamera()
      } else {
        controls.target.set(...back.target)
        controls.update()
      }
      invalidate(900)
    }
    notify()
  }

  // ── The lens: a finger (or the mouse) held on a handle shows it big in a small window ──
  /** The handle at this spot of the picture: where on it to look, how much round it, and the way round it. */
  const pullUnder = (at: LensSpot) => {
    const frame = renderer.domElement.getBoundingClientRect()
    furniture.updateWorldMatrix(true, true)
    const near = pullSpots()
      .flatMap(({ mover, root }) => {
        const box = new Box3().setFromObject(root)
        const corners = [box.min, box.max].flatMap((a) => [box.min, box.max].flatMap((b) => [box.min, box.max].map((c) => new Vector3(a.x, b.y, c.z).project(camera))))
        if (corners.some((corner) => corner.z > 1)) return []
        const xs = corners.map((corner) => ((corner.x + 1) / 2) * frame.width)
        const ys = corners.map((corner) => ((1 - corner.y) / 2) * frame.height)
        const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
        const off = Math.hypot(Math.max(left - at.x, 0, at.x - right), Math.max(top - at.y, 0, at.y - bottom))
        return off <= PULL_REACH_PX ? [{ mover, root, box, off, left, right, top, bottom }] : []
      })
      .sort((a, b) => a.off - b.off)
    // Not one behind another cabinet.
    const found = near.find(({ mover, left, right, top, bottom }) => hitMoving({ clientX: frame.left + (left + right) / 2, clientY: frame.top + (top + bottom) / 2 }) === mover.id)
    if (!found) return null
    const zoom = Math.max(3.5, Math.min(8, 160 / Math.max(1, found.right - found.left, found.bottom - found.top)))
    // The whole handle when it fits; of a long one, the part by the finger.
    const seen = 160 / zoom
    const on = (from: number, to: number, value: number) => {
      const play = Math.max(0, (to - from - seen) / 2)
      const middle = (from + to) / 2
      return Math.max(middle - play, Math.min(middle + play, value))
    }
    // That spot on the handle itself: across its middle, the way its door stands.
    const { root, box } = found
    const front = new Vector3(0, 0, 1).transformDirection(root.matrixWorld)
    const middle = box.getCenter(new Vector3())
    aimAt({ clientX: frame.left + on(found.left, found.right, at.x), clientY: frame.top + on(found.top, found.bottom, at.y) })
    const target = raycaster.ray.intersectPlane(new Plane().setFromNormalAndCoplanarPoint(front, middle), new Vector3()) ?? middle
    box.clampPoint(target, target)
    // As big as the zoom says when seen from where the camera is now.
    const deep = target.clone().sub(camera.position).dot(camera.getWorldDirection(new Vector3()))
    const reach = (Math.max(1, deep) * Math.tan((camera.fov * Math.PI) / 360) * (lens.size() / zoom)) / frame.height
    const far = Math.max(400, reach * 4)
    // Nothing between the eye and the handle, and the eye over the floor. From just off the handle, so its door is not in the way.
    const half = box.getSize(new Vector3()).multiplyScalar(0.5)
    const lifted = target.clone().addScaledVector(front, Math.abs(front.x) * half.x + Math.abs(front.y) * half.y + Math.abs(front.z) * half.z + 3)
    const ownPull = (object: Object3D | null): boolean => object !== null && (object === root || ownPull(object.parent))
    const free = (eye: Vector3) => {
      if (eye.y < 30) return false
      const way = eye.clone().sub(lifted)
      raycaster.set(lifted, way.clone().normalize())
      return !raycaster
        .intersectObjects([features, furniture, ...Object.values(wallOf)], true)
        .some((hit) => hit.distance < way.length() && hit.object.visible && !(hit.object instanceof Box3Helper) && !ownPull(hit.object))
    }
    return { target, reach, round: goRound(target, front, camera.position, far, free) }
  }
  const spotOf = (event: PointerEvent): LensSpot => {
    const frame = renderer.domElement.getBoundingClientRect()
    // While walking with the mouse there is no pointer: the cross in the middle is it.
    if (document.pointerLockElement === renderer.domElement) return { x: frame.width / 2, y: frame.height / 2 }
    return { x: event.clientX - frame.left, y: event.clientY - frame.top }
  }
  let holding: { timer: number; pointerId: number; at: LensSpot } | null = null
  /** The finger the lens is open under, and the handle it goes round. */
  let lensHeld: { pointerId: number; x: number; y: number; pull: NonNullable<ReturnType<typeof pullUnder>> } | null = null
  const showLens = (finger: LensSpot) => {
    if (!lensHeld) return
    const { target, reach, round } = lensHeld.pull
    lens.show(finger, { target, eye: round.eye(), reach })
    invalidate()
  }
  const stopHolding = () => {
    if (holding) window.clearTimeout(holding.timer)
    holding = null
  }
  const onHoldDown = (event: PointerEvent) => {
    // A second finger is a pinch.
    const second = holding !== null
    stopHolding()
    if (second || lensHeld || !event.isPrimary || event.target !== renderer.domElement || event.button !== 0 || drawingOn) return
    const { pointerId, clientX: x, clientY: y } = event
    const at = spotOf(event)
    const timer = window.setTimeout(() => {
      holding = null
      if (disposed || floorDrag) return
      const pull = pullUnder(at)
      if (!pull) return
      lensHeld = { pointerId, x, y, pull }
      // The same finger no longer turns the picture, and letting go opens no door.
      pressed = false
      walker?.setBusy(true)
      controls.enabled = false
      showLens(at)
    }, HOLD_MS)
    holding = { timer, pointerId, at }
  }
  const onHoldMove = (event: PointerEvent) => {
    const at = spotOf(event)
    if (holding?.pointerId === event.pointerId && Math.hypot(at.x - holding.at.x, at.y - holding.at.y) > 10) stopHolding()
    if (lensHeld?.pointerId !== event.pointerId) return
    // A mouse taken by the walk stands still and says only how far it went.
    const locked = document.pointerLockElement === renderer.domElement
    lensHeld.pull.round.turn(locked ? event.movementX : event.clientX - lensHeld.x, locked ? event.movementY : event.clientY - lensHeld.y)
    lensHeld.x = event.clientX
    lensHeld.y = event.clientY
    showLens(at)
  }
  const onHoldUp = (event: PointerEvent) => {
    if (holding?.pointerId === event.pointerId) stopHolding()
    if (lensHeld?.pointerId !== event.pointerId) return
    lensHeld = null
    lens.hide()
    walker?.setBusy(false)
    controls.enabled = !walkOn
  }
  // The phone's own menu does not come up over the picture.
  const onHoldMenu = (event: Event) => {
    if (holding || lensHeld) event.preventDefault()
  }
  host.addEventListener('pointerdown', onHoldDown, true)
  host.addEventListener('contextmenu', onHoldMenu)
  window.addEventListener('pointermove', onHoldMove, true)
  window.addEventListener('pointerup', onHoldUp)
  window.addEventListener('pointercancel', onHoldUp)

  const showFronts = (ids: string[]) => {
    const list = ids.flatMap((id) => movers.find((mover) => mover.id === id) ?? [])
    if (list.length === 0) return
    furniture.updateWorldMatrix(true, true)
    frameInverse.copy(furniture.matrixWorld).invert()
    const box = new Box3()
    for (const mover of list) box.union(sweepOf(mover))
    if (box.isEmpty()) box.setFromObject(list[0]!.stand).applyMatrix4(frameInverse)
    const size = box.getSize(new Vector3())
    lookAtSpot(box.getCenter(new Vector3()), outOf(list[0]!), Math.max(1500, Math.max(size.x, size.y, size.z) * 1.7), 650)
    list.forEach((mover, index) => {
      window.setTimeout(() => {
        const angle = angles.get(mover.id)
        if (disposed || !angle) return
        // From shut again, so the stop is seen even when it was already open.
        if (angle.goal) {
          angle.goal = false
          angle.now = 0
          angle.target = 0
          angle.glide = 1
          angle.close = null
        }
        toggle(mover.id)
        invalidate(1500)
      }, 500 + index * 1300)
    })
  }

  const placeCabinet = (solids: SceneSolid[], piece: RoomPlacement, sheets: ReadonlyMap<string, DecorSheet>) => {
    const root = new Group()
    const built = buildCabinet(root, solids, sheets, 8, bin, true, true)
    if (lighting.led === false) switchLed(root, false)
    for (const door of built.doors) door.apply(0)
    for (const drawer of built.drawers) drawer.apply(0)
    root.updateMatrixWorld(true)
    const local = new Box3().setFromObject(root)
    if (local.isEmpty()) return
    root.position.set(-local.min.x, -local.min.y, -local.max.z)
    const stand = new Group()
    stand.userData.roomPiece = piece.id
    stand.userData.roomSpot = { x: piece.x, y: piece.y }
    stand.userData.roomTurn = piece.turn
    stand.userData.roomLift = piece.lift
    stand.add(root)
    root.updateMatrixWorld(true)
    // A hood's pipe may go out of its cabinet: it does not count for where the cabinet stands.
    const isPipe = (object: Object3D) => !!(object.userData.solid as { tube?: unknown } | undefined)?.tube
    const boards = solids.filter((solid) => solid.kind !== 'box' || !solid.tube)
    const boardsBox = (object: Object3D) => {
      if (boards.length === solids.length) return new Box3().setFromObject(object)
      const box = new Box3()
      object.traverse((child) => {
        if ((child as Mesh).isMesh && !isPipe(child)) box.union(new Box3().setFromObject(child))
      })
      return box
    }
    const outer = boardsBox(root)
    stand.scale.z = -1
    // Scale Z turns the door face toward the front wall. A positive quarter
    // turn then matches the plan: front, left, back, right.
    stand.rotation.y = piece.turn * (Math.PI / 2)
    stand.updateMatrixWorld(true)
    // Measured before the size lines are added: they stand off the cabinet and would push it
    // away from the wall it is meant to touch.
    const bounds = boardsBox(stand)
    // The plan's footprint is the carcass with its doors. Handles stick out in front of it, so the
    // cabinet is lined up by its back: when the plan says the back is at the wall, so does the picture.
    const turn = piece.turn
    const span = piece.size
      ? turn % 2 === 1
        ? { w: piece.size.d, d: piece.size.w }
        : { w: piece.size.w, d: piece.size.d }
      : { w: bounds.max.x - bounds.min.x, d: bounds.max.z - bounds.min.z }
    // Line up by the cabinet's own boards, not by what sits above it or pokes out of it: a
    // vanity's mirror can be wider than the vanity, and small fittings (hinges, shelf pins) stick
    // out a few mm. Only boards (at least 100 mm in two directions) no higher than the cabinet count.
    // What hangs under it (a sink's bowl) does not lift it: it lies on its own bottom.
    const lowest = (list: SceneSolid[]) => Math.max(...list.map((solid) => (solid.kind === 'box' ? solid.y + solid.h : -Infinity)))
    const hangs = solids.some((solid) => solid.kind === 'box' && solid.hangs)
      ? Math.max(0, lowest(boards) - lowest(boards.filter((solid) => solid.kind !== 'box' || !solid.hangs)))
      : 0
    const bottom = bounds.min.y + hangs
    stand.userData.roomFoot = { w: span.w, d: span.d, h: piece.solid === false && piece.size ? piece.size.h : bounds.max.y - bottom }
    const body = new Box3()
    if (piece.size) {
      const top = bottom + piece.size.h + 30
      const part = new Box3()
      const extent = new Vector3()
      stand.traverse((child) => {
        if (!(child as Mesh).isMesh || isPipe(child)) return
        part.setFromObject(child)
        if (part.isEmpty() || part.max.y > top) return
        part.getSize(extent)
        const big = [extent.x, extent.y, extent.z].filter((v) => v >= 100).length
        if (big >= 2) body.union(part)
      })
    }
    const line = body.isEmpty() ? bounds : body
    let px = piece.x - line.min.x
    let pz = piece.y - line.min.z
    if (piece.size && turn === 0) pz = piece.y + span.d - line.max.z
    if (piece.size && turn === 1) px = piece.x + span.w - line.max.x
    if (piece.byFront) {
      // Only boards at the front of its place: lined up by them, the back of the place is empty.
      const out = Math.min(...solids.map((solid) => (solid.kind === 'box' ? solid.z : Infinity)))
      if (turn === 0) pz = piece.y + out - line.min.z
      else if (turn === 1) px = piece.x + out - line.min.x
      else if (turn === 2) pz = piece.y + span.d - out - line.max.z
      else px = piece.x + span.w - out - line.max.x
    }
    stand.position.set(px, piece.lift + 1 - bottom, pz)
    if (piece.tag && !outer.isEmpty()) {
      const el = document.createElement('div')
      el.textContent = piece.tag
      el.style.cssText =
        'color:#fff;background:rgba(23,23,23,.86);font:600 12px/1.25 system-ui,sans-serif;padding:3px 8px;' +
        'border-radius:999px;white-space:nowrap;pointer-events:none;box-shadow:0 1px 4px rgba(0,0,0,.35)'
      const tag = new CSS2DObject(el)
      const mid = outer.getCenter(new Vector3())
      tag.position.set(mid.x, outer.max.y + 90, mid.z)
      stand.add(tag)
      bin.push({ dispose: () => el.remove() })
    }
    const dims = piece.dims ?? 'outer'
    if (dims === 'detail') {
      addDimensions(root, solids, bin)
    } else if (dims === 'outer' || dims === 'picked') {
      // In the room only the outer width, height and depth are written, not every inner size.
      const span = outer.getSize(new Vector3())
      const marks = new Group()
      stand.add(marks)
      addOverallDimensions(marks, outer, piece.size ?? { w: span.x, h: span.y, d: span.z }, bin)
      if (dims === 'picked') {
        marks.visible = piece.id === pickedId
        stand.userData.sizeMarks = marks
      }
    }
    const meshesIn = (object: Object3D) => {
      const out: Mesh[] = []
      object.traverse((child) => {
        if ((child as Mesh).isMesh) out.push(child as Mesh)
      })
      return out
    }
    const plates: Mesh[] = []
    const moving = new Set<Object3D>()
    for (const part of [...built.doors.map((door) => door.group), ...built.drawers.map((drawer) => drawer.group)]) {
      part.traverse((child) => moving.add(child))
    }
    for (const arm of built.doors.flatMap((door) => door.hinges.flatMap((hinge) => hinge.arms))) moving.add(arm)
    for (const door of built.doors) {
      const id = `${piece.id}:${door.key}`
      keepAngle(id, 'door')
      tagAnim(door.group, id)
      // A real door (not a bed's lift or a lamp) swings as far as its hinges go and stops at what is in the way.
      const real = door.solid.width > 0 && door.solid.height > 0
      const arms = door.hinges.flatMap((hinge) => hinge.arms)
      plates.push(...door.hinges.flatMap((hinge) => hinge.plates))
      movers.push({
        id,
        kind: 'door',
        openDeg: real ? Math.max(door.solid.openDeg, ROOM_DOOR_OPEN_DEG) : door.solid.openDeg,
        ...(real ? { shut: { soft: door.solid.soft === true, door: true, travel: 0 } } : {}),
        apply: (value) => door.apply(value),
        pieceId: piece.id,
        stand,
        ...(door.key.startsWith('lift:') ? { frame: meshesIn(door.group) } : {}),
        meshes: real ? [...meshesIn(door.group), ...arms] : [],
        inside: new Set(arms),
        refresh: () => {
          for (const arm of arms) arm.updateMatrixWorld()
        },
      })
    }
    for (const drawer of built.drawers) {
      const id = `${piece.id}:${drawer.key}`
      keepAngle(id, 'drawer')
      tagAnim(drawer.group, id)
      movers.push({
        id,
        kind: 'drawer',
        openDeg: 0,
        shut: { soft: drawer.soft, door: false, travel: drawer.travel },
        apply: (value) => drawer.apply(value),
        pieceId: piece.id,
        stand,
        meshes: meshesIn(drawer.group),
        refresh: () => drawer.group.updateMatrixWorld(true),
      })
    }
    hingePlates.set(piece.id, plates)
    // The cabinet's boards, for the fronts of the other cabinets. A bed is full up to the mattress.
    const placed = line.clone().translate(stand.position)
    if (piece.fullUpTo) placed.max.y = Math.min(placed.max.y, Math.max(placed.min.y + 10, piece.lift + piece.fullUpTo))
    pieceBodies.push({
      pieceId: piece.id,
      meshes: meshesIn(root).filter((mesh) => !moving.has(mesh)),
      block: piece.fullUpTo ? squareObb(placed.min.clone().addScalar(TOUCH_MM), placed.max.clone().addScalar(-TOUCH_MM)) : null,
    })
    furniture.add(stand)
    laidRoots.set(piece.id, { root, stand, at: stand.position.clone(), solids })
  }

  function addSolid(
    size: [number, number, number],
    at: [number, number, number],
    material: MeshStandardMaterial,
    openingId?: string,
  ) {
    const geo = new BoxGeometry(size[0], size[1], size[2])
    const mesh = new Mesh(geo, material)
    mesh.position.set(at[0], at[1], at[2])
    mesh.castShadow = true
    mesh.receiveShadow = true
    if (openingId) mesh.userData.openingId = openingId
    features.add(mesh)
    featureBin.push(geo)
  }

  function applyLighting() {
    const { lamp: lampOn, night } = lighting
    lamp.visible = lampOn
    lampMat.emissiveIntensity = lampOn ? 1.6 : 0
    switchLed(furniture, lighting.led !== false)
    lampMat.color.set(lampOn ? '#f7f5f0' : '#dcd9d3')
    sun.visible = hasWindow
    skyGlow.visible = hasWindow
    if (night) {
      sun.color.set(0x9db4e6)
      sun.intensity = 0.12
      skyGlow.color.set(0x5a6f94)
      skyGlow.intensity = 0.25
      renderer.setClearColor(0x0b1220)
    } else {
      sun.color.set(0xfff3e2)
      sun.intensity = 1.2
      skyGlow.color.set(0xdfeaf7)
      skyGlow.intensity = 1.1
      renderer.setClearColor(0xc5d4e0)
    }
    // Blinds down on the window the daylight comes through: the slats let only some of it in.
    if (mainWindowShaded) {
      sun.intensity *= 0.35
      skyGlow.intensity *= 0.5
    }
    // The faint even glow: a little more by day through a window, a little with the lamp on.
    const glow = 0.04 + (hasWindow && !night ? 0.08 : 0) + (lampOn ? 0.1 : 0)
    ambient.intensity = glow
    scene.environmentIntensity = glow * 1.4
  }

  function paintOpenings(room: RoomPlan, openings = openingsIn(room)) {
    paintedRoom = room
    paintedList = openings
    wallThings = null
    for (const item of featureBin) item.dispose()
    featureBin = []
    features.clear()
    const { width, depth, height } = room

    const faceMaterial = (opening: RoomOpening) => {
      const color = openingColor(opening)
      const mat =
        opening.kind === 'window'
          ? new MeshStandardMaterial({
              color: lighting.night ? '#0e1726' : color,
              emissive: lighting.night ? '#16233a' : color,
              emissiveIntensity: lighting.night ? 0.5 : 0.45,
              roughness: 0.12,
              metalness: 0,
              envMapIntensity: 0.35,
            })
          : new MeshStandardMaterial({
              color,
              roughness: opening.kind === 'niche' ? 0.94 : 0.58,
              metalness: 0,
            })
      featureBin.push(mat)
      return mat
    }

    const laid = {
      front: { at: new Vector3(0, 0, 0), rot: 0, localX: (along: number) => along, out: new Vector3(0, 0, -1) },
      back: {
        at: new Vector3(width, 0, depth),
        rot: Math.PI,
        localX: (along: number, span: number) => width - along - span,
        out: new Vector3(0, 0, 1),
      },
      left: {
        at: new Vector3(0, 0, depth),
        rot: Math.PI / 2,
        localX: (along: number, span: number) => depth - along - span,
        out: new Vector3(-1, 0, 0),
      },
      right: {
        at: new Vector3(width, 0, 0),
        rot: -Math.PI / 2,
        localX: (along: number) => along,
        out: new Vector3(1, 0, 0),
      },
    } satisfies Record<RoomWall, { at: Vector3; rot: number; localX: (along: number, span: number) => number; out: Vector3 }>

    for (const name of Object.keys(laid) as RoomWall[]) {
      const lay = laid[name]
      const length = wallLength(room, name)
      const shape = new Shape()
      shape.moveTo(0, 0)
      shape.lineTo(length, 0)
      shape.lineTo(length, height)
      shape.lineTo(0, height)
      for (const opening of openings) {
        // Sockets, switches and bumps sit on the wall; they cut no hole.
        if (opening.wall !== name || onWallFace(opening.kind)) continue
        const x = lay.localX(opening.along, opening.span)
        const hole = new Path()
        hole.moveTo(x, opening.sill)
        hole.lineTo(x, opening.sill + opening.height)
        hole.lineTo(x + opening.span, opening.sill + opening.height)
        hole.lineTo(x + opening.span, opening.sill)
        shape.holes.push(hole)
      }
      const geo = new ShapeGeometry(shape)
      const mesh = wallOf[name]
      mesh.geometry.dispose()
      mesh.geometry = geo
      mesh.scale.set(1, 1, 1)
      mesh.position.copy(lay.at)
      mesh.rotation.set(0, lay.rot, 0)
    }

    const skirt = 78
    const skirtT = 16
    // The skirting board: white, a colour, venge, or the oak from the photo of the room.
    const skirtLook = skirtingOf(room.skirting)
    let skirtMat = trimMat
    if (skirtLook === 'oak' || skirtLook === WENGE) {
      const tex = (
        skirtLook === 'oak'
          ? photoTexture(SKIRTING_OAK, () => invalidate(800), true)
          : wenge(() => invalidate(800))
      ).clone()
      // Texture coordinates are millimetres: the oak photo is 78 mm high (the board) and about
      // 300 mm long; venge one copy per 600 mm.
      if (skirtLook === 'oak') {
        tex.repeat.set(1 / 296, 1 / skirt)
        tex.offset.set(0, 0.5)
      } else tex.repeat.set(1 / 600, 1 / 600)
      tex.needsUpdate = true
      skirtMat = new MeshStandardMaterial({ color: '#ffffff', map: tex, roughness: 0.6, metalness: 0 })
      featureBin.push(tex, skirtMat)
    } else if (skirtLook !== '#f7f4ef') {
      skirtMat = new MeshStandardMaterial({ color: skirtLook, roughness: 0.6, metalness: 0 })
      featureBin.push(skirtMat)
    }
    const skirtBox = (size: [number, number, number], at: [number, number, number]) => {
      addSolid(size, at, skirtMat)
      if (skirtMat !== trimMat) millimetreUV(features.children[features.children.length - 1] as Mesh)
    }
    for (const name of Object.keys(laid) as RoomWall[]) {
      const length = wallLength(room, name)
      const cuts = openings
        .filter((opening) => opening.wall === name && opening.sill < skirt && !onWallFace(opening.kind))
        // An inside door's casing is wider than the opening: the skirting stops at the casing.
        .map((opening) => {
          const casing = opening.kind === 'door' && !opening.terrace ? 67 : 0
          return [opening.along - casing, opening.along + opening.span + casing] as [number, number]
        })
        .sort((a, b) => a[0] - b[0])
      let cursor = 0
      const spans: [number, number][] = []
      for (const [start, end] of cuts) {
        const a = Math.max(0, start)
        const b = Math.min(length, end)
        if (a > cursor + 30) spans.push([cursor, a])
        cursor = Math.max(cursor, b)
      }
      if (length > cursor + 30) spans.push([cursor, length])
      for (const [a, b] of spans) {
        const mid = (a + b) / 2
        const len = b - a
        if (name === 'front') skirtBox([len, skirt, skirtT], [mid, skirt / 2, skirtT / 2])
        else if (name === 'back') skirtBox([len, skirt, skirtT], [mid, skirt / 2, depth - skirtT / 2])
        else if (name === 'left') skirtBox([skirtT, skirt, len], [skirtT / 2, skirt / 2, mid])
        else skirtBox([skirtT, skirt, len], [width - skirtT / 2, skirt / 2, mid])
      }
    }

    const tone = (base: MeshStandardMaterial, id: string) => {
      if (id !== selectedOpening) return base
      const mat = base.clone()
      mat.emissive.set('#1d4ed8')
      mat.emissiveIntensity = 0.4
      featureBin.push(mat)
      return mat
    }

    const side = (wall: RoomWall) => wall === 'left' || wall === 'right'
    const place = (opening: RoomOpening, along: number, y: number, alongSize: number, upSize: number, outSize: number, outDist: number, material: MeshStandardMaterial) => {
      const out = laid[opening.wall].out
      const onWall = side(opening.wall)
        ? new Vector3(opening.wall === 'left' ? 0 : width, y, along)
        : new Vector3(along, y, opening.wall === 'front' ? 0 : depth)
      onWall.addScaledVector(out, outDist)
      const size: [number, number, number] = onWall && side(opening.wall) ? [outSize, upSize, alongSize] : [alongSize, upSize, outSize]
      addSolid(size, [onWall.x, onWall.y, onWall.z], material, opening.id)
    }

    /**
     * A window as it is in a real wall: the opening goes through a 250 mm wall with white plaster
     * reveals, the frame sits deep in it toward the outside, two sashes (one when narrow) with a
     * post between, a handle, venetian blinds on the sashes, and a sill board under it into the room.
     * Frame and sill are white, a colour, or venge wood.
     */
    const plaster = new MeshStandardMaterial({ color: '#f3f1ec', roughness: 0.95, metalness: 0 })
    const steel = new MeshStandardMaterial({ color: '#c9ccd0', roughness: 0.3, metalness: 0.65 })
    featureBin.push(plaster, steel)
    const frameOf = (opening: RoomOpening) => {
      const look = windowFrame(opening)
      const mat =
        look === WENGE
          ? new MeshStandardMaterial({ color: '#ffffff', map: wenge(() => invalidate(800)), roughness: 0.55, metalness: 0 })
          : new MeshStandardMaterial({ color: look, roughness: 0.45, metalness: 0 })
      featureBin.push(mat)
      return { mat: tone(mat, opening.id), wood: look === WENGE }
    }
    // A flat face (glass, blinds) toward the room, `outDist` mm out from the wall's inner face.
    const facePlane = (opening: RoomOpening, along: number, y: number, w: number, h: number, outDist: number, material: MeshStandardMaterial) => {
      const mesh = new Mesh(new PlaneGeometry(Math.max(10, w), Math.max(10, h)), material)
      const at = side(opening.wall)
        ? new Vector3(opening.wall === 'left' ? 0 : width, y, along)
        : new Vector3(along, y, opening.wall === 'front' ? 0 : depth)
      at.addScaledVector(laid[opening.wall].out, outDist)
      mesh.position.copy(at)
      mesh.rotation.y = opening.wall === 'left' ? Math.PI / 2 : opening.wall === 'right' ? -Math.PI / 2 : opening.wall === 'back' ? Math.PI : 0
      mesh.userData.openingId = opening.id
      features.add(mesh)
      featureBin.push(mesh.geometry)
      return mesh
    }
    /**
     * An inside door as it is fitted: a lining (каса) through the wall, a casing strip (обшивка)
     * round the opening on the room side, a flat leaf in the same finish, a lever handle on a rose
     * with a key escutcheon under it on the side asked for, and three brass hinges on the other.
     */
    const brass = new MeshStandardMaterial({ color: '#c8a24a', roughness: 0.35, metalness: 0.7 })
    const keyhole = new MeshStandardMaterial({ color: '#1f1f1f', roughness: 0.6 })
    featureBin.push(brass, keyhole)
    function buildDoor(o: RoomOpening) {
      const T = 120 // an inside wall
      const J = 30 // the lining's thickness
      const C = 75 // the casing's width
      const { mat: wood, wood: grain } = frameOf(o)
      const box = (along: number, y: number, a: number, u: number, out: number, dist: number, mat = wood) => {
        place(o, along, y, a, u, out, dist, mat)
        if (grain && mat === wood) millimetreUV(features.children[features.children.length - 1] as Mesh)
      }
      const top = o.height
      const midA = o.along + o.span / 2
      // The lining: sides and head inside the opening, through the wall.
      box(o.along + J / 2, top / 2, J, top, T, T / 2)
      box(o.along + o.span - J / 2, top / 2, J, top, T, T / 2)
      box(midA, top - J / 2, o.span - 2 * J, J, T, T / 2)
      // A low threshold through the wall, so the gap under the leaf shows floor, not the outside.
      box(midA, 3, o.span, 6, T, T / 2)
      // The casing round the opening, on the room side of the wall, down to the floor.
      box(o.along - C / 2 + 8, (top + C - 8) / 2, C, top + C - 8, 14, -7)
      box(o.along + o.span + C / 2 - 8, (top + C - 8) / 2, C, top + C - 8, 14, -7)
      box(midA, top + C / 2 - 8, o.span + 2 * C - 16, C, 14, -7)
      // The leaf: flat, in the same finish, a hair inside the lining, clear of the floor.
      const leafW = o.span - 2 * J - 4
      const leafH = top - J - 10
      const leafOut = 22 // its middle, a little into the wall from the room face
      box(midA, 6 + leafH / 2, leafW, leafH, 40, leafOut)
      // Which edge the handle is on, seen from the room; the hinges go on the other.
      const handleRight = (o.handle ?? 'right') === 'right'
      const lockAtEnd = alongGrowsRight(o.wall) === handleRight
      const leafStart = midA - leafW / 2
      const leafEnd = midA + leafW / 2
      const lockA = lockAtEnd ? leafEnd - 65 : leafStart + 65
      const hingeA = lockAtEnd ? leafStart - 2 : leafEnd + 2
      const face = leafOut - 20 // the leaf's room face
      const toward = lockAtEnd ? -1 : 1 // the lever points back toward the hinges
      const handleY = Math.min(1050, leafH - 200)
      // The rose and the lever.
      place(o, lockA, handleY, 52, 52, 10, face - 5, steel)
      place(o, lockA + (toward * 120) / 2, handleY, 120, 18, 18, face - 40, steel)
      place(o, lockA, handleY, 16, 16, 34, face - 22, steel)
      // The key escutcheon and its hole.
      place(o, lockA, handleY - 150, 40, 40, 8, face - 4, steel)
      place(o, lockA, handleY - 152, 8, 16, 4, face - 9, keyhole)
      // Three brass hinges on the hinge edge.
      for (const y of [260, Math.round(leafH / 2) + 6, leafH - 230]) {
        place(o, hingeA, y, 12, 100, 16, face + 4, brass)
      }
    }

    function buildWindow(o: RoomOpening) {
      // A terrace door is built the same way: no sill board, a low threshold, a handle at hand height.
      const isDoor = o.kind === 'door'
      const T = 250 // the wall's thickness
      const FW = Math.min(60, o.span / 6, o.height / 6) // the fixed frame's face
      const FD = 70 // its depth
      const fz = T - 90 + FD / 2 // its middle, out from the wall's inner face
      const SW = Math.min(55, o.span / 8) // a sash bar
      const { mat: frame, wood } = frameOf(o)
      const woodBox = (along: number, y: number, a: number, u: number, out: number, dist: number) => {
        place(o, along, y, a, u, out, dist, frame)
        if (wood) millimetreUV(features.children[features.children.length - 1] as Mesh)
      }
      const top = o.sill + o.height
      const midA = o.along + o.span / 2
      const midY = o.sill + o.height / 2
      // Plaster reveals round the opening, through the wall.
      place(o, o.along + 5, midY, 10, o.height, T, T / 2, plaster)
      place(o, o.along + o.span - 5, midY, 10, o.height, T, T / 2, plaster)
      place(o, midA, top - 5, o.span, 10, T, T / 2, plaster)
      // The fixed frame, inside the opening.
      woodBox(o.along + FW / 2, midY, FW, o.height, FD, fz)
      woodBox(o.along + o.span - FW / 2, midY, FW, o.height, FD, fz)
      woodBox(midA, top - FW / 2, o.span - 2 * FW, FW, FD, fz)
      const bottom = isDoor ? 30 : FW
      woodBox(midA, o.sill + bottom / 2, o.span - 2 * FW, bottom, FD, fz)
      // Two sashes with a post between, or one on a narrow window (or door).
      const two = sashCount(o) === 2
      const post = 70
      const leaves: [number, number][] = two
        ? [
            [o.along + FW, midA - post / 2],
            [midA + post / 2, o.along + o.span - FW],
          ]
        : [[o.along + FW, o.along + o.span - FW]]
      if (two) woodBox(midA, midY, post, o.height - 2 * FW, FD, fz)
      const y0 = o.sill + bottom
      const y1 = top - FW
      // A door's own colour is its leaf; its glass is glass.
      const glass = tone(faceMaterial(isDoor ? { ...o, kind: 'window', color: '#bae6fd' } : o), o.id)
      const down = o.blinds !== false && blindsDown(o)
      leaves.forEach(([a0, a1], index) => {
        const w = a1 - a0
        const h = y1 - y0
        const cx = (a0 + a1) / 2
        const cy = (y0 + y1) / 2
        const sz = fz - 20 // sashes stand a little into the room from the frame
        woodBox(a0 + SW / 2, cy, SW, h, 60, sz)
        woodBox(a1 - SW / 2, cy, SW, h, 60, sz)
        woodBox(cx, y1 - SW / 2, w - 2 * SW, SW, 60, sz)
        woodBox(cx, y0 + SW / 2, w - 2 * SW, SW, 60, sz)
        facePlane(o, cx, cy, w - 2 * SW + 10, h - 2 * SW + 10, sz + 10, glass)
        // Blinds on the sash, between the glass and the room: down over the glass, or pulled up
        // into a short stack under the head rail.
        if (o.blinds !== false) {
          const bw = w - 2 * SW + 6
          const full = h - 2 * SW
          const bh = down ? full : Math.min(full, 90)
          const tex = slats().clone()
          tex.repeat.set(1, bh / 25)
          tex.needsUpdate = true
          const blindMat = new MeshStandardMaterial({ color: '#ffffff', map: tex, roughness: 0.6, metalness: 0, side: DoubleSide })
          featureBin.push(tex, blindMat)
          facePlane(o, cx, y1 - SW - bh / 2, bw, bh, sz - 6, blindMat)
          place(o, cx, y1 - SW - 12, bw, 24, 30, sz - 12, plaster)
        }
        // The handle on the side asked for, seen from the room: with two sashes on that sash, by the
        // post; with one, on that edge of it.
        const handleRight = (o.handle ?? 'right') === 'right'
        const lockAtEnd = alongGrowsRight(o.wall) === handleRight
        const handleLeaf = two ? (lockAtEnd ? leaves.length - 1 : 0) : 0
        if (index === handleLeaf) {
          const ha = two ? (handleLeaf === 0 ? a1 - SW / 2 : a0 + SW / 2) : lockAtEnd ? a1 - SW / 2 : a0 + SW / 2
          // A door's handle is at hand height, a window's half way up.
          const hy = isDoor ? Math.min(o.sill + 1050, y1 - 150) : cy
          place(o, ha, hy, 24, 34, 28, sz - 30 - 14, steel)
          place(o, ha, hy - 45, 20, 110, 18, sz - 30 - 34, steel)
        }
      })
      if (isDoor) {
        // The threshold: a board on the floor from the room's side of the wall to the frame, so the
        // floor goes on under the door instead of showing the sky.
        const back = fz - FD / 2
        woodBox(midA, 10, o.span, 20, back, back / 2)
        return
      }
      // The sill board: from the frame out into the room, a little wider than the opening.
      const sillOut = 50
      const back = fz - FD / 2
      woodBox(midA, o.sill - 12, o.span + 60, 24, back + sillOut, (back - sillOut) / 2)
    }

    for (const opening of openings) {
      const frame = tone(frameMat, opening.id)
      const midA = opening.along + opening.span / 2
      const midY = opening.sill + opening.height / 2
      if (opening.kind === 'bump') {
        // Part of the wall standing out into the room, in its own colour or with a pattern photo.
        const base = new MeshStandardMaterial({ color: openingColor(opening), roughness: 0.9, metalness: 0, envMapIntensity: 0.22 })
        if (opening.image) {
          const tex = photoTexture(opening.image, () => {
            invalidate(800)
            shadowUntil = performance.now() + 400
          }).clone()
          const size = opening.imageSize ?? 1000
          tex.repeat.set(1 / size, 1 / size)
          tex.needsUpdate = true
          base.map = tex
          base.color.set('#ffffff')
          featureBin.push(tex)
        }
        const bumpMat = tone(base, opening.id)
        featureBin.push(base, bumpMat)
        place(opening, midA, midY, opening.span, opening.height, opening.depth, -opening.depth / 2, bumpMat)
        if (opening.image) {
          // Texture coordinates in millimetres on every face, so the pattern keeps its size on the
          // front and on the sides alike (a box's own coordinates stretch it to each face).
          millimetreUV(features.children[features.children.length - 1] as Mesh)
        }
        continue
      }
      if (opening.kind === 'radiator') {
        // A sectional aluminium radiator: flat-faced sections side by side, standing off the wall
        // on brackets, with the ribbed headers at top and bottom, the pipes through them, and a
        // valve at the lower end.
        const paint = new MeshStandardMaterial({ color: openingColor(opening), roughness: 0.35, metalness: 0.15 })
        const shade = new MeshStandardMaterial({ color: new Color(openingColor(opening)).multiplyScalar(0.62), roughness: 0.5, metalness: 0.1 })
        const valve = new MeshStandardMaterial({ color: '#d7d9dc', roughness: 0.3, metalness: 0.7 })
        featureBin.push(paint, shade, valve)
        const face = tone(paint, opening.id)
        const n = Math.max(1, Math.round(opening.span / RADIATOR_SECTION))
        const pitch = opening.span / n
        const back = -RADIATOR_GAP // its back, off the wall into the room
        const deep = RADIATOR_DEPTH
        const header = Math.min(80, opening.height / 6)
        const y0 = opening.sill
        const y1 = opening.sill + opening.height
        for (let i = 0; i < n; i++) {
          const cx = opening.along + pitch * (i + 0.5)
          // The body behind the face, set in a little so a dark slot shows between sections.
          place(opening, cx, midY, pitch - 14, opening.height - 10, deep - 20, back - (deep - 20) / 2, shade)
          // The flat front of the section, between the headers.
          place(opening, cx, midY - header / 4, pitch - 6, opening.height - header * 1.6, 12, back - deep + 6, face)
          // The headers: ribbed blocks at the top and the bottom.
          place(opening, cx, y1 - header / 2, pitch - 4, header, deep, back - deep / 2, face)
          place(opening, cx, y1 - header / 2, pitch - 18, header * 0.45, 4, back - deep - 1, shade)
          place(opening, cx, y0 + header * 0.35, pitch - 4, header * 0.7, deep - 10, back - (deep - 10) / 2, face)
        }
        // The pipe ends and the valve at the lower left, and the plug at the top.
        const end = opening.along - 18
        place(opening, end, y0 + header * 0.35, 36, 34, 34, back - deep / 2, valve)
        place(opening, end - 10, y0 + header * 0.35 - 40, 22, 80, 22, back - deep / 2, valve)
        place(opening, end, y1 - header / 2, 30, 30, 30, back - deep / 2, face)
        continue
      }
      if (isFixture(opening.kind)) {
        // As fitted: a frame with a bevelled edge on the wall, and inside it the insert. A socket's
        // insert has a round well with the two pin holes and the two earthing clips (Schuko); a
        // switch's is a flat rocker. Everything stands out into the room (a negative distance out).
        const base = openingColor(opening)
        const shiny = base === '#c9a44c' || base === '#c3c7cc'
        const frameMat = tone(new MeshStandardMaterial({ color: base, roughness: 0.38, metalness: shiny ? 0.5 : 0 }), opening.id)
        const bevelMat = tone(new MeshStandardMaterial({ color: new Color(base).multiplyScalar(0.9), roughness: 0.38, metalness: shiny ? 0.5 : 0 }), opening.id)
        const insertMat = tone(new MeshStandardMaterial({ color: fixtureInsert(opening), roughness: 0.42, metalness: 0 }), opening.id)
        const wellMat = new MeshStandardMaterial({ color: new Color(fixtureInsert(opening)).multiplyScalar(0.72), roughness: 0.55, metalness: 0 })
        const hole = new MeshStandardMaterial({ color: '#0b0b0b', roughness: 0.8 })
        const clip = new MeshStandardMaterial({ color: '#b9bcc0', roughness: 0.3, metalness: 0.8 })
        featureBin.push(frameMat, bevelMat, insertMat, wellMat, hole, clip)
        // A round part facing the room: a cylinder turned so its axis points out of the wall.
        const disc = (along: number, y: number, radius: number, thick: number, outDist: number, mat: MeshStandardMaterial) => {
          const geo = new CylinderGeometry(radius, radius, thick, 36)
          const mesh = new Mesh(geo, mat)
          const at = side(opening.wall)
            ? new Vector3(opening.wall === 'left' ? 0 : width, y, along)
            : new Vector3(along, y, opening.wall === 'front' ? 0 : depth)
          at.addScaledVector(laid[opening.wall].out, outDist)
          mesh.position.copy(at)
          if (side(opening.wall)) mesh.rotation.z = Math.PI / 2
          else mesh.rotation.x = Math.PI / 2
          mesh.userData.openingId = opening.id
          features.add(mesh)
          featureBin.push(geo)
        }
        if (opening.kind === 'vent') {
          // The end of a pipe in the wall: a thin ring, dark inside.
          const out = opening.offset ?? 0
          disc(midA, midY, opening.span / 2 + 6, 3, -out - 1.5, new MeshStandardMaterial({ color: '#d3d6d8', roughness: 0.4, metalness: 0.4 }))
          disc(midA, midY, opening.span / 2, 1, -out - 3.2, hole)
          continue
        }
        const gang = opening.kind === 'socket3' ? 3 : opening.kind === 'socket2' ? 2 : 1
        const cell = opening.span / gang
        // On a bump's face, everything stands out as far as that face does.
        const lift = opening.offset ?? 0
        const at = (d: number) => d - lift
        // The frame: a flat plate with a narrower raised step on it, which reads as the bevel.
        place(opening, midA, midY, opening.span, opening.height, 5, at(-2.5), bevelMat)
        place(opening, midA, midY, opening.span - 6, opening.height - 6, 4, at(-6.5), frameMat)
        for (let g = 0; g < gang; g++) {
          const cx = opening.along + cell * (g + 0.5)
          const inner = Math.min(cell, opening.height) - 26
          if (opening.kind === 'switch') {
            // The rocker: a square that stands a little proud, with a thin line across the top.
            place(opening, cx, midY, inner, inner, 6, at(-11), insertMat)
            place(opening, cx, midY + inner / 2 - 4, inner - 2, 1.5, 1, at(-14.5), wellMat)
            continue
          }
          place(opening, cx, midY, inner, inner, 3, at(-10), insertMat)
          // The round well, sunk a little, with its two pin holes and the earthing clips top and bottom.
          disc(cx, midY, 19, 2, at(-11.6), wellMat)
          disc(cx - 9.5, midY, 2.4, 1, at(-12.8), hole)
          disc(cx + 9.5, midY, 2.4, 1, at(-12.8), hole)
          place(opening, cx, midY + 17, 9, 3, 1.5, at(-12.9), clip)
          place(opening, cx, midY - 17, 9, 3, 1.5, at(-12.9), clip)
        }
        continue
      }
      if (opening.kind === 'niche') {
        const face = tone(faceMaterial(opening), opening.id)
        const depthOut = opening.depth
        place(opening, midA, midY, opening.span, opening.height, 18, depthOut, face)
        place(opening, opening.along, midY, 18, opening.height, depthOut, depthOut / 2 + 2, face)
        place(opening, opening.along + opening.span, midY, 18, opening.height, depthOut, depthOut / 2 + 2, face)
        place(opening, midA, opening.sill + opening.height, opening.span, 18, depthOut, depthOut / 2 + 2, face)
        place(opening, midA, opening.sill, opening.span, 18, depthOut, depthOut / 2 + 2, face)
        continue
      }
      // The frame sits inside the opening, as a real one does: the opening's size is its outside,
      // so a cabinet 20 mm from the opening is 20 mm from the frame too.
      if (glazed(opening)) {
        buildWindow(opening)
        continue
      }
      if (opening.kind === 'door') {
        buildDoor(opening)
        continue
      }
      const bar = Math.min(55, opening.span / 4, opening.height / 4)
      const deep = 70
      const door = false
      // A door's frame takes its own colour or venge; the leaf keeps the door's colour.
      const doorFrame = door ? frameOf(opening) : { mat: frame, wood: false }
      const frameBox = (along: number, y: number, a: number, u: number) => {
        place(opening, along, y, a, u, deep, 0, doorFrame.mat)
        if (doorFrame.wood) millimetreUV(features.children[features.children.length - 1] as Mesh)
      }
      frameBox(opening.along + bar / 2, midY, bar, opening.height)
      frameBox(opening.along + opening.span - bar / 2, midY, bar, opening.height)
      if (!door) frameBox(midA, opening.sill + bar / 2, opening.span - 2 * bar, bar)
      frameBox(midA, opening.sill + opening.height - bar / 2, opening.span - 2 * bar, bar)
      if (door) {
        // The leaf fills the frame, from the floor up to the top bar.
        const leafH = opening.height - bar - 2
        place(opening, midA, leafH / 2, opening.span - 2 * bar - 4, leafH, 40, 0, tone(faceMaterial(opening), opening.id))
        continue
      }
      const pane = new Mesh(new PlaneGeometry(Math.max(20, opening.span - 20), Math.max(20, opening.height - 20)), tone(faceMaterial(opening), opening.id))
      const inset = laid[opening.wall].out.clone().multiplyScalar(-12)
      const at = side(opening.wall)
        ? new Vector3(opening.wall === 'left' ? 0 : width, midY, midA)
        : new Vector3(midA, midY, opening.wall === 'front' ? 0 : depth)
      at.add(inset)
      pane.position.copy(at)
      pane.rotation.y = opening.wall === 'left' ? Math.PI / 2 : opening.wall === 'right' ? -Math.PI / 2 : opening.wall === 'back' ? Math.PI : 0
      pane.userData.openingId = opening.id
      features.add(pane)
      featureBin.push(pane.geometry)
    }

    // The picked opening, socket or switch: how far it is from the walls, the floor and the ceiling.
    const picked = openings.find((opening) => opening.id === selectedOpening && opening.id !== DRAFT_OPENING_ID)
    if (picked) {
      const gapMat = new LineBasicMaterial({ color: '#c2410c', depthTest: false })
      featureBin.push(gapMat)
      // On a bump's face the lines run on that face.
      const inward = laid[picked.wall].out.clone().multiplyScalar(-14 - (picked.offset ?? 0))
      const spot = (along: number, y: number) =>
        (side(picked.wall)
          ? new Vector3(picked.wall === 'left' ? 0 : width, y, along)
          : new Vector3(along, y, picked.wall === 'front' ? 0 : depth)
        ).add(inward)
      const gap = (a: Vector3, b: Vector3, mm: number) => {
        if (mm < 1) return
        const geo = new BufferGeometry().setFromPoints([a, b])
        const line = new Line(geo, gapMat)
        line.renderOrder = 20
        line.raycast = () => {}
        features.add(line)
        featureBin.push(geo)
        const el = document.createElement('div')
        el.textContent = String(Math.round(mm))
        el.style.cssText =
          'color:#fff;background:#c2410c;font:700 12px/1.2 system-ui,sans-serif;padding:1px 6px;border-radius:4px;white-space:nowrap;pointer-events:none'
        const tag = new CSS2DObject(el)
        tag.position.copy(a).add(b).multiplyScalar(0.5)
        features.add(tag)
        featureBin.push({ dispose: () => el.remove() })
      }
      // From the wall end, or from a bump that stands between.
      const lim = wallLimits(room, picked, openings)
      const midA = picked.along + picked.span / 2
      const midY = picked.sill + picked.height / 2
      const end = picked.along + picked.span
      const top = picked.sill + picked.height
      gap(spot(lim.start, midY), spot(picked.along, midY), picked.along - lim.start)
      gap(spot(end, midY), spot(lim.end, midY), lim.end - end)
      gap(spot(midA, 0), spot(midA, picked.sill), picked.sill)
      gap(spot(midA, top), spot(midA, height), openingTop(room, picked))
    }

    const win = openings.find((opening) => opening.kind === 'window')
    hasWindow = !!win
    mainWindowShaded = !!win && win.blinds !== false && blindsDown(win)
    if (win) {
      const out = laid[win.wall].out
      const at = side(win.wall)
        ? new Vector3(win.wall === 'left' ? 0 : width, win.sill + win.height / 2, win.along + win.span / 2)
        : new Vector3(win.along + win.span / 2, win.sill + win.height / 2, win.wall === 'front' ? 0 : depth)
      // Slanting down, so a patch of light falls on the floor in front of the window.
      sun.position.set(at.x + out.x * 2400, at.y + 1800, at.z + out.z * 2400)
      sun.target.position.set(at.x - out.x * 1500, 0, at.z - out.z * 1500)
      // The sky's glow from the opening, facing into the room.
      skyGlow.width = Math.max(100, win.span - 20)
      skyGlow.height = Math.max(100, win.height - 20)
      skyGlow.position.copy(at).addScaledVector(out, -15)
      skyGlow.lookAt(at.clone().addScaledVector(out, -1000))
    } else {
      sun.target.position.set(width * 0.55, 400, depth * 0.5)
    }
    sun.target.updateMatrixWorld()
    // The ceiling lamp hangs in the middle of the room.
    lampShade.position.set(width / 2, height - 28, depth / 2)
    lamp.position.set(width / 2, height - 90, depth / 2)
    applyLighting()
  }

  function aimFrom(clientX: number, clientY: number): boolean {
    return !!paintedRoom && aimAt({ clientX, clientY })
  }

  /** Nearest wall plane in front of the camera. Holes in the mesh do not hide the wall. */
  /** The picture is mirrored in X. Rays for the walls are turned back into room coordinates. */
  function roomRay(): { origin: Vector3; dir: Vector3 } {
    const origin = raycaster.ray.origin.clone()
    const dir = raycaster.ray.direction.clone()
    origin.x = -origin.x
    dir.x = -dir.x
    return { origin, dir }
  }

  function aimedWall(): { wall: RoomWall; along: number; up: number } | null {
    if (!paintedRoom) return null
    const { width, depth, height } = paintedRoom
    const { origin, dir } = roomRay()
    const found: { wall: RoomWall; t: number; along: number; up: number }[] = []
    const keep = (wall: RoomWall, t: number, along: number, up: number, onWall: boolean) => {
      if (t < 1 || !onWall || up < -20 || up > height + 20) return
      found.push({ wall, t, along, up })
    }
    if (Math.abs(dir.z) > 1e-8) {
      const frontT = (0 - origin.z) / dir.z
      const front = origin.clone().addScaledVector(dir, frontT)
      // A wall is seen only from inside the room: from outside it is clear, so the ray must be
      // heading out through it, not in.
      keep('front', frontT, front.x, front.y, dir.z < 0 && front.x >= -20 && front.x <= width + 20)
      const backT = (depth - origin.z) / dir.z
      const back = origin.clone().addScaledVector(dir, backT)
      keep('back', backT, back.x, back.y, dir.z > 0 && back.x >= -20 && back.x <= width + 20)
    }
    if (Math.abs(dir.x) > 1e-8) {
      const leftT = (0 - origin.x) / dir.x
      const left = origin.clone().addScaledVector(dir, leftT)
      keep('left', leftT, left.z, left.y, dir.x < 0 && left.z >= -20 && left.z <= depth + 20)
      const rightT = (width - origin.x) / dir.x
      const right = origin.clone().addScaledVector(dir, rightT)
      keep('right', rightT, right.z, right.y, dir.x > 0 && right.z >= -20 && right.z <= depth + 20)
    }
    found.sort((a, b) => a.t - b.t)
    const best = found[0]
    return best ? { wall: best.wall, along: best.along, up: best.up } : null
  }

  function pointOnWall(wall: RoomWall): { along: number; up: number } | null {
    if (!paintedRoom) return null
    const { width, depth, height } = paintedRoom
    const { origin, dir } = roomRay()
    let t = Number.NaN
    if (wall === 'front') t = Math.abs(dir.z) > 1e-8 ? (0 - origin.z) / dir.z : Number.NaN
    else if (wall === 'back') t = Math.abs(dir.z) > 1e-8 ? (depth - origin.z) / dir.z : Number.NaN
    else if (wall === 'left') t = Math.abs(dir.x) > 1e-8 ? (0 - origin.x) / dir.x : Number.NaN
    else t = Math.abs(dir.x) > 1e-8 ? (width - origin.x) / dir.x : Number.NaN
    if (!Number.isFinite(t) || t < 1) return null
    const point = origin.clone().addScaledVector(dir, t)
    if (point.y < -400 || point.y > height + 400) return null
    const along = wall === 'front' || wall === 'back' ? point.x : point.z
    return { along, up: point.y }
  }

  function hitPoint(clientX: number, clientY: number, ignoreId?: string): RoomHit | null {
    if (!aimFrom(clientX, clientY)) return null
    const hits = raycaster.intersectObjects([features, furniture, ...Object.values(wallOf)], true)
    for (const found of hits) {
      // The thing being dragged is looked through, to what lies under it.
      if (ignoreId && found.object.userData.openingId === ignoreId) continue
      let openingId = ''
      let wall = ''
      let blocked = false
      let current: Object3D | null = found.object
      while (current) {
        if (typeof current.userData.openingId === 'string') openingId = current.userData.openingId
        if (typeof current.userData.roomWall === 'string') wall = current.userData.roomWall
        if (current === furniture) blocked = true
        current = current.parent
      }
      const alongOf = (name: RoomWall) => (name === 'front' || name === 'back' ? -found.point.x : found.point.z)
      if (openingId) {
        const opening = paintedList.find((item) => item.id === openingId)
        if (!opening) continue
        return { kind: 'opening', id: openingId, wall: opening.wall, along: alongOf(opening.wall), up: found.point.y }
      }
      if (blocked) return { kind: 'busy' }
      if (wall === 'front' || wall === 'back' || wall === 'left' || wall === 'right') {
        return { kind: 'wall', wall, along: alongOf(wall), up: found.point.y }
      }
    }
    return null
  }

  const wakeAll = () => {
    invalidate(1200)
    shadowUntil = performance.now() + 1200
    mirrorsDirty = true
  }
  /** Only colours are different: they are put on the boards that change. False: all has to be laid again. */
  const repaint = (room: RoomPlan, placements: RoomPlacement[], sheets: ReadonlyMap<string, DecorSheet>): boolean => {
    if (!laid || handled || floorDrag || placements.length !== laid.placements.length) return false
    const { pieces: _a, variants: _b, ...now } = room
    const { pieces: _c, variants: _d, ...then } = laid.room
    void [_a, _b, _c, _d]
    const keys = new Set([...Object.keys(now), ...Object.keys(then)]) as Set<keyof typeof now>
    for (const key of keys) if (now[key] !== then[key]) return false
    const rest = (piece: RoomPlacement) => JSON.stringify({ ...piece, solids: null })
    if (placements.some((piece, index) => rest(piece) !== rest(laid!.placements[index]!))) return false
    const changed: Mesh[] = []
    for (const piece of placements) {
      const own = laidRoots.get(piece.id)
      if (!own) {
        if (piece.solids.length > 0) return false
        continue
      }
      if (!own.stand.position.equals(own.at)) return false
      const meshes = recolorCabinet(own.root, own.solids, piece.solids, sheets, 8, bin)
      if (!meshes) return false
      own.solids = piece.solids
      changed.push(...meshes)
    }
    laid = { room, placements }
    if (changed.length > 0) pulse.fade(changed)
    return true
  }
  return wakeOnCall({
    setComing(placements) {
      if (!placements) {
        pulse.endWait()
        return
      }
      pulse.wait(
        placements.flatMap((piece) => {
          const own = laidRoots.get(piece.id)
          return own ? boardsToRecolor(own.root, own.solids, piece.solids) : []
        }),
      )
    },
    setRoom(room, placements, sheets, focusId) {
      if (repaint(room, placements, sheets)) return
      pulse.stop()
      laid = { room, placements }
      laidRoots = new Map()
      handled = false
      standingSolids = placements
        .flatMap(({ id, x, y, w, d, lift, turn, size, solid, on }) => (solid && size ? [{ id, x, y, w, d, lift, turn, h: size.h, ...(on ? { on } : {}) }] : []))
      const { width, depth, height } = room
      roomSize = { width, depth }
      roomHeight = height
      const eye = Math.min(1600, height - 150)
      walkBoxes = placements
        .filter((piece) => piece.lift < eye + 100)
        .map((piece) => ({ x: piece.x, z: piece.y, w: piece.w, d: piece.d }))
      walker?.setBounds({ width, depth, height })
      // Floor: wooden boards in its colour, or the uploaded photo (tiles, parquet…) once a metre.
      const loaded = () => {
        invalidate(800)
        shadowUntil = performance.now() + 400
      }
      if (room.floorImage) {
        const tex = photoTexture(room.floorImage, loaded)
        floorMat.map = tex
        floorMat.color.set('#ffffff')
        tex.repeat.set(width / 1000, depth / 1000)
      } else {
        const tex = floorTexture(room.floorColor)
        floorMat.map = tex
        floorMat.color.set('#ffffff')
        tex.repeat.set(width / 1200, depth / 1200)
      }
      if (relief) {
        floorMat.bumpMap = floorMat.map
        floorMat.bumpScale = quality === 'high' ? 2.5 : 1.5
      }
      ceilingPlaster?.repeat.set(width / 600, depth / 600)
      floorMat.needsUpdate = true
      // Walls: the wall's shape is in mm, so a texture repeat of 1/1000 puts one copy per metre.
      if (room.wallImage) {
        const tex = photoTexture(room.wallImage, loaded).clone()
        tex.repeat.set(1 / 1000, 1 / 1000)
        tex.needsUpdate = true
        if (walls.map && walls.map !== tex) walls.map.dispose()
        walls.map = tex
        walls.color.set('#ffffff')
      } else {
        if (walls.map) walls.map.dispose()
        walls.map = null
        walls.color.set(room.wallColor)
      }
      walls.needsUpdate = true
      // Ceiling: its colour, or a photo once a metre.
      if (room.ceilingImage) {
        const tex = photoTexture(room.ceilingImage, loaded).clone()
        tex.repeat.set(width / 1000, depth / 1000)
        tex.needsUpdate = true
        if (ceilingMat.map && ceilingMat.map !== tex) ceilingMat.map.dispose()
        ceilingMat.map = tex
        ceilingMat.color.set('#ffffff')
      } else {
        if (ceilingMat.map) ceilingMat.map.dispose()
        ceilingMat.map = null
        ceilingMat.color.set(room.ceilingColor ?? '#f6f4f0')
      }
      ceilingMat.needsUpdate = true

      floor.scale.set(width, depth, 1)
      floor.position.set(width / 2, 0, depth / 2)
      ceiling.scale.set(width, depth, 1)
      ceiling.rotation.x = Math.PI / 2
      ceiling.position.set(width / 2, height, depth / 2)
      paintOpenings(room)

      const span = Math.max(width, depth, height)
      const shadow = sun.shadow.camera
      shadow.left = -span
      shadow.right = span
      shadow.top = span
      shadow.bottom = -span
      shadow.near = 50
      shadow.far = span * 4
      shadow.updateProjectionMatrix()
      fill.position.set(width + span * 0.2, height * 0.8, depth * 0.2)

      for (const item of bin) item.dispose()
      bin = []
      furniture.clear()
      movers = []
      hingePlates = new Map()
      pieceBodies = []
      // The walls as thick slabs just outside the room, and the bumps and radiators standing in it.
      const slab = 2000
      roomSolids = [
        { key: 'wall:left', obb: squareObb(new Vector3(-slab, -slab, -slab), new Vector3(0, height + slab, depth + slab)), what: { kind: 'wall' } },
        { key: 'wall:right', obb: squareObb(new Vector3(width, -slab, -slab), new Vector3(width + slab, height + slab, depth + slab)), what: { kind: 'wall' } },
        { key: 'wall:front', obb: squareObb(new Vector3(-slab, -slab, -slab), new Vector3(width + slab, height + slab, 0)), what: { kind: 'wall' } },
        { key: 'wall:back', obb: squareObb(new Vector3(-slab, -slab, depth), new Vector3(width + slab, height + slab, depth + slab)), what: { kind: 'wall' } },
        { key: 'floor', obb: squareObb(new Vector3(-slab, -slab, -slab), new Vector3(width + slab, 0, depth + slab)), what: { kind: 'floor' } },
        ...obstacleBoxes(room, openingsIn(room)).map((box) => ({
          key: `bump:${box.id}`,
          what: { kind: box.radiator ? ('radiator' as const) : ('bump' as const) },
          obb: squareObb(new Vector3(box.x0, box.z0, box.y0), new Vector3(box.x1, box.z1, box.y1)),
        })),
      ]
      for (const piece of placements) {
        if (piece.solids.length === 0) continue
        placeCabinet(piece.solids, piece, sheets)
      }
      for (const id of [...angles.keys()]) {
        if (!movers.some((mover) => mover.id === id)) angles.delete(id)
      }
      applyMotion()
      markPickedWall()
      outlinePicked()
      checkKnocks()

      controls.maxDistance = Math.max(span * 1.4, userMoved ? controls.maxDistance : 0)
      if (!userMoved && !walkOn) {
        const focus = focusId ? placements.find((piece) => piece.id === focusId) : undefined
        const eye = new Vector3(width * 0.5, Math.min(1500, height - 200), Math.min(700, depth * 0.2))
        let atX = width * 0.5
        let atZ = depth * 0.62
        let atY = Math.min(720, height * 0.3)
        if (focus) {
          atX = focus.x + focus.w / 2
          atZ = focus.y + focus.d / 2
          atY = Math.min(height - 200, focus.lift + 420)
          // Stand near the front of the room so the walls, the floor and this cabinet are all in view.
          eye.x = width * 0.5
          eye.y = Math.min(1500, height - 200)
          eye.z = Math.min(900, depth * 0.22)
        } else if (placements.length > 0) {
          const n = placements.length
          const frontZ = Math.min(...placements.map((piece) => piece.y))
          atX = placements.reduce((sum, piece) => sum + piece.x + piece.w / 2, 0) / n
          atZ = placements.reduce((sum, piece) => sum + piece.y + piece.d / 2, 0) / n
          eye.x = Math.min(width - 400, Math.max(400, atX + 420))
          // Stay in front of the doors. Outside the front wall is fine: that
          // wall is open from the outside, so the back of the cabinet stays hidden.
          eye.z = frontZ - 1800
        }
        camera.position.set(-eye.x, eye.y, eye.z)
        controls.target.set(-atX, atY, atZ)
        controls.update()
      }
      notify()
    },
    toggle,
    knocks: () => knockList,
    onKnocks(listener) {
      knockListeners.add(listener)
      return () => knockListeners.delete(listener)
    },
    onStopped(listener) {
      stopListeners.add(listener)
      return () => stopListeners.delete(listener)
    },
    showFronts,
    showPull,
    atPull: () => beforePull !== null,
    leavePull,
    fronts() {
      return movers.map((mover) => ({ id: mover.id, kind: mover.kind, open: isOpen(mover.id) }))
    },
    hit(clientX, clientY, ignoreId) {
      return hitPoint(clientX, clientY, ignoreId)
    },
    aimWall(clientX, clientY) {
      if (!aimFrom(clientX, clientY)) return null
      return aimedWall()
    },
    aimOn(clientX, clientY, wall) {
      if (!aimFrom(clientX, clientY)) return null
      return pointOnWall(wall)
    },
    preview(openings) {
      if (!paintedRoom) return
      paintOpenings(paintedRoom, openings)
    },
    setSelected(id) {
      selectedOpening = id
      if (paintedRoom) paintOpenings(paintedRoom, paintedList)
    },
    setPicked(id) {
      if (id === pickedId) return
      pickedId = id
      markPickedWall()
      outlinePicked()
      showPickedSizes()
      showGrips()
    },
    onPick(listener) {
      pickListeners.add(listener)
      return () => pickListeners.delete(listener)
    },
    setDrawing(on) {
      drawingOn = on
      if (!on && floorDrag?.kind === 'sketch') floorDrag = null
      renderer.domElement.style.cursor = on ? 'crosshair' : ''
    },
    onSketch(listener) {
      sketchListeners.add(listener)
      return () => sketchListeners.delete(listener)
    },
    showRoom: showWholeRoom,
    floorUnder(clientX, clientY) {
      const rect = renderer.domElement.getBoundingClientRect()
      if (clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom) return null
      // On a wall: the floor right at it.
      const wall = aimFrom(clientX, clientY) ? aimedWall() : null
      if (wall) {
        if (wall.wall === 'back') return { x: wall.along, y: roomSize.depth }
        if (wall.wall === 'front') return { x: wall.along, y: 0 }
        return { x: wall.wall === 'left' ? 0 : roomSize.width, y: wall.along }
      }
      const at = floorAt(clientX, clientY)
      return at ? { x: Math.max(0, Math.min(roomSize.width, at.x)), y: Math.max(0, Math.min(roomSize.depth, at.y)) } : null
    },
    showSketch(rect) {
      showSketchRect(rect)
    },
    setMovable(on) {
      movableOn = on
    },
    setSlide(next) {
      slide = next
    },
    setStretch(next) {
      stretch = next
      // Taken away in the middle of a pull (undo, another cabinet): the pull stops.
      if (!next && floorDrag?.kind === 'size') {
        floorDrag = null
        showStretch(null)
        renderer.domElement.style.cursor = ''
      }
      showGrips()
    },
    setShiftMove(on) {
      shiftMoveOn = on
    },
    onMoved(listener) {
      movedListeners.add(listener)
      return () => movedListeners.delete(listener)
    },
    setNavigate(on) {
      ;(controls.mouseButtons as { LEFT: number }).LEFT = on ? MOUSE.ROTATE : -1
    },
    setLighting(next) {
      const blinds = next.blinds !== false
      const led = next.led !== false
      if (next.lamp === lighting.lamp && next.night === lighting.night && led === (lighting.led !== false) && blinds === (lighting.blinds !== false)) return
      const repaint = next.night !== lighting.night || blinds !== (lighting.blinds !== false)
      // The room-wide blinds button puts every window's blinds the same way again.
      if (blinds !== (lighting.blinds !== false)) blindsFlipped.clear()
      lighting = { ...next, blinds, led }
      // The window pane changes colour between day and night; the blinds go up or down.
      if (repaint && paintedRoom) paintOpenings(paintedRoom, paintedList)
      else applyLighting()
    },
    setKeyFly(on) {
      keyFlyOn = on
      if (!on) flyKeys.clear()
    },
    setWalk(mode) {
      const on = mode !== false
      const free = mode === 'free'
      if (!walker) return
      if (on === walkOn) {
        walker.setFree(free)
        return
      }
      walkOn = on
      const sticks = orbitSticks()
      if (sticks) sticks.style.display = on ? 'none' : ''
      if (on) {
        userMoved = true
        controls.enabled = false
        camera.fov = 68
        camera.near = 10
        camera.updateProjectionMatrix()
        walker.setBounds({ width: roomSize.width, depth: roomSize.depth, height: roomHeight })
        walker.setFree(free)
        if (free) {
          // The design view: carry on from where the camera is, wherever that is.
          walker.placeFromCamera()
          walker.setEnabled(true)
          renderer.domElement.style.cursor = ''
          invalidate()
          return
        }
        // Stand by the front wall in the middle, looking at the furniture (or across the room).
        const { width, depth } = roomSize
        const look = walkBoxes.length
          ? {
              x: walkBoxes.reduce((sum, box) => sum + box.x + box.w / 2, 0) / walkBoxes.length,
              z: walkBoxes.reduce((sum, box) => sum + box.z + box.d / 2, 0) / walkBoxes.length,
            }
          : { x: width / 2, z: depth }
        const inBox = (x: number, z: number) =>
          walkBoxes.some((box) => x > box.x - 260 && x < box.x + box.w + 260 && z > box.z - 260 && z < box.z + box.d + 260)
        let spot = { x: width / 2, z: Math.min(600, depth / 2) }
        if (inBox(spot.x, spot.z)) {
          // Look for a free spot on a grid, nearest to the front middle first.
          let best: { x: number; z: number; cost: number } | null = null
          for (let gx = 300; gx < width - 200; gx += 200) {
            for (let gz = 300; gz < depth - 200; gz += 200) {
              if (inBox(gx, gz)) continue
              const cost = Math.hypot(gx - width / 2, gz - 600)
              if (!best || cost < best.cost) best = { x: gx, z: gz, cost }
            }
          }
          if (best) spot = { x: best.x, z: best.z }
        }
        if (Math.hypot(look.x - spot.x, look.z - spot.z) < 300) look.z = depth
        walker.setBounds({ width, depth, height: roomHeight })
        walker.place(spot, look)
        walker.setEnabled(true)
      } else {
        walker.setEnabled(false)
        camera.fov = 38
        camera.updateProjectionMatrix()
        // Turn round a spot a little in front of where you stood, so nothing jumps.
        const ahead = new Vector3(0, 0, -1).applyQuaternion(camera.quaternion).multiplyScalar(1500)
        controls.target.copy(camera.position).add(ahead)
        controls.enabled = true
        controls.update()
      }
      renderer.domElement.style.cursor = ''
      invalidate()
    },
    setAllFronts(open) {
      // Doors first and drawers after them when opening; drawers in first when shutting, so
      // nothing runs into a front still on its way.
      const send = (kind: 'door' | 'drawer') => {
        for (const mover of movers) {
          const angle = angles.get(mover.id)
          if (!angle || angle.kind !== kind) continue
          angle.goal = open
          if (kind === 'drawer') {
            const target = open ? 1 : 0
            if (angle.target === target) continue
            angle.from = angle.now
            angle.glide = 0
            angle.target = target
          } else {
            angle.target = open ? mover.openDeg : 0
          }
        }
        invalidate(1500)
      }
      const first = open ? 'door' : 'drawer'
      const second = open ? 'drawer' : 'door'
      for (const mover of movers) {
        const angle = angles.get(mover.id)
        if (angle) angle.goal = open
      }
      send(first)
      const ticket = ++allFrontsTicket
      window.setTimeout(() => {
        // A newer «open all» / «shut all» in the meantime wins.
        if (!disposed && ticket === allFrontsTicket) send(second)
      }, open ? 650 : DRAWER_GLIDE_S * 1000 + 50)
      notify()
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    view() {
      const round = (v: Vector3): [number, number, number] => [Math.round(v.x), Math.round(v.y), Math.round(v.z)]
      return { camera: round(camera.position), target: round(controls.target), fov: camera.fov }
    },
    setView(next) {
      userMoved = true
      camera.position.set(...next.camera)
      controls.target.set(...next.target)
      camera.fov = next.fov
      camera.updateProjectionMatrix()
      controls.update()
      invalidate(400)
    },
    async photo(onProgress) {
      if (shooting || disposed) return null
      shooting = true
      try {
        // The lamp's light comes from a small bulb area, the sun from a slightly blurred disc: soft edges, no doubled shadows.
        const lights = [
          ...(lamp.visible ? [{ light: lamp, spread: 70 }] : []),
          ...(hasWindow && sun.intensity > 0 ? [{ light: sun, spread: sun.position.distanceTo(sun.target.position) * 0.008 }] : []),
        ]
        return await shootPhoto({ renderer, scene, camera, lights, quality, onProgress, cancelled: () => disposed })
      } catch {
        return null
      } finally {
        shooting = false
        shadowUntil = performance.now() + 400
        invalidate(600)
      }
    },
    dispose() {
      disposed = true
      window.clearTimeout(knockTimer)
      knockListeners.clear()
      stopListeners.clear()
      stopSticks()
      walker?.dispose()
      window.removeEventListener('keydown', onFlyDown)
      window.removeEventListener('keyup', onFlyUp)
      window.removeEventListener('blur', onFlyBlur)
      cancelAnimationFrame(frame)
      observer.disconnect()
      renderer.domElement.removeEventListener('pointerdown', onDown)
      pointerDoc.removeEventListener('pointerup', onUp)
      renderer.domElement.removeEventListener('pointermove', onMove)
      listeners.clear()
      pickListeners.clear()
      sketchListeners.clear()
      movedListeners.clear()
      host.removeEventListener('pointerdown', onHostDown, true)
      stopHolding()
      lens.dispose()
      host.removeEventListener('pointerdown', onHoldDown, true)
      host.removeEventListener('contextmenu', onHoldMenu)
      window.removeEventListener('pointermove', onHoldMove, true)
      window.removeEventListener('pointerup', onHoldUp)
      window.removeEventListener('pointercancel', onHoldUp)
      window.removeEventListener('pointermove', onFloorMove)
      window.removeEventListener('pointerup', onFloorUp)
      window.removeEventListener('pointercancel', onFloorUp)
      sketchMesh.geometry.dispose()
      sketchMat.dispose()
      stretch = null
      slide = null
      showGrips()
      stretchMesh.geometry.dispose()
      stretchMat.dispose()
      stretchTagEl.remove()
      wallMark.geometry.dispose()
      clearGaps()
      gapMat.dispose()
      showSeams(null)
      seamMat.dispose()
      seamGeo.dispose()
      wallMat.dispose()
      pickedId = null
      outlinePicked()
      controls.dispose()
      mirrorShot.dispose()
      window.removeEventListener('pointerup', wake)
      stopWheelZoom()
      for (const item of bin) item.dispose()
      floor.geometry.dispose()
      floorMat.dispose()
      walls.bumpMap?.dispose()
      ceilingPlaster?.dispose()
      walls.dispose()
      ceilingMat.dispose()
      trimMat.dispose()
      frameMat.dispose()
      glassMat.dispose()
      for (const item of featureBin) item.dispose()
      trimGeo.dispose()
      frameGeo.dispose()
      glass.geometry.dispose()
      ceiling.geometry.dispose()
      backWall.geometry.dispose()
      frontWall.geometry.dispose()
      leftWall.geometry.dispose()
      rightWall.geometry.dispose()
      env.dispose()
      lampGeo.dispose()
      lampMat.dispose()
      picture.dispose()
      renderer.dispose()
      if (labels.domElement.parentElement === host) host.removeChild(labels.domElement)
      if (renderer.domElement.parentElement === host) host.removeChild(renderer.domElement)
    },
  }, wakeAll)
}
