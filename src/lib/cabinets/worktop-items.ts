/** What is built into a worktop: a hob or a sink. Bought by the client, so neither is in the price. */

export type WorktopHob = { kind: 'hob'; burners: 2 | 4 }
/** `drainer`: the ribbed side where the dishes dry, seen from the front. */
export type WorktopSink = { kind: 'sink'; drainer: 'none' | 'left' | 'right'; color: string }

export type WorktopItem = (WorktopHob | WorktopSink) & {
  id: string
  /** Its middle from the worktop's left end, seen from the front. */
  at: number
  /** The room piece it is over and how far right of that one's middle: it goes with that cabinet. */
  on: string
  from: number
}

export const SINK_COLORS = [
  { name: 'Инокс', color: '#c3c8cc' },
  { name: 'Бяла', color: '#f0f0ec' },
  { name: 'Бежова', color: '#cdbfa6' },
  { name: 'Сива', color: '#8b8d8e' },
  { name: 'Графит', color: '#45484b' },
  { name: 'Черна', color: '#1d1e20' },
  { name: 'Кафява', color: '#5a4334' },
] as const

/** Stainless steel is drawn as metal, the others are granite. */
export function isSteelSink(color: string): boolean {
  return color === SINK_COLORS[0].color
}

export const SINK_DEPTH_MM = 180
/** The sink's bowl: its size and how far it is from the sink's edges. */
const BOWL = { w: 400, d: 370, edge: 50, front: 35 }

/** Outer size on the worktop: along it and front to back. */
export function itemSize(item: WorktopHob | WorktopSink): { w: number; d: number } {
  if (item.kind === 'hob') return { w: item.burners === 4 ? 580 : 290, d: 510 }
  return { w: item.drainer === 'none' ? 500 : 780, d: 480 }
}

/** The bowl inside the sink, from its left and front edge. */
export function sinkBowl(item: WorktopSink): { x: number; z: number; w: number; d: number } {
  const size = itemSize(item)
  return { x: item.drainer === 'left' ? size.w - BOWL.edge - BOWL.w : BOWL.edge, z: BOWL.front, w: BOWL.w, d: BOWL.d }
}

/** Where it lies on a worktop this deep, from the front edge: toward the wall, over the inside of the cabinet. */
export function itemFront(item: WorktopHob | WorktopSink, depth: number): number {
  const spare = depth - itemSize(item).d
  return spare - Math.min(50, spare / 2)
}

export function itemName(item: WorktopHob | WorktopSink): string {
  if (item.kind === 'hob') return item.burners === 4 ? 'Котлони, 4' : 'Котлони, 2'
  if (item.drainer === 'none') return 'Мивка'
  return item.drainer === 'left' ? 'Мивка с място за чинии отляво' : 'Мивка с място за чинии отдясно'
}

export function parseWorktopItems(raw: unknown): WorktopItem[] {
  if (!Array.isArray(raw)) return []
  return raw.flatMap((entry): WorktopItem[] => {
    if (!entry || typeof entry !== 'object') return []
    const src = entry as Record<string, unknown>
    if (typeof src.id !== 'string') return []
    const num = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? value : 0)
    const place = { id: src.id, at: num(src.at), on: typeof src.on === 'string' ? src.on : '', from: num(src.from) }
    if (src.kind === 'hob') return [{ kind: 'hob', burners: src.burners === 2 ? 2 : 4, ...place }]
    if (src.kind !== 'sink') return []
    return [
      {
        kind: 'sink',
        drainer: src.drainer === 'left' || src.drainer === 'right' ? src.drainer : 'none',
        color: typeof src.color === 'string' && /^#[0-9a-f]{6}$/i.test(src.color) ? src.color : SINK_COLORS[0].color,
        ...place,
      },
    ]
  })
}
