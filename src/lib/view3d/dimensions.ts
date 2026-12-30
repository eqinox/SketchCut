import { BufferGeometry, Group, Line, LineBasicMaterial, Vector3 } from 'three'
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js'
import type { SceneSolid } from '@/lib/cabinets/scene-solids'
import type { Disposable } from '@/lib/view3d/materials'

function drawPoint(x: number, y: number, z: number) {
  return new Vector3(x, -y, -z)
}

function sizeTag(label: string, bin: Disposable[]) {
  const el = document.createElement('div')
  el.textContent = label
  el.style.color = '#1c1917'
  el.style.fontWeight = '700'
  el.style.fontSize = '13px'
  el.style.lineHeight = '1.1'
  el.style.background = 'rgba(255,252,245,0.92)'
  el.style.padding = '1px 5px'
  el.style.borderRadius = '3px'
  el.style.whiteSpace = 'nowrap'
  el.style.pointerEvents = 'none'
  bin.push({ dispose: () => el.remove() })
  return new CSS2DObject(el)
}

/**
 * Only the three outer sizes: width along the top front edge, depth along the top left edge,
 * height up the front left edge. `box` is the cabinet in the parent's space, front at max z.
 */
export function addOverallDimensions(
  parent: Group,
  box: { min: Vector3; max: Vector3 },
  size: { w: number; h: number; d: number },
  bin: Disposable[],
) {
  const mat = new LineBasicMaterial({ color: 0x1c1917 })
  bin.push({ dispose: () => mat.dispose() })
  const lift = 60
  const { min, max } = box
  const runs: [Vector3, Vector3, number][] = [
    [new Vector3(min.x, max.y + lift, max.z), new Vector3(max.x, max.y + lift, max.z), size.w],
    [new Vector3(min.x, max.y + lift, min.z), new Vector3(min.x, max.y + lift, max.z), size.d],
    [new Vector3(min.x - lift, min.y, max.z), new Vector3(min.x - lift, max.y, max.z), size.h],
  ]
  for (const [a, b, mm] of runs) {
    const geo = new BufferGeometry().setFromPoints([a, b])
    const line = new Line(geo, mat)
    line.raycast = () => {}
    parent.add(line)
    bin.push({ dispose: () => geo.dispose() })
    const tag = sizeTag(String(Math.round(mm)), bin)
    tag.position.copy(a).add(b).multiplyScalar(0.5)
    parent.add(tag)
  }
}

/** The look of a name: green for an opening, white for a page. */
function nameTag(el: HTMLElement, of: 'opening' | 'page', turned = false): HTMLElement {
  el.style.cssText =
    'font:700 12px/16px system-ui,sans-serif;white-space:nowrap;pointer-events:none;box-shadow:0 1px 3px rgba(0,0,0,.35);' +
    (of === 'opening' ? 'border-radius:11px;background:#047857;color:#fff;' : 'border-radius:2px;background:#fff;color:#1c1917;') +
    // Narrower than it is on a page of its own: the names stand side by side.
    (turned ? 'padding:7px 0;line-height:15px;font-size:11px;writing-mode:vertical-rl' : 'padding:2px 7px')
  if (turned) {
    // Read from the bottom up, as on the drawing. The element itself is moved by its transform.
    const text = document.createElement('span')
    text.textContent = el.textContent
    text.style.cssText = 'display:inline-block;transform:rotate(180deg)'
    el.replaceChildren(text)
  }
  return el
}

/** Sizes from the drawing. The number stays readable while the cabinet turns. */
export function addDimensions(parent: Group, solids: SceneSolid[], bin: Disposable[]) {
  const dims = solids.filter((solid): solid is Extract<SceneSolid, { kind: 'dim' }> => solid.kind === 'dim')
  if (dims.length === 0) return
  const mat = new LineBasicMaterial({ color: 0x1c1917 })
  bin.push({ dispose: () => mat.dispose() })
  for (const dim of dims) {
    const a = drawPoint(dim.x0, dim.y0, dim.z0)
    const b = drawPoint(dim.x1, dim.y1, dim.z1)
    if (a.distanceTo(b) > 1) {
      const geo = new BufferGeometry().setFromPoints([a, b])
      const line = new Line(geo, mat)
      line.raycast = () => {}
      parent.add(line)
      bin.push({ dispose: () => geo.dispose() })
    }
    const el = document.createElement('div')
    el.textContent = dim.label
    if (dim.tag) {
      const tag = new CSS2DObject(nameTag(el, dim.tag, dim.turned))
      tag.position.copy(a)
      parent.add(tag)
      bin.push({ dispose: () => el.remove() })
      continue
    }
    el.style.color = '#1c1917'
    el.style.fontWeight = '700'
    el.style.fontSize = '13px'
    el.style.lineHeight = '1.1'
    el.style.background = 'rgba(255,252,245,0.92)'
    el.style.padding = '1px 5px'
    el.style.borderRadius = '3px'
    el.style.whiteSpace = 'nowrap'
    el.style.pointerEvents = 'none'
    const tag = new CSS2DObject(el)
    tag.position.copy(a).add(b).multiplyScalar(0.5)
    parent.add(tag)
    // The label is a page element on top of the picture. Clearing the scene does not take it off
    // the page, so a removed cabinet would leave its sizes floating. Take it off with the rest.
    bin.push({ dispose: () => el.remove() })
  }
}
