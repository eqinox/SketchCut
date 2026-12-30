import { Vector3, type PerspectiveCamera } from 'three'

/** A cabinet's footprint on the floor, in room mm (x from the left wall, z from the front wall). */
export type WalkBox = { x: number; z: number; w: number; d: number }

export type WalkRoom = { width: number; depth: number; height: number }

export type Walker = {
  /** Turns walking on or off. Off gives the mouse and the keys back to the page. */
  setEnabled(on: boolean): void
  enabled(): boolean
  /** The room the camera stays inside: walls, floor and ceiling. */
  setBounds(room: WalkRoom): void
  /** Stands the camera at this spot (room mm), looking toward `look` (room mm). */
  place(at: { x: number; z: number }, look: { x: number; z: number }): void
  /**
   * Free: the walls do not stop the camera (it may go out of the room and look in), only the
   * floor does. For the design view. Off: it stays inside the room, as on the client's link.
   */
  setFree(free: boolean): void
  /** Carries on from where the camera stands now and the way it looks. */
  placeFromCamera(): void
  /** While the finger or the mouse does something else, it neither turns the head nor taps. */
  setBusy(on: boolean): void
  /** Moves the camera for one frame. True when it moved or turned. */
  update(dt: number): boolean
  dispose(): void
}

/** The camera never gets closer than this to a wall. */
const BODY_MM = 230
/** Nor closer than this to the floor or the ceiling. */
const FLOOR_MM = 120
const WALK_MM_S = 1500
const RUN_MM_S = 2800
const MOUSE_TURN = 0.0022
const TOUCH_TURN = 0.0055
const PITCH_MAX = 1.5
const PAD_PX = 112
const REACH_PX = 40

let unlockedAt = 0
/** True for a moment after the mouse was let go with Esc, so that Esc does not also close a view. */
export function walkJustUnlocked(): boolean {
  return performance.now() - unlockedAt < 400
}

type MoveKey = 'f' | 'b' | 'l' | 'r' | 'u' | 'd'
const MOVE_KEYS: Record<string, MoveKey> = {
  KeyE: 'u',
  Space: 'u',
  KeyQ: 'd',
  KeyC: 'd',
  KeyW: 'f',
  ArrowUp: 'f',
  KeyS: 'b',
  ArrowDown: 'b',
  KeyA: 'l',
  ArrowLeft: 'l',
  KeyD: 'r',
  ArrowRight: 'r',
}

/**
 * Moving round a room as in a computer game. Forward goes where you look: look down and W takes
 * you down to a low cabinet, look up and it takes you up to see from above. Furniture does not
 * stop you; only the walls, the floor and the ceiling do.
 *
 * Computer: W A S D (or the arrows) move, E or Space go straight up, Q or C straight down, Shift runs, the mouse turns the head after one click in
 * the picture (Esc lets the mouse go). A click then hits what is under the small cross in the
 * middle. Phone: the left thumb walks with the stick, a finger dragged anywhere else turns the
 * head, a tap hits what is under it.
 *
 * The camera's world x is the room's x turned round (the room is drawn mirrored), so the room
 * spot (x, z) is at world (−x, z).
 */
export function attachWalker(options: {
  host: HTMLElement
  canvas: HTMLCanvasElement
  camera: PerspectiveCamera
  /** A click or a tap. No point: the middle of the picture (the cross). */
  onTap: (clientX: number | null, clientY: number | null) => void
  /** Something moved: draw again. */
  onChange: () => void
}): Walker {
  const { host, canvas, camera, onTap, onChange } = options
  let on = false
  let busy = false
  let room: WalkRoom = { width: 3000, depth: 3000, height: 2600 }
  // Room spot of the eye (py: height from the floor) and where it looks.
  let px = 1500
  let pz = 600
  let py = 1600
  let yaw = Math.PI
  let pitch = -0.08
  let turnedSinceDraw = true
  const held = new Set<MoveKey>()
  let run = false
  const stick = { x: 0, y: 0, pointer: null as number | null }

  if (getComputedStyle(host).position === 'static') host.style.position = 'relative'
  const layer = document.createElement('div')
  layer.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:6;display:none'
  host.appendChild(layer)

  const cross = document.createElement('div')
  cross.style.cssText = [
    'position:absolute',
    'left:50%',
    'top:50%',
    'width:14px',
    'height:14px',
    'margin:-7px 0 0 -7px',
    'border-radius:50%',
    'border:2px solid rgba(255,255,255,0.95)',
    'box-shadow:0 0 0 1px rgba(0,0,0,0.45)',
    'display:none',
  ].join(';')
  layer.appendChild(cross)

  const coarse = typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches
  let touchSeen = coarse

  const hint = document.createElement('div')
  hint.style.cssText = [
    'position:absolute',
    'left:50%',
    'bottom:16px',
    'transform:translateX(-50%)',
    'max-width:min(92%,560px)',
    'padding:8px 12px',
    'border-radius:10px',
    'background:rgba(20,20,20,0.62)',
    'color:#fff',
    'font:500 13px/1.35 system-ui,sans-serif',
    'text-align:center',
    'transition:opacity .4s',
  ].join(';')
  layer.appendChild(hint)

  const pad = document.createElement('div')
  pad.setAttribute('role', 'group')
  pad.setAttribute('aria-label', 'Ходене: плъзни палеца')
  pad.style.cssText = [
    'position:absolute',
    'left:18px',
    'bottom:22px',
    `width:${PAD_PX}px`,
    `height:${PAD_PX}px`,
    'border-radius:50%',
    'background:rgba(20,20,20,0.22)',
    'border:2px solid rgba(255,255,255,0.6)',
    'box-shadow:0 1px 4px rgba(0,0,0,0.25)',
    'pointer-events:auto',
    'touch-action:none',
    'user-select:none',
    '-webkit-user-select:none',
    'display:none',
  ].join(';')
  const knob = document.createElement('div')
  knob.style.cssText = [
    'position:absolute',
    'left:50%',
    'top:50%',
    'width:48px',
    'height:48px',
    'margin:-24px 0 0 -24px',
    'border-radius:50%',
    'background:rgba(255,255,255,0.88)',
    'box-shadow:0 1px 3px rgba(0,0,0,0.35)',
  ].join(';')
  pad.appendChild(knob)
  layer.appendChild(pad)

  const locked = () => document.pointerLockElement === canvas

  const showHint = () => {
    if (!on) return
    pad.style.display = touchSeen ? 'block' : 'none'
    cross.style.display = locked() ? 'block' : 'none'
    hint.style.bottom = touchSeen ? `${PAD_PX + 40}px` : '16px'
    if (touchSeen) {
      hint.textContent = 'Палецът отляво — движиш се натам, накъдето гледаш (и нагоре, и надолу). Плъзни с пръст другаде — оглеждаш се. Докосни врата или чекмедже — отваря се. Задръж върху дръжка — излиза лупа.'
    } else if (locked()) {
      hint.textContent = 'W A S D — движиш се натам, накъдето гледаш (и нагоре, и надолу) · E / Q — право нагоре / надолу · Shift — по-бързо · клик на врата (под кръгчето) — отваря · задържане на дръжка — лупа · Esc — пускаш мишката'
    } else {
      hint.textContent = 'Кликни в стаята, за да гледаш с мишката. W A S D — ходиш. Може и да дърпаш с мишката.'
    }
    hint.style.opacity = '1'
  }
  let hintTimer = 0
  const fadeHintLater = () => {
    window.clearTimeout(hintTimer)
    hintTimer = window.setTimeout(() => {
      hint.style.opacity = '0'
    }, 6000)
  }

  const eye = () => Math.max(300, Math.min(1600, room.height - 150))

  // Free: well out past the walls is still allowed, but not so far the room gets lost.
  let free = false
  const FAR_MM = 8000
  const clampX = (x: number) =>
    free ? Math.max(-FAR_MM, Math.min(room.width + FAR_MM, x)) : Math.max(Math.min(BODY_MM, room.width / 2), Math.min(Math.max(room.width - BODY_MM, room.width / 2), x))
  const clampZ = (z: number) =>
    free ? Math.max(-FAR_MM, Math.min(room.depth + FAR_MM, z)) : Math.max(Math.min(BODY_MM, room.depth / 2), Math.min(Math.max(room.depth - BODY_MM, room.depth / 2), z))
  const clampY = (y: number) =>
    free ? Math.max(FLOOR_MM, Math.min(room.height + FAR_MM, y)) : Math.max(Math.min(FLOOR_MM, room.height / 2), Math.min(Math.max(room.height - FLOOR_MM, room.height / 2), y))

  const applyCamera = () => {
    camera.position.set(-px, py, pz)
    camera.rotation.order = 'YXZ'
    camera.rotation.set(pitch, yaw, 0)
    camera.updateMatrixWorld()
  }

  const turn = (dx: number, dy: number, speed: number) => {
    yaw -= dx * speed
    pitch = Math.max(-PITCH_MAX, Math.min(PITCH_MAX, pitch - dy * speed))
    turnedSinceDraw = true
    onChange()
  }

  // ── Keys ──
  const typing = (target: EventTarget | null) => {
    const el = target as HTMLElement | null
    return !!el && (el.isContentEditable || ['INPUT', 'SELECT', 'TEXTAREA'].includes(el.tagName))
  }
  const onKeyDown = (event: KeyboardEvent) => {
    if (!on || typing(event.target) || event.ctrlKey || event.metaKey || event.altKey) return
    run = event.shiftKey
    const dir = MOVE_KEYS[event.code]
    if (!dir) return
    event.preventDefault()
    event.stopPropagation()
    held.add(dir)
    onChange()
  }
  const onKeyUp = (event: KeyboardEvent) => {
    run = event.shiftKey
    const dir = MOVE_KEYS[event.code]
    if (dir) held.delete(dir)
  }
  const onBlur = () => {
    held.clear()
    run = false
  }

  // ── Mouse and fingers on the picture ──
  let look: { id: number; x: number; y: number; sx: number; sy: number; at: number; touch: boolean; wasLocked: boolean } | null = null
  const onPointerDown = (event: PointerEvent) => {
    if (!on) return
    const touch = event.pointerType !== 'mouse'
    if (touch && !touchSeen) {
      touchSeen = true
      showHint()
    }
    if (!touch && event.button !== 0) return
    if (look) return
    event.preventDefault()
    event.stopPropagation()
    const wasLocked = locked()
    look = { id: event.pointerId, x: event.clientX, y: event.clientY, sx: event.clientX, sy: event.clientY, at: performance.now(), touch, wasLocked }
    try {
      canvas.setPointerCapture(event.pointerId)
    } catch {
      // Still works while the pointer stays on the picture.
    }
  }
  const onPointerMove = (event: PointerEvent) => {
    if (!on || busy) return
    if (locked() && event.pointerType === 'mouse') {
      turn(event.movementX, event.movementY, MOUSE_TURN)
      return
    }
    if (!look || event.pointerId !== look.id) return
    const dx = event.clientX - look.x
    const dy = event.clientY - look.y
    look.x = event.clientX
    look.y = event.clientY
    turn(dx, dy, look.touch ? TOUCH_TURN : MOUSE_TURN * 1.6)
  }
  const onPointerUp = (event: PointerEvent) => {
    if (!look || event.pointerId !== look.id) return
    const press = look
    look = null
    if (!on) return
    const still = Math.hypot(event.clientX - press.sx, event.clientY - press.sy) < 10
    if (!still) return
    if (press.wasLocked) {
      onTap(null, null)
      return
    }
    if (!press.touch && !locked() && canvas.requestPointerLock) {
      // The first click takes the mouse. When the browser refuses, a click still opens a door.
      try {
        const asked = canvas.requestPointerLock() as unknown as Promise<void> | undefined
        if (asked && typeof asked.catch === 'function') asked.catch(() => onTap(event.clientX, event.clientY))
      } catch {
        onTap(event.clientX, event.clientY)
      }
      return
    }
    onTap(event.clientX, event.clientY)
  }
  const onLockChange = () => {
    if (!locked()) {
      unlockedAt = performance.now()
      held.clear()
    }
    showHint()
    fadeHintLater()
  }

  // ── The thumb stick ──
  const follow = (event: PointerEvent) => {
    const box = pad.getBoundingClientRect()
    let dx = event.clientX - (box.left + box.width / 2)
    let dy = event.clientY - (box.top + box.height / 2)
    const length = Math.hypot(dx, dy)
    if (length > REACH_PX) {
      dx = (dx / length) * REACH_PX
      dy = (dy / length) * REACH_PX
    }
    stick.x = dx / REACH_PX
    stick.y = dy / REACH_PX
    knob.style.transform = `translate(${dx}px, ${dy}px)`
    onChange()
  }
  const releaseStick = (event: PointerEvent) => {
    if (event.pointerId !== stick.pointer) return
    stick.pointer = null
    stick.x = 0
    stick.y = 0
    knob.style.transform = ''
  }
  const onPadDown = (event: PointerEvent) => {
    event.preventDefault()
    event.stopPropagation()
    stick.pointer = event.pointerId
    try {
      pad.setPointerCapture(event.pointerId)
    } catch {
      // Works while the thumb stays on the pad.
    }
    follow(event)
  }
  const onPadMove = (event: PointerEvent) => {
    if (event.pointerId === stick.pointer) follow(event)
  }
  pad.addEventListener('pointerdown', onPadDown)
  pad.addEventListener('pointermove', onPadMove)
  pad.addEventListener('pointerup', releaseStick)
  pad.addEventListener('pointercancel', releaseStick)

  // Capture phase: the orbit controls on the same picture never see these while walking.
  canvas.addEventListener('pointerdown', onPointerDown, true)
  window.addEventListener('pointermove', onPointerMove, true)
  window.addEventListener('pointerup', onPointerUp, true)
  window.addEventListener('pointercancel', onPointerUp, true)
  window.addEventListener('keydown', onKeyDown, true)
  window.addEventListener('keyup', onKeyUp, true)
  window.addEventListener('blur', onBlur)
  document.addEventListener('pointerlockchange', onLockChange)

  return {
    setEnabled(next) {
      if (next === on) return
      on = next
      layer.style.display = on ? 'block' : 'none'
      held.clear()
      look = null
      if (on) {
        showHint()
        fadeHintLater()
        applyCamera()
        turnedSinceDraw = true
        onChange()
      } else if (locked()) {
        document.exitPointerLock?.()
      }
    },
    enabled() {
      return on
    },
    setBounds(nextRoom) {
      room = nextRoom
      px = clampX(px)
      pz = clampZ(pz)
      py = clampY(py)
      if (on) {
        applyCamera()
        turnedSinceDraw = true
      }
    },
    setFree(next) {
      free = next
      px = clampX(px)
      pz = clampZ(pz)
      py = clampY(py)
    },
    placeFromCamera() {
      const look = camera.getWorldDirection(new Vector3())
      px = clampX(-camera.position.x)
      pz = clampZ(camera.position.z)
      py = clampY(camera.position.y)
      yaw = Math.atan2(-look.x, -look.z)
      pitch = Math.max(-PITCH_MAX, Math.min(PITCH_MAX, Math.asin(Math.max(-1, Math.min(1, look.y)))))
      applyCamera()
      turnedSinceDraw = true
    },
    place(at, toward) {
      px = clampX(at.x)
      pz = clampZ(at.z)
      py = clampY(eye())
      const dx = toward.x - px
      const dz = toward.z - pz
      if (Math.hypot(dx, dz) > 1) yaw = Math.atan2(dx, -dz)
      pitch = -0.12
      applyCamera()
      turnedSinceDraw = true
    },
    setBusy(next) {
      busy = next
      look = null
    },
    update(dt) {
      if (!on) return false
      let forward = 0
      let side = 0
      let lift = 0
      if (held.has('u')) lift += 1
      if (held.has('d')) lift -= 1
      if (held.has('f')) forward += 1
      if (held.has('b')) forward -= 1
      if (held.has('r')) side += 1
      if (held.has('l')) side -= 1
      // The stick: up is forward. A small dead zone in the middle.
      const dead = (value: number) => (Math.abs(value) < 0.15 ? 0 : (value - Math.sign(value) * 0.15) / 0.85)
      forward -= dead(stick.y)
      side += dead(stick.x)
      let moved = false
      const amount = Math.hypot(forward, side, lift)
      if (amount > 0) {
        const scale = Math.min(1, amount) / amount
        const speed = (run ? RUN_MM_S : WALK_MM_S) * dt
        // Forward is where the eye looks, up and down too. World forward is
        // (−sin yaw · cos pitch, sin pitch, −cos yaw · cos pitch); room x is world x turned round.
        const flat = Math.cos(pitch)
        const fx = Math.sin(yaw) * flat
        const fy = Math.sin(pitch)
        const fz = -Math.cos(yaw) * flat
        const rx = -Math.cos(yaw)
        const rz = -Math.sin(yaw)
        // Furniture does not stop the camera; the walls, the floor and the ceiling do.
        px = clampX(px + (fx * forward + rx * side) * scale * speed)
        pz = clampZ(pz + (fz * forward + rz * side) * scale * speed)
        py = clampY(py + (fy * forward + lift) * scale * speed)
        moved = true
      }
      if (moved || turnedSinceDraw) {
        applyCamera()
        turnedSinceDraw = false
        return true
      }
      return false
    },
    dispose() {
      window.clearTimeout(hintTimer)
      if (locked()) document.exitPointerLock?.()
      pad.removeEventListener('pointerdown', onPadDown)
      pad.removeEventListener('pointermove', onPadMove)
      pad.removeEventListener('pointerup', releaseStick)
      pad.removeEventListener('pointercancel', releaseStick)
      canvas.removeEventListener('pointerdown', onPointerDown, true)
      window.removeEventListener('pointermove', onPointerMove, true)
      window.removeEventListener('pointerup', onPointerUp, true)
      window.removeEventListener('pointercancel', onPointerUp, true)
      window.removeEventListener('keydown', onKeyDown, true)
      window.removeEventListener('keyup', onKeyUp, true)
      window.removeEventListener('blur', onBlur)
      document.removeEventListener('pointerlockchange', onLockChange)
      layer.remove()
    },
  }
}
