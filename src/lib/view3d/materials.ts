import {
  BoxGeometry,
  BufferGeometry,
  Float32BufferAttribute,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  RepeatWrapping,
  SRGBColorSpace,
  Texture,
  TextureLoader,
  type Material,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import type { DecorSheet } from '@/lib/finish-photo'
import { graphicsQuality } from '@/lib/view3d/quality'
import { HARDBOARD_EDGE_COLOR } from '@/lib/cabinets/colors'

const METAL = new Set(['#c5cad3', '#94a3b8', '#8b919a', '#9aa3ad'])

const textureCache = new Map<string, Texture>()
const textureLoader = new TextureLoader()

export type Disposable = { dispose(): void }

const textureWaits = new Map<string, Promise<void>>()

function sharedTexture(url: string) {
  let tex = textureCache.get(url)
  if (!tex) {
    let done = () => {}
    textureWaits.set(url, new Promise((resolve) => (done = resolve)))
    // A picture that does not come must not hold up the rest.
    tex = textureLoader.load(url, () => done(), undefined, () => done())
    tex.colorSpace = SRGBColorSpace
    tex.wrapS = RepeatWrapping
    tex.wrapT = RepeatWrapping
    textureCache.set(url, tex)
  }
  return tex
}

/** Loads a decor before it is put on a board, so the board never shows without it. */
export function loadDecorPicture(url: string): Promise<void> {
  sharedTexture(url)
  return textureWaits.get(url) ?? Promise.resolve()
}

/** Grain in the photo runs along its height. Map that onto the long axis of the face. */
function faceTexture(sheet: DecorSheet, faceW: number, faceH: number, anisotropy: number, bin: Disposable[]) {
  const tex = sharedTexture(sheet.url).clone()
  tex.wrapS = RepeatWrapping
  tex.wrapT = RepeatWrapping
  tex.anisotropy = anisotropy
  const across = Math.max(sheet.acrossMm, 1)
  const along = Math.max(sheet.alongMm, 1)
  if (faceH >= faceW) {
    tex.repeat.set(Math.max(faceW, 1) / across, Math.max(faceH, 1) / along)
  } else {
    tex.center.set(0.5, 0.5)
    tex.rotation = Math.PI / 2
    tex.repeat.set(Math.max(faceH, 1) / across, Math.max(faceW, 1) / along)
  }
  tex.needsUpdate = true
  bin.push({ dispose: () => tex.dispose() })
  return tex
}

function laminate(color: string, map: Texture | undefined, bin: Disposable[], dull = false) {
  const quality = graphicsQuality()
  if (dull) {
    const top = new MeshStandardMaterial({
      color: map ? '#ffffff' : color,
      ...(map ? { map } : {}),
      ...(map && quality === 'high' ? { bumpMap: map, bumpScale: 0.35 } : {}),
      roughness: 0.78,
      metalness: 0,
      envMapIntensity: 0.6,
    })
    bin.push({ dispose: () => top.dispose() })
    return top
  }
  // Light: the plain material, no lacquer layer to work out.
  if (quality === 'low') {
    const plain = new MeshStandardMaterial({
      color: map ? '#ffffff' : color,
      ...(map ? { map } : {}),
      roughness: 0.42,
      metalness: 0.03,
      envMapIntensity: 0.72,
    })
    bin.push({ dispose: () => plain.dispose() })
    return plain
  }
  const mat = new MeshPhysicalMaterial({
    color: map ? '#ffffff' : color,
    // Only with a photo: three.js warns on every board given `map: undefined`, thousands of times.
    ...(map ? { map } : {}),
    // Strong: the decor's own grain as a faint relief, so the light catches the pores of the board.
    ...(map && quality === 'high' ? { bumpMap: map, bumpScale: 0.35 } : {}),
    roughness: 0.38,
    metalness: 0.03,
    clearcoat: 0.2,
    clearcoatRoughness: 0.38,
    envMapIntensity: 0.72,
  })
  bin.push({ dispose: () => mat.dispose() })
  return mat
}

function matte(color: string, bin: Disposable[]) {
  const mat = new MeshStandardMaterial({
    color,
    roughness: 0.94,
    metalness: 0,
    envMapIntensity: 0.25,
  })
  bin.push({ dispose: () => mat.dispose() })
  return mat
}

export function metalMaterial(color: string | number, bin: Disposable[], roughness = 0.24) {
  const mat = new MeshStandardMaterial({
    color,
    roughness,
    metalness: 0.92,
    envMapIntensity: 1,
  })
  bin.push({ dispose: () => mat.dispose() })
  return mat
}

/**
 * A board's shape. On the strong setting its edges are rounded off by a hair, as an edge band is,
 * so they catch the light; otherwise a sharp box.
 */
export function boardGeometry(w: number, h: number, d: number): BufferGeometry {
  const thin = Math.min(w, h, d)
  if (graphicsQuality() !== 'high' || thin < 8) return new BoxGeometry(w, h, d)
  return new RoundedBoxGeometry(w, h, d, 2, Math.min(1.5, thin / 8))
}

/** A flat board with openings through it. The faces and their decor are laid as on a whole box. */
export function boardWithHoles(w: number, h: number, d: number, holes: { x: number; z: number; w: number; d: number }[]): BufferGeometry {
  const position: number[] = []
  const normal: number[] = []
  const uv: number[] = []
  const index: number[] = []
  const geo = new BufferGeometry()
  const quad = (corners: [number, number, number][], n: [number, number, number], uvs: [number, number][]) => {
    const at = position.length / 3
    for (const corner of corners) position.push(...corner)
    for (let i = 0; i < 4; i++) normal.push(...n)
    for (const pair of uvs) uv.push(...pair)
    index.push(at, at + 1, at + 2, at, at + 2, at + 3)
  }
  const X = w / 2
  const Y = h / 2
  const Z = d / 2
  const side: [number, number][] = [[0, 0], [1, 0], [1, 1], [0, 1]]
  const group = (material: number, draw: () => void) => {
    const start = index.length
    draw()
    geo.addGroup(start, index.length - start, material)
  }
  // The board's front is at +z here; the openings are measured from the front.
  const gaps = holes.map((hole) => ({ x0: hole.x - X, x1: hole.x + hole.w - X, z0: Z - hole.z - hole.d, z1: Z - hole.z }))
  const cuts = (ends: number[], half: number) => [...new Set([-half, half, ...ends.map((v) => Math.max(-half, Math.min(half, v)))])].sort((a, b) => a - b)
  const xs = cuts(gaps.flatMap((gap) => [gap.x0, gap.x1]), X)
  const zs = cuts(gaps.flatMap((gap) => [gap.z0, gap.z1]), Z)
  const flat = (up: 1 | -1) => {
    for (let i = 0; i + 1 < xs.length; i++) {
      for (let j = 0; j + 1 < zs.length; j++) {
        const [x0, x1, z0, z1] = [xs[i]!, xs[i + 1]!, zs[j]!, zs[j + 1]!]
        const mx = (x0 + x1) / 2
        const mz = (z0 + z1) / 2
        if (gaps.some((gap) => mx > gap.x0 && mx < gap.x1 && mz > gap.z0 && mz < gap.z1)) continue
        const corners: [number, number][] = up === 1 ? [[x0, z1], [x1, z1], [x1, z0], [x0, z0]] : [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]
        quad(
          corners.map(([x, z]) => [x, up * Y, z]),
          [0, up, 0],
          corners.map(([x, z]) => [(x + X) / w, up === 1 ? 1 - (z + Z) / d : (z + Z) / d]),
        )
      }
    }
  }
  group(0, () => quad([[X, -Y, Z], [X, -Y, -Z], [X, Y, -Z], [X, Y, Z]], [1, 0, 0], side))
  group(1, () => quad([[-X, -Y, -Z], [-X, -Y, Z], [-X, Y, Z], [-X, Y, -Z]], [-1, 0, 0], side))
  group(2, () => flat(1))
  group(3, () => flat(-1))
  group(4, () => quad([[-X, -Y, Z], [X, -Y, Z], [X, Y, Z], [-X, Y, Z]], [0, 0, 1], side))
  group(5, () => quad([[X, -Y, -Z], [-X, -Y, -Z], [-X, Y, -Z], [X, Y, -Z]], [0, 0, -1], side))
  geo.setAttribute('position', new Float32BufferAttribute(position, 3))
  geo.setAttribute('normal', new Float32BufferAttribute(normal, 3))
  geo.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  geo.setIndex(index)
  return geo
}

/** The same for a standing board: its openings go from the front to the back. */
export function standingWithHoles(w: number, h: number, d: number, holes: { x: number; y: number; w: number; h: number }[]): BufferGeometry {
  // Made lying on its back, then stood up: its top becomes the front.
  const geo = boardWithHoles(w, d, h, holes.map((hole) => ({ x: hole.x, z: h - hole.y - hole.h, w: hole.w, d: hole.h })))
  geo.rotateX(Math.PI / 2)
  const now = [0, 1, 4, 5, 3, 2]
  for (const group of geo.groups) group.materialIndex = now[group.materialIndex ?? 0]!
  return geo
}

/** Smooth dark glass or plain paint, for bought things that are not boards. */
export function smoothMaterial(color: string, glass: boolean, bin: Disposable[]) {
  // Black glass seen from low down would go white with the window's light: it shines only a little.
  const mat = glass
    ? new MeshPhysicalMaterial({ color, roughness: 0.35, metalness: 0, specularIntensity: 0.12, envMapIntensity: 0.6 })
    : new MeshStandardMaterial({ color, roughness: 0.55, metalness: 0 })
  bin.push({ dispose: () => mat.dispose() })
  return mat
}

export function isMetalColor(color: string) {
  return METAL.has(color.toLowerCase())
}

/**
 * Six materials in BoxGeometry order: +x, -x, +y, -y, +z, -z.
 * The two broad faces carry the decor. The thin edges are the edge band.
 * A hardboard back keeps a matte inner face and the raw colour on the outside.
 */
export function boardMaterials(
  color: string,
  sheet: DecorSheet | undefined,
  w: number,
  h: number,
  d: number,
  anisotropy: number,
  bin: Disposable[],
  rearColor?: string,
): Material[] {
  if (isMetalColor(color)) {
    const metal = metalMaterial(color, bin, 0.32)
    return [metal, metal, metal, metal, metal, metal]
  }

  const faceSize: [number, number][] = [
    [d, h],
    [d, h],
    [w, d],
    [w, d],
    [w, h],
    [w, h],
  ]
  const thin = w <= h && w <= d ? 0 : h <= w && h <= d ? 1 : 2
  const big = thin === 0 ? [0, 1] : thin === 1 ? [2, 3] : [4, 5]

  // Hardboard: its cut edge is the pale fibre, the far face (the back's outside, a bottom's underside) bare.
  const band = rearColor ? matte(HARDBOARD_EDGE_COLOR, bin) : laminate(color, undefined, bin, sheet?.matte)
  // The edge band is the same decor as the board: its grain runs along the edge.
  const decorEdges = !!sheet && !rearColor && graphicsQuality() !== 'low'
  const broad = new Map<number, Material>()
  for (const index of big) {
    if (rearColor && index === big[1]) {
      broad.set(index, matte(rearColor, bin))
      continue
    }
    if (rearColor) {
      broad.set(index, matte(color, bin))
      continue
    }
    const [faceW, faceH] = faceSize[index]!
    const map = sheet ? faceTexture(sheet, faceW, faceH, anisotropy, bin) : undefined
    broad.set(index, laminate(color, map, bin, sheet?.matte))
  }

  return [0, 1, 2, 3, 4, 5].map((index) => {
    const face = broad.get(index)
    if (face) return face
    if (!decorEdges) return band
    const [faceW, faceH] = faceSize[index]!
    return laminate(color, faceTexture(sheet!, faceW, faceH, anisotropy, bin), bin, sheet!.matte)
  })
}
