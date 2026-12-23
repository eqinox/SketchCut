import {
  ACESFilmicToneMapping,
  Box3,
  BoxGeometry,
  DirectionalLight,
  EdgesGeometry,
  Group,
  HemisphereLight,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  PerspectiveCamera,
  PMREMGenerator,
  Scene,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
} from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import type { SceneSolid } from '@/lib/cabinets/scene-solids'
import { buildCabinet } from '@/lib/view3d/assemble'
import type { Disposable } from '@/lib/view3d/materials'

export type ThumbnailMaker = { make(solids: SceneSolid[]): string | null; dispose(): void }

/** Small pictures of cabinets for the strip. One renderer for all of them, closed when they are done. */
export function createThumbnailMaker(width = 224, height = 224): ThumbnailMaker {
  const renderer = new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
  renderer.setPixelRatio(1)
  renderer.setSize(width, height, false)
  renderer.outputColorSpace = SRGBColorSpace
  renderer.toneMapping = ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05
  renderer.setClearColor(0x000000, 0)
  const scene = new Scene()
  const pmrem = new PMREMGenerator(renderer)
  const room = new RoomEnvironment()
  const env = pmrem.fromScene(room, 0.04)
  room.dispose()
  pmrem.dispose()
  scene.environment = env.texture
  scene.environmentIntensity = 0.65
  scene.add(new HemisphereLight(0xfff6ea, 0xb7b0a4, 0.35))
  const sun = new DirectionalLight(0xfff4e5, 2.4)
  sun.position.set(1.2, 2, 2.4)
  scene.add(sun)
  const ink = new LineBasicMaterial({ color: '#4a3a28' })
  const camera = new PerspectiveCamera(24, width / height, 10, 60000)
  return {
    make(solids) {
      const bin: Disposable[] = []
      const root = new Group()
      try {
        const built = buildCabinet(root, solids, new Map(), 1, bin)
        for (const door of built.doors) door.apply(0)
        for (const drawer of built.drawers) drawer.apply(0)
        // Thin lines round the boards: small and in one colour, the doors would run together.
        const boards: Mesh[] = []
        root.traverse((object) => {
          if ((object as Mesh).isMesh) boards.push(object as Mesh)
        })
        for (const mesh of boards) {
          mesh.geometry.computeBoundingBox()
          const size = mesh.geometry.boundingBox!.getSize(new Vector3())
          if (Math.max(size.x, size.y, size.z) < 90) continue
          const flat = new BoxGeometry(size.x, size.y, size.z)
          const edges = new EdgesGeometry(flat)
          flat.dispose()
          const frame = new LineSegments(edges, ink)
          mesh.geometry.boundingBox!.getCenter(frame.position)
          frame.scale.setScalar(1.002)
          mesh.add(frame)
          bin.push(edges)
        }
        root.updateMatrixWorld(true)
        const box = new Box3().setFromObject(root)
        if (box.isEmpty()) return null
        scene.add(root)
        const middle = box.getCenter(new Vector3())
        const radius = box.getSize(new Vector3()).length() / 2
        const out = new Vector3(0.62, 0.42, 1).normalize()
        camera.position.copy(middle).addScaledVector(out, (radius / Math.sin((camera.fov * Math.PI) / 360)) * 0.97)
        camera.lookAt(middle)
        renderer.render(scene, camera)
        return renderer.domElement.toDataURL('image/png')
      } finally {
        scene.remove(root)
        for (const item of bin) item.dispose()
      }
    },
    dispose() {
      env.dispose()
      ink.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
    },
  }
}
