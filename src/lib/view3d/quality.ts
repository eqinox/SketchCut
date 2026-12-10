import { useSyncExternalStore } from 'react'
import { HalfFloatType, Vector2, WebGLRenderTarget, type Camera, type Scene, type WebGLRenderer } from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'

/**
 * How hard the 3D pictures work. Light: no shadows, plain edges, quick on any phone. Medium: shadows
 * and the decor on the edges too. Strong: sharper, darker corners and joints, rounded board edges.
 */
export type GraphicsQuality = 'low' | 'medium' | 'high'

export const GRAPHICS_QUALITIES: { id: GraphicsQuality; label: string; hint: string }[] = [
  { id: 'low', label: 'Лека', hint: 'Най-бърза, без сенки. За бавни телефони.' },
  { id: 'medium', label: 'Средна', hint: 'Сенки, декорът и по канта, мазилка по стените.' },
  { id: 'high', label: 'Тежка', hint: 'Най-хубава: меки сенки в ъглите, заоблени ръбове. За компютър и бързи телефони.' },
]

const KEY = 'sketchcut:graphics'

function guess(): GraphicsQuality {
  if (typeof window === 'undefined') return 'medium'
  // A phone or a tablet: the middle setting, so nobody starts with a slow picture.
  const touch = window.matchMedia?.('(pointer: coarse)').matches ?? false
  return touch ? 'medium' : 'high'
}

function read(): GraphicsQuality {
  try {
    const raw = window.localStorage.getItem(KEY)
    if (raw === 'low' || raw === 'medium' || raw === 'high') return raw
  } catch {
    // private mode: fall through to the guess
  }
  return guess()
}

let current: GraphicsQuality | null = null
const listeners = new Set<() => void>()

export function graphicsQuality(): GraphicsQuality {
  if (current === null) current = read()
  return current
}

export function setGraphicsQuality(quality: GraphicsQuality) {
  current = quality
  try {
    window.localStorage.setItem(KEY, quality)
  } catch {
    // not saved, still used for this visit
  }
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** The chosen quality, and the picture redrawn when it changes. */
export function useGraphicsQuality(): GraphicsQuality {
  return useSyncExternalStore(subscribe, graphicsQuality, () => 'medium')
}

/** Screen pixels per CSS pixel: fewer is lighter. */
export function qualityPixelRatio(quality: GraphicsQuality): number {
  const dpr = typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1
  if (quality === 'low') return 1
  if (quality === 'medium') return Math.min(dpr, 1.5)
  return Math.min(dpr, 2)
}

/** Side of the sun's shadow picture, in pixels. */
export function qualityShadowSize(quality: GraphicsQuality, medium: number): number {
  if (quality === 'low') return Math.max(512, medium / 2)
  if (quality === 'high') return medium * 2
  return medium
}

export interface PictureDrawer {
  draw(): void
  setSize(width: number, height: number): void
  dispose(): void
}

/**
 * Draws the scene. On the strong setting it goes through ambient occlusion: the light is shaded in
 * the corners, the joints and under the plinth, the way a real room looks. Sizes are in mm.
 */
export function makePictureDrawer(
  renderer: WebGLRenderer,
  scene: Scene,
  camera: Camera,
  quality: GraphicsQuality,
): PictureDrawer {
  if (quality !== 'high') {
    return {
      draw: () => renderer.render(scene, camera),
      setSize: () => {},
      dispose: () => {},
    }
  }
  const size = renderer.getDrawingBufferSize(new Vector2())
  const target = new WebGLRenderTarget(size.x, size.y, { type: HalfFloatType, samples: 4 })
  const composer = new EffectComposer(renderer, target)
  composer.addPass(new RenderPass(scene, camera))
  const ao = new GTAOPass(scene, camera, size.x, size.y)
  // Only a narrow band in the corners and joints (a few cm). It is worked out from what the camera
  // sees, so a wide one changed as the view turned; a narrow one stays put like a real shadow.
  ao.updateGtaoMaterial({ radius: 70, distanceExponent: 1, thickness: 25, scale: 1.6, samples: 16, distanceFallOff: 1 })
  ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 16 })
  ao.blendIntensity = 1
  composer.addPass(ao)
  composer.addPass(new OutputPass())
  return {
    draw: () => composer.render(),
    setSize: (width, height) => {
      composer.setPixelRatio(renderer.getPixelRatio())
      composer.setSize(width, height)
    },
    dispose: () => {
      ao.dispose()
      composer.dispose()
      target.dispose()
    },
  }
}
