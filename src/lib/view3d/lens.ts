import { MathUtils, PerspectiveCamera, Vector3, Vector4, type Scene, type WebGLRenderer } from 'three'

/** A spot on the picture, in CSS pixels from its top left corner. */
export type LensSpot = { x: number; y: number }

/** What the lens sees: the spot in the middle, from where, and how far round the spot (mm). */
export type LensView = { target: Vector3; eye: Vector3; reach: number }

export type Lens = {
  /** Its width on the screen, in CSS pixels. */
  size(): number
  /** Opens beside the finger, or goes with it when it is open. */
  show(finger: LensSpot, view: LensView): void
  hide(): void
  /** Draws what the lens sees. Goes before the picture itself, on whose board it is drawn first. */
  draw(): void
  dispose(): void
}

const LENS_PX = 200
/** Between the finger and the lens. */
const GAP_PX = 36
const EDGE_PX = 8

/** The lens stands over the finger; with no room there, on the side with more room, else under it. */
export function lensPlace(finger: LensSpot, size: number, width: number, height: number): LensSpot {
  const within = (value: number, whole: number) => Math.max(EDGE_PX, Math.min(whole - size - EDGE_PX, value))
  const [middleX, middleY] = [within(finger.x - size / 2, width), within(finger.y - size / 2, height)]
  const need = GAP_PX + size + EDGE_PX
  if (finger.y >= need) return { x: middleX, y: finger.y - GAP_PX - size }
  if (Math.max(finger.x, width - finger.x) >= need) {
    return { x: finger.x > width / 2 ? finger.x - GAP_PX - size : finger.x + GAP_PX, y: middleY }
  }
  return { x: middleX, y: within(finger.y + GAP_PX, height) }
}

/** A finger's way across the lens (200 px) turns the eye this much per pixel. */
const TURN = MathUtils.degToRad(0.6)
/** Never so far round that only the edge of the door is seen. */
const MOST_SIDE = MathUtils.degToRad(75)
const MOST_UP = MathUtils.degToRad(65)

/**
 * Going round a handle, which stays in the middle: left shows it more from the left, up more from
 * above. `front` is the way out of its door. It stops where something would hide the handle (`free`).
 */
export function goRound(target: Vector3, front: Vector3, from: Vector3, far: number, free: (eye: Vector3) => boolean) {
  const up = new Vector3(0, 1, 0)
  const start = from.clone().sub(target).normalize()
  const out = front.clone().setY(0)
  // The front of a flap that opens upward looks at the ceiling: then the way the eye stands now.
  if (out.length() < 0.3) out.copy(start).setY(0)
  if (out.length() < 0.01) out.set(0, 0, 1)
  out.normalize()
  const right = out.clone().negate().cross(up)
  const eyeAt = (side: number, rise: number) =>
    out.clone().multiplyScalar(Math.cos(side)).addScaledVector(right, Math.sin(side)).multiplyScalar(Math.cos(rise)).addScaledVector(up, Math.sin(rise)).multiplyScalar(far).add(target)
  const sideways = (value: number) => MathUtils.clamp(value, -MOST_SIDE, MOST_SIDE)
  const upward = (value: number) => MathUtils.clamp(value, -MOST_UP, MOST_UP)

  let side = sideways(Math.atan2(start.dot(right), start.dot(out)))
  let rise = upward(Math.asin(MathUtils.clamp(start.y, -1, 1)))
  // Hidden from here (an open door's back, say): from the nearest place where it is seen.
  const clear = [[side, rise], [side / 2, rise], [0, rise], [0, 0.3], [0.6, 0.3], [-0.6, 0.3]].find(([s, r]) => free(eyeAt(s, r)))
  if (clear) [side, rise] = clear
  const may = (s: number, r: number) => !clear || free(eyeAt(s, r))
  return {
    eye: () => eyeAt(side, rise),
    /** The finger went this many pixels right and down. */
    turn(dx: number, dy: number) {
      for (const share of [1, 0.5, 0.25]) {
        const next = sideways(side + dx * TURN * share)
        if (!may(next, rise)) continue
        side = next
        break
      }
      for (const share of [1, 0.5, 0.25]) {
        const next = upward(rise - dy * TURN * share)
        if (!may(side, next)) continue
        rise = next
        break
      }
    },
  }
}

/** A magnifying glass over a 3D picture. It draws the spot anew with its own eye, so it is sharp. */
export function makeLens(host: HTMLElement, renderer: WebGLRenderer, scene: Scene): Lens {
  const glass = document.createElement('canvas')
  glass.dataset.lens = ''
  glass.style.cssText = [
    'position:absolute',
    'left:0',
    'top:0',
    'display:none',
    'z-index:20',
    'pointer-events:none',
    'border-radius:50%',
    'background:#c5d4e0',
    'box-shadow:0 0 0 3px #fff,0 0 0 4px rgba(0,0,0,0.35),0 8px 24px rgba(0,0,0,0.45)',
  ].join(';')
  host.appendChild(glass)
  const pen = glass.getContext('2d')
  const eye = new PerspectiveCamera(30, 1, 5, 80000)
  const board = new Vector4()
  let size = 0
  let open = false
  const sizeNow = () => Math.min(LENS_PX, host.clientWidth * 0.55, host.clientHeight * 0.55)

  return {
    size: sizeNow,
    show(finger, { target, eye: from, reach }) {
      open = true
      size = sizeNow()
      eye.position.copy(from)
      eye.up.set(0, 1, 0)
      eye.lookAt(target)
      eye.fov = MathUtils.radToDeg(2 * Math.atan(reach / from.distanceTo(target)))
      eye.updateProjectionMatrix()
      glass.style.width = `${size}px`
      glass.style.height = `${size}px`
      glass.style.display = 'block'
      const at = lensPlace(finger, size, host.clientWidth, host.clientHeight)
      glass.style.transform = `translate(${at.x}px, ${at.y}px)`
    },
    hide() {
      open = false
      glass.style.display = 'none'
    },
    draw() {
      if (!open || !pen) return
      const [width, height] = [host.clientWidth, host.clientHeight]
      const ratio = renderer.getPixelRatio()
      // As many points as the screen has, though the big picture may be drawn with fewer.
      const side = Math.min(size * (Math.min(window.devicePixelRatio || 1, 2) / ratio), width, height)
      const pixels = Math.floor(side * ratio)
      if (glass.width !== pixels) glass.width = glass.height = pixels
      renderer.getViewport(board)
      renderer.setViewport(0, 0, side, side)
      renderer.setScissor(0, 0, side, side)
      renderer.setScissorTest(true)
      renderer.render(scene, eye)
      renderer.setScissorTest(false)
      renderer.setViewport(board)
      const from = renderer.domElement
      pen.drawImage(from, 0, from.height - pixels, pixels, pixels, 0, 0, pixels, pixels)
    },
    dispose: () => glass.remove(),
  }
}
