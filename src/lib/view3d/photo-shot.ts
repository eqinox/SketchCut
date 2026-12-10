import {
  AdditiveBlending,
  Color,
  HalfFloatType,
  ShaderMaterial,
  UniformsUtils,
  Vector2,
  WebGLRenderTarget,
  type Light,
  type LightShadow,
  type Object3D,
  type PerspectiveCamera,
  type Scene,
  type WebGLRenderer,
} from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'
import { CopyShader } from 'three/addons/shaders/CopyShader.js'
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import type { GraphicsQuality } from '@/lib/view3d/quality'

/** A light the photo moves a little on every pass, so its shadows come out soft. `spread` in mm. */
export interface SoftLight {
  light: Light
  spread: number
}

export interface PhotoOptions {
  renderer: WebGLRenderer
  scene: Scene
  camera: PerspectiveCamera
  lights: SoftLight[]
  quality: GraphicsQuality
  /** 0..1 as the passes add up. */
  onProgress?: (done: number) => void
  /** True stops the photo; the promise then gives null. */
  cancelled?: () => boolean
}

const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))

/**
 * A still photo of the scene, better than the live picture: drawn many times over, each time with
 * the camera shifted by a fraction of a pixel and the lamp and the sun moved a little, then
 * averaged. The edges come out smooth and the shadows soft, the way a real lamp and a window give
 * them. Then the corners and joints are shaded (ambient occlusion). Returns a JPEG.
 */
export async function shootPhoto(options: PhotoOptions): Promise<Blob | null> {
  const { renderer, scene, camera, lights, quality } = options
  const passes = quality === 'high' ? 128 : quality === 'medium' ? 64 : 24
  const longSide = quality === 'low' ? 1600 : 2400
  const view = renderer.getSize(new Vector2())
  const aspect = view.x / Math.max(1, view.y)
  const width = aspect >= 1 ? longSide : Math.round(longSide * aspect)
  const height = aspect >= 1 ? Math.round(longSide / aspect) : longSide

  // Lines (sizes, the picked cabinet's frame) and sprites do not belong in a photo.
  const hidden: Object3D[] = []
  scene.traverse((object) => {
    const line = object as Object3D & { isLine?: boolean; isSprite?: boolean; isPoints?: boolean }
    if (object.visible && (line.isLine || line.isSprite || line.isPoints)) {
      object.visible = false
      hidden.push(object)
    }
  })
  // Sharper shadows for the photo: a bigger shadow picture, worked out again on every pass.
  const shadowSizes = lights.map(({ light }) => {
    const shadow = (light as Light & { shadow?: LightShadow }).shadow
    if (!shadow || !light.castShadow) return null
    const was = shadow.mapSize.clone()
    shadow.mapSize.setScalar(Math.min(4096, Math.max(was.x, 2048) * 2))
    shadow.map?.dispose()
    shadow.map = null
    return was
  })
  const homes = lights.map(({ light }) => light.position.clone())

  const sample = new WebGLRenderTarget(width, height, { type: HalfFloatType, samples: 4 })
  const sum = new WebGLRenderTarget(width, height, { type: HalfFloatType, depthBuffer: false })
  const shaded = new WebGLRenderTarget(width, height, { type: HalfFloatType, depthBuffer: false })
  const final = new WebGLRenderTarget(width, height)
  const add = new ShaderMaterial({
    uniforms: UniformsUtils.clone(CopyShader.uniforms),
    vertexShader: CopyShader.vertexShader,
    fragmentShader: CopyShader.fragmentShader,
    blending: AdditiveBlending,
    premultipliedAlpha: true,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  })
  add.uniforms.tDiffuse!.value = sample.texture
  add.uniforms.opacity!.value = 1 / passes
  const quad = new FullScreenQuad(add)
  // The shading of the corners is worked out at half the size, as on the screen: at full photo
  // size the same few samples come out as ripples on the walls.
  const ao = new GTAOPass(scene, camera, Math.round(width / 2), Math.round(height / 2))
  ao.updateGtaoMaterial({ radius: 450, distanceExponent: 1, thickness: 300, scale: 2, samples: 32, distanceFallOff: 1 })
  ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 10, rings: 3, samples: 32 })
  ao.blendIntensity = 1
  const output = new OutputPass()
  const oldTarget = renderer.getRenderTarget()
  const oldAutoClear = renderer.autoClear
  const oldShadowUpdate = renderer.shadowMap.autoUpdate
  const clear = renderer.getClearColor(new Color())
  const clearAlpha = renderer.getClearAlpha()

  try {
    renderer.setRenderTarget(sum)
    renderer.setClearColor(0x000000, 0)
    renderer.clear()
    renderer.setClearColor(clear, clearAlpha)
    // A fixed spread of points over a disc: the same photo each time, no noise from luck.
    const golden = Math.PI * (3 - Math.sqrt(5))
    for (let pass = 0; pass < passes; pass++) {
      if (options.cancelled?.()) return null
      const r = Math.sqrt((pass + 0.5) / passes)
      const a = pass * golden
      camera.setViewOffset(width, height, r * Math.cos(a) * 0.7, r * Math.sin(a) * 0.7, width, height)
      lights.forEach(({ light, spread }, index) => {
        const home = homes[index]!
        // A second turn of the spiral, so the light and the camera do not move together.
        const b = a * 1.7 + index
        light.position.set(home.x + r * Math.cos(b) * spread, home.y, home.z + r * Math.sin(b) * spread)
        light.updateMatrixWorld()
      })
      renderer.shadowMap.needsUpdate = true
      renderer.setRenderTarget(sample)
      renderer.autoClear = true
      renderer.render(scene, camera)
      renderer.autoClear = false
      renderer.setRenderTarget(sum)
      quad.render(renderer)
      // A few passes a frame: the page stays alive and the bar moves.
      if (pass % 4 === 3) {
        options.onProgress?.((pass + 1) / passes)
        await nextFrame()
      }
    }
    camera.clearViewOffset()
    lights.forEach(({ light }, index) => {
      light.position.copy(homes[index]!)
      light.updateMatrixWorld()
    })
    renderer.autoClear = true
    ao.render(renderer, shaded, sum, 0, false)
    output.render(renderer, final, shaded, 0, false)

    const pixels = new Uint8Array(width * height * 4)
    renderer.readRenderTargetPixels(final, 0, 0, width, height, pixels)
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    const image = ctx.createImageData(width, height)
    // The GPU gives the rows bottom up.
    const row = width * 4
    for (let y = 0; y < height; y++) {
      image.data.set(pixels.subarray((height - 1 - y) * row, (height - y) * row), y * row)
    }
    for (let i = 3; i < image.data.length; i += 4) image.data[i] = 255
    ctx.putImageData(image, 0, 0)
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.92))
    options.onProgress?.(1)
    return blob
  } finally {
    camera.clearViewOffset()
    lights.forEach(({ light }, index) => {
      light.position.copy(homes[index]!)
      light.updateMatrixWorld()
    })
    lights.forEach(({ light }, index) => {
      const was = shadowSizes[index]
      const shadow = (light as Light & { shadow?: LightShadow }).shadow
      if (!was || !shadow) return
      shadow.mapSize.copy(was)
      shadow.map?.dispose()
      shadow.map = null
    })
    for (const object of hidden) object.visible = true
    renderer.shadowMap.autoUpdate = oldShadowUpdate
    renderer.shadowMap.needsUpdate = true
    renderer.autoClear = oldAutoClear
    renderer.setRenderTarget(oldTarget)
    quad.dispose()
    add.dispose()
    ao.dispose()
    output.dispose()
    sample.dispose()
    sum.dispose()
    shaded.dispose()
    final.dispose()
  }
}
