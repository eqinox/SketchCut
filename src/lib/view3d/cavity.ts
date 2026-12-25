import { Box3, Matrix4, Vector3, type Group, type Material, type Mesh, type WebGLProgramParametersWithUniforms } from 'three'
import type { SceneSolid } from '@/lib/cabinets/scene-solids'

/** How much of the room's soft light is gone at the very back of a cabinet. */
const BACK_DARK = 0.45

/**
 * Inside a cabinet the room's soft light (the sky, the walls, the ceiling) gets in only through
 * the front: the deeper in, the darker, as in a real wardrobe or behind an open drawer. Shadows
 * only stop the lamp and the sun, so without this the back of a shelf was as bright as its front.
 * The carcass box is taken from its boards; everything inside it gets darker toward the back.
 */
export function shadeCabinetInside(parent: Group, solids: SceneSolid[]) {
  const box = new Box3()
  for (const solid of solids) {
    if (solid.kind !== 'box' || solid.slide || solid.metal || solid.glass || solid.mirrorGlass) continue
    // Drawing space: y grows down and z into the cabinet; three.js space is y up, z toward the viewer.
    box.expandByPoint(new Vector3(solid.x, -solid.y, -solid.z))
    box.expandByPoint(new Vector3(solid.x + solid.w, -(solid.y + solid.h), -(solid.z + solid.d)))
  }
  if (box.isEmpty()) return
  const size = box.getSize(new Vector3())
  // A plinth on its own, a single shelf: nothing to be inside of.
  if (size.x < 150 || size.y < 150 || size.z < 150) return

  const uniforms = {
    cavityInverse: { value: new Matrix4() },
    cavityMin: { value: box.min.clone() },
    cavityMax: { value: box.max.clone() },
    cavityDark: { value: BACK_DARK },
  }
  const toLocal = () => uniforms.cavityInverse.value.copy(parent.matrixWorld).invert()

  const patched = new Set<Material>()
  const patch = (material: Material) => {
    const mat = material as Material & { isMeshStandardMaterial?: boolean; metalness?: number }
    if (!mat.isMeshStandardMaterial || (mat.metalness ?? 0) > 0.5 || mat.userData.cavity) return
    mat.userData.cavity = true
    patched.add(material)
    mat.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
      Object.assign(shader.uniforms, uniforms)
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform mat4 cavityInverse;\nvarying vec3 vCavity;')
        .replace(
          '#include <project_vertex>',
          '#include <project_vertex>\nvCavity = (cavityInverse * modelMatrix * vec4(transformed, 1.0)).xyz;',
        )
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          '#include <common>\nuniform vec3 cavityMin;\nuniform vec3 cavityMax;\nuniform float cavityDark;\nvarying vec3 vCavity;',
        )
        .replace(
          '#include <aomap_fragment>',
          `#include <aomap_fragment>
          {
            // Inside the carcass, a few mm in from its outer faces, so the outside is left alone.
            vec3 lo = step(cavityMin + vec3(3.0, 3.0, 1.0), vCavity);
            vec3 hi = step(vCavity, cavityMax - vec3(3.0, 3.0, 0.5));
            float inside = lo.x * lo.y * lo.z * hi.x * hi.y * hi.z;
            float depth = clamp((cavityMax.z - vCavity.z) / max(1.0, cavityMax.z - cavityMin.z), 0.0, 1.0);
            float keep = 1.0 - inside * cavityDark * smoothstep(0.0, 1.0, depth);
            reflectedLight.indirectDiffuse *= keep;
            reflectedLight.indirectSpecular *= keep;
          }`,
        )
    }
    mat.customProgramCacheKey = () => 'cabinet-cavity'
    mat.needsUpdate = true
  }

  parent.traverse((object) => {
    const mesh = object as Mesh
    if (!mesh.isMesh) return
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
    materials.forEach(patch)
    // Only what was shaded now: after a board is repainted the others keep their own.
    if (materials.some((material) => patched.has(material))) {
      // The cabinet may stand anywhere in the room and turn: its own frame, every frame.
      mesh.onBeforeRender = toLocal
    }
  })
}
