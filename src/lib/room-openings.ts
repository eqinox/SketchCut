/**
 * Openings cut into the room walls, and the small things fixed on a wall (sockets and the light
 * switch). Sizes are millimetres.
 */

export type RoomWall = 'front' | 'back' | 'left' | 'right'
export type RoomOpeningKind = 'window' | 'door' | 'niche' | 'bump' | 'socket' | 'socket2' | 'socket3' | 'switch' | 'vent' | 'radiator'
/** `vent`: the hole in the wall for a cooker hood's pipe. */
export type FixtureKind = 'socket' | 'socket2' | 'socket3' | 'switch' | 'vent'

/** A socket or a switch: it sits on the wall, it cuts no hole, and its size is fixed. */
export function isFixture(kind: RoomOpeningKind): kind is FixtureKind {
  return kind === 'socket' || kind === 'socket2' || kind === 'socket3' || kind === 'switch' || kind === 'vent'
}

/** Plate size: width along the wall and height. */
export const FIXTURE_SIZE: Record<FixtureKind, { span: number; height: number }> = {
  socket: { span: 82, height: 82 },
  socket2: { span: 153, height: 82 },
  socket3: { span: 224, height: 82 },
  switch: { span: 82, height: 82 },
  vent: { span: 120, height: 120 },
}

/** How high it usually goes, to the bottom of the plate. */
const FIXTURE_SILL: Record<FixtureKind, number> = { socket: 260, socket2: 260, socket3: 260, switch: 1060, vent: 2100 }

/** The opening that is still being drawn: seen on the plan, not in the room yet. */
export const DRAFT_OPENING_ID = '__draft__'

export interface RoomOpening {
  id: string
  kind: RoomOpeningKind
  wall: RoomWall
  /** From the left wall on the front and back, from the front wall on the sides. */
  along: number
  /** Width along the wall. */
  span: number
  /** Bottom of the opening above the floor. A door sits on the floor. */
  sill: number
  height: number
  /** How far a niche goes out into the wall, or how far a bump stands out into the room. */
  depth: number
  /** Face colour. Missing means the usual colour for this kind. */
  color?: string
  /** A bump: a photo of a pattern (wallpaper, tiles, stone…) laid over it. Small JPEG data URL. */
  image?: string
  /** How big one copy of that photo is on the bump, in mm. Missing: 1000. */
  imageSize?: number
  /** A window's or door's frame (and a window's sill): 'wenge' (the wood) or a colour. Missing: white. */
  frame?: string
  /** A window (or a terrace door) has venetian blinds unless this is false. */
  blinds?: boolean
  /** A door out to a terrace or balcony: a tall glazed sash like a window's, set deep in the wall. */
  terrace?: boolean
  /** Which side a door's or window's handle is on, seen from inside the room. Missing: right. */
  handle?: 'left' | 'right'
  /** A window's sashes: one or two. Missing: two when it is 800 mm or wider. */
  sashes?: 1 | 2
  /** A socket's or switch's inner part (the socket face, the rocker). Missing: from the frame colour. */
  insert?: string
  /**
   * A socket or switch on the face of a bump: how far that face stands out from the wall. Worked
   * out from where it sits, never typed; missing when it is on the wall itself.
   */
  offset?: number
}

/**
 * How far out the face is that a socket or switch at this spot sits on: the deepest bump on its
 * wall that covers its middle and its whole height, or 0 for the wall itself.
 */
function bumpMount(room: { openings?: RoomOpening[] }, fixture: Pick<RoomOpening, 'wall' | 'along' | 'span' | 'sill' | 'height'>): number {
  const middle = fixture.along + fixture.span / 2
  let deepest = 0
  for (const bump of room.openings ?? []) {
    if (bump.kind !== 'bump' || bump.wall !== fixture.wall) continue
    if (middle < bump.along || middle > bump.along + bump.span) continue
    if (fixture.sill < bump.sill - 1 || fixture.sill + fixture.height > bump.sill + bump.height + 1) continue
    deepest = Math.max(deepest, bump.depth)
  }
  return deepest
}

/** The grey-blue frame with the dark rocker from the photos of the room. */
export const FIXTURE_PHOTO_FRAME = '#7f8e98'
export const FIXTURE_PHOTO_INSERT = '#4a463e'

/** A socket's or switch's inner part: its own colour, the photo's dark one, or the frame a shade darker. */
export function fixtureInsert(opening: { color?: string; insert?: string; kind: RoomOpeningKind }): string {
  const own = opening.insert?.trim().toLowerCase() ?? ''
  if (/^#[0-9a-f]{6}$/.test(own)) return own
  const frame = openingColor(opening)
  if (frame === FIXTURE_PHOTO_FRAME) return FIXTURE_PHOTO_INSERT
  return frame
}

/** How many sashes a window (or terrace door) has. */
export function sashCount(opening: { kind: RoomOpeningKind; span: number; sashes?: 1 | 2 }): 1 | 2 {
  if (opening.sashes === 1 || opening.sashes === 2) return opening.sashes
  return opening.span >= (opening.kind === 'door' ? 1200 : 800) ? 2 : 1
}

/**
 * Seen from inside the room, facing the wall: does `along` grow to the right? (The picture is
 * drawn mirrored so the plan's right is on the right.)
 */
export function alongGrowsRight(wall: RoomWall): boolean {
  return wall === 'back' || wall === 'left'
}

/** Built like a window: deep in the wall, framed, glazed, with blinds. */
export function glazed(opening: { kind: RoomOpeningKind; terrace?: boolean }): boolean {
  return opening.kind === 'window' || (opening.kind === 'door' && opening.terrace === true)
}

/** The wood a window frame can be made of, drawn from a photo of the decor. */
export const WENGE = 'wenge'
export const WENGE_TEXTURE = '/textures/wenge.png'
/** Venge's own colour, for the plan and the swatch edge. */
export const WENGE_COLOR = '#3b2418'

/** Colours a window frame comes in. */
export const FRAME_SWATCHES = [
  { name: 'Бяла', color: '#f4f1eb' },
  { name: 'Венге', color: WENGE },
  { name: 'Златен дъб', color: '#a8723c' },
  { name: 'Антрацит', color: '#3f4349' },
  { name: 'Черна', color: '#1d1d1f' },
]

export function windowFrame(opening: { frame?: string }): string {
  const frame = opening.frame?.trim().toLowerCase() ?? ''
  return frame === WENGE || /^#[0-9a-f]{6}$/.test(frame) ? frame : '#f4f1eb'
}

/** A picture for a bump must be a small JPEG or PNG data URL. */
function imageOf(value: unknown): string | undefined {
  return typeof value === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(value) && value.length < 400_000
    ? value
    : undefined
}

export interface RoomBox {
  width: number
  depth: number
  height: number
}

const WALLS: RoomWall[] = ['front', 'back', 'left', 'right']
const KINDS: RoomOpeningKind[] = ['window', 'door', 'niche', 'bump', 'socket', 'socket2', 'socket3', 'switch', 'vent', 'radiator']

/**
 * A bump: part of the wall stands out into the room (a column, a chimney breast, a pipe box).
 * It cuts no hole; it is a block in front of the wall.
 */
export function isBump(kind: RoomOpeningKind): boolean {
  return kind === 'bump'
}

/** Sits on the wall instead of cutting a hole in it. */
export function onWallFace(kind: RoomOpeningKind): boolean {
  return isFixture(kind) || isBump(kind) || kind === 'radiator'
}

/** A sectional radiator: one section every 80 mm along, standing 40 mm off the wall, 95 mm deep. */
export const RADIATOR_SECTION = 80
export const RADIATOR_DEPTH = 95
export const RADIATOR_GAP = 40

/** Put where the click is, at its usual size (a socket, a switch, a radiator), not drawn corner to corner. */
export function placedByClick(kind: RoomOpeningKind): boolean {
  return isFixture(kind) || kind === 'radiator'
}

/** A socket, switch or radiator put at a spot on a wall: centred on it along the wall. */
export function placeAt(room: RoomBox, kind: RoomOpeningKind, wall: RoomWall, along: number, up: number | null, id: string): RoomOpening {
  if (isFixture(kind)) return fixtureAt(room, kind, wall, along, up, id)
  // A radiator: ten sections, 580 mm high, 150 mm off the floor (under a window, as usual).
  const span = 10 * RADIATOR_SECTION
  return clampOpening(room, { id, kind, wall, along: along - span / 2, span, height: 580, sill: 150, depth: RADIATOR_DEPTH })
}

export function wallLength(room: Pick<RoomBox, 'width' | 'depth'>, wall: RoomWall): number {
  return wall === 'front' || wall === 'back' ? room.width : room.depth
}

export function wallAlongLabel(wall: RoomWall): string {
  return wall === 'front' || wall === 'back' ? 'От лявата стена' : 'От предната стена'
}

export function wallFarLabel(wall: RoomWall): string {
  return wall === 'front' || wall === 'back' ? 'От дясната стена' : 'От задната стена'
}

/** Gap from the opening to the far end of its wall. */
export function openingFar(room: Pick<RoomBox, 'width' | 'depth'>, opening: Pick<RoomOpening, 'wall' | 'along' | 'span'>): number {
  return wallLength(room, opening.wall) - opening.along - opening.span
}

/** `along` that leaves `far` millimetres to the far end of the wall. */
export function alongForFar(room: Pick<RoomBox, 'width' | 'depth'>, opening: Pick<RoomOpening, 'wall' | 'span'>, far: number): number {
  return wallLength(room, opening.wall) - opening.span - far
}

/**
 * A bump as a block on the floor plan: x from the left wall, y from the front wall, z up from
 * the floor. Cabinets stop at it, and other things on the walls measure from it.
 */
export type BumpBox = {
  id: string
  x0: number
  x1: number
  y0: number
  y1: number
  z0: number
  z1: number
  /** What it is, for the words next to a size: a bump or a radiator. Missing: a bump. */
  radiator?: boolean
}

export function bumpBoxes(room: Pick<RoomBox, 'width' | 'depth'>, openings: RoomOpening[]): BumpBox[] {
  return openings.flatMap((o): BumpBox[] => {
    if (o.kind !== 'bump' || o.id === DRAFT_OPENING_ID) return []
    const z0 = o.sill
    const z1 = o.sill + o.height
    const a0 = o.along
    const a1 = o.along + o.span
    if (o.wall === 'front') return [{ id: o.id, x0: a0, x1: a1, y0: 0, y1: o.depth, z0, z1 }]
    if (o.wall === 'back') return [{ id: o.id, x0: a0, x1: a1, y0: room.depth - o.depth, y1: room.depth, z0, z1 }]
    if (o.wall === 'left') return [{ id: o.id, x0: 0, x1: o.depth, y0: a0, y1: a1, z0, z1 }]
    return [{ id: o.id, x0: room.width - o.depth, x1: room.width, y0: a0, y1: a1, z0, z1 }]
  })
}

/**
 * What a cabinet cannot stand in: the bumps, and the radiators (from the wall out to the
 * radiator's front, from its bottom to its top). Windows and sockets are still measured from the
 * bumps only, not from a radiator under them.
 */
export function obstacleBoxes(room: Pick<RoomBox, 'width' | 'depth'>, openings: RoomOpening[]): BumpBox[] {
  const radiators = openings.flatMap((o): BumpBox[] => {
    if (o.kind !== 'radiator') return []
    const out = RADIATOR_GAP + RADIATOR_DEPTH
    const z0 = o.sill
    const z1 = o.sill + o.height
    const a0 = o.along
    const a1 = o.along + o.span
    if (o.wall === 'front') return [{ id: o.id, x0: a0, x1: a1, y0: 0, y1: out, z0, z1, radiator: true }]
    if (o.wall === 'back') return [{ id: o.id, x0: a0, x1: a1, y0: room.depth - out, y1: room.depth, z0, z1, radiator: true }]
    if (o.wall === 'left') return [{ id: o.id, x0: 0, x1: out, y0: a0, y1: a1, z0, z1, radiator: true }]
    return [{ id: o.id, x0: room.width - out, x1: room.width, y0: a0, y1: a1, z0, z1, radiator: true }]
  })
  return [...bumpBoxes(room, openings), ...radiators]
}

/**
 * Where a thing on a wall can be measured from: the wall's two ends, or the face of a bump on
 * either side of it (a bump on this wall, or one on the next wall that reaches into its way). Only bumps at its height count. `start` and `end` are in the
 * thing's own `along`; `startBump` / `endBump` say a bump gives that end.
 */
export function wallLimits(
  room: RoomBox,
  opening: Pick<RoomOpening, 'id' | 'kind' | 'wall' | 'along' | 'span' | 'sill' | 'height' | 'depth'>,
  openings: RoomOpening[],
): { start: number; end: number; startBump: boolean; endBump: boolean } {
  // A bump fills the strip in front of the wall as deep as it stands out: anything in that strip
  // is in its way, even a bump on the next wall that stops short of the corner. A flat thing
  // (window, socket…) only meets what touches the wall itself.
  // A socket or switch on a bump's face is measured from that face's edges.
  if (isFixture(opening.kind)) {
    const middle = opening.along + opening.span / 2
    const host = openings.find(
      (b) =>
        b.kind === 'bump' &&
        b.wall === opening.wall &&
        middle >= b.along &&
        middle <= b.along + b.span &&
        opening.sill >= b.sill - 1 &&
        opening.sill + opening.height <= b.sill + b.height + 1,
    )
    if (host) return { start: host.along, end: host.along + host.span, startBump: true, endBump: true }
  }
  const reach = opening.kind === 'bump' ? Math.max(0, opening.depth) : 0
  const length = wallLength(room, opening.wall)
  let start = 0
  let end = length
  let startBump = false
  let endBump = false
  const lo = opening.sill
  const hi = opening.sill + opening.height
  for (const box of bumpBoxes(room, openings)) {
    if (box.id === opening.id || box.z1 <= lo + 1 || box.z0 >= hi - 1) continue
    // The part of this bump that lies on the wall line, in this wall's `along`.
    let range: [number, number] | null = null
    if (opening.wall === 'front' && box.y0 < reach + 1) range = [box.x0, box.x1]
    else if (opening.wall === 'back' && box.y1 > room.depth - reach - 1) range = [box.x0, box.x1]
    else if (opening.wall === 'left' && box.x0 < reach + 1) range = [box.y0, box.y1]
    else if (opening.wall === 'right' && box.x1 > room.width - reach - 1) range = [box.y0, box.y1]
    if (!range) continue
    const [a, b] = range
    if (b <= opening.along + 1 && b > start) {
      start = b
      startBump = true
    }
    if (a >= opening.along + opening.span - 1 && a < end) {
      end = a
      endBump = true
    }
  }
  return { start, end, startBump, endBump }
}

/** Label for the gap at the start of the wall, from its end or from a bump there. */
export function limitStartLabel(wall: RoomWall, bump: boolean): string {
  if (!bump) return wallAlongLabel(wall)
  return wall === 'front' || wall === 'back' ? 'От издатината вляво' : 'От издатината отпред'
}

export function limitEndLabel(wall: RoomWall, bump: boolean): string {
  if (!bump) return wallFarLabel(wall)
  return wall === 'front' || wall === 'back' ? 'От издатината вдясно' : 'От издатината отзад'
}

export const WALL_NAME: Record<RoomWall, string> = {
  front: 'Предна стена',
  back: 'Задна стена',
  left: 'Лява стена',
  right: 'Дясна стена',
}

export const OPENING_NAME: Record<RoomOpeningKind, string> = {
  window: 'Прозорец',
  door: 'Врата',
  niche: 'Ниша',
  bump: 'Издатина',
  socket: 'Контакт',
  socket2: 'Двоен контакт',
  socket3: 'Троен контакт',
  radiator: 'Радиатор',
  switch: 'Ключ за лампата',
  vent: 'Тръба за абсорбатора',
}

export const OPENING_COLOR: Record<RoomOpeningKind, string> = {
  window: '#bae6fd',
  door: '#fed7aa',
  niche: '#e2e8f0',
  bump: '#ebe6dc',
  socket: '#f5f5f4',
  socket2: '#f5f5f4',
  socket3: '#f5f5f4',
  radiator: '#f4f4f2',
  switch: '#f5f5f4',
  vent: '#6b7075',
}

export const OPENING_SWATCHES = [
  { name: 'Стъкло', color: '#bae6fd' },
  { name: 'Бяло', color: '#f7f5f2' },
  { name: 'Дъб', color: '#c4a574' },
  { name: 'Дърво', color: '#fed7aa' },
  { name: 'Сиво', color: '#e2e8f0' },
  { name: 'Тъмно', color: '#44403c' },
]

/** Colours sockets and switches come in. */
export const FIXTURE_SWATCHES = [
  { name: 'Сиво-син (като на снимката)', color: '#7f8e98' },
  { name: 'Бял', color: '#f5f5f4' },
  { name: 'Крем', color: '#ede3cf' },
  { name: 'Сребрист', color: '#c3c7cc' },
  { name: 'Антрацит', color: '#43474d' },
  { name: 'Черен', color: '#1c1c1f' },
  { name: 'Златист', color: '#c9a44c' },
]

/** Colours for a bump: wall paints and a few darker ones to set it apart. */
export const BUMP_SWATCHES = [
  { name: 'Бяло', color: '#f7f5f2' },
  { name: 'Крем', color: '#f3efe6' },
  { name: 'Топло', color: '#e7d7c4' },
  { name: 'Сиво', color: '#d9d6d0' },
  { name: 'Графит', color: '#5b5e63' },
  { name: 'Маслено', color: '#8a9478' },
]

/** Radiator paints: white, and the warm cream of the one in the room's photo. */
export const RADIATOR_SWATCHES = [
  { name: 'Бял', color: '#f4f4f2' },
  { name: 'Кремав (като на снимката)', color: '#ece3d2' },
  { name: 'Сив', color: '#9aa0a6' },
  { name: 'Антрацит', color: '#43474d' },
]

export function swatchesFor(kind: RoomOpeningKind) {
  return isFixture(kind)
    ? FIXTURE_SWATCHES
    : kind === 'bump'
      ? BUMP_SWATCHES
      : kind === 'radiator'
        ? RADIATOR_SWATCHES
        : OPENING_SWATCHES
}

/** Gap from the top of the opening (or plate) up to the ceiling. */
export function openingTop(room: Pick<RoomBox, 'height'>, opening: Pick<RoomOpening, 'sill' | 'height'>): number {
  return room.height - opening.sill - opening.height
}

const HEX = /^#[0-9a-fA-F]{6}$/

export function openingColor(opening: { kind: RoomOpeningKind; color?: string }): string {
  const color = opening.color?.trim() ?? ''
  return HEX.test(color) ? color.toLowerCase() : OPENING_COLOR[opening.kind]
}

/** A new opening on the front wall, shifted along if that spot is already taken. */
export function draftOpening(room: RoomBox, kind: RoomOpeningKind, existing: RoomOpening[]): RoomOpening {
  const fixture = isFixture(kind) ? FIXTURE_SIZE[kind] : null
  const span = fixture ? fixture.span : kind === 'door' ? 900 : kind === 'niche' ? 800 : kind === 'bump' ? 400 : 1400
  const height = fixture ? fixture.height : kind === 'door' ? 2100 : kind === 'niche' ? 600 : kind === 'bump' ? room.height : 1400
  const sill = isFixture(kind) ? FIXTURE_SILL[kind] : kind === 'door' || kind === 'bump' ? 0 : kind === 'niche' ? 1100 : 900
  const wall: RoomWall = 'front'
  const length = wallLength(room, wall)
  const width = Math.min(span, Math.max(120, length - 80))
  let along = Math.max(0, Math.round((length - width) / 2))
  const taken = (start: number) =>
    existing.some(
      (item) => item.wall === wall && start < item.along + item.span - 20 && start + width > item.along + 20,
    )
  if (taken(along)) {
    for (let step = 0; step <= Math.max(0, length - width); step += 100) {
      if (!taken(step)) {
        along = step
        break
      }
    }
  }
  return clampOpening(room, {
    id: '',
    kind,
    wall,
    along,
    span: width,
    height,
    sill,
    depth: kind === 'niche' ? 220 : kind === 'bump' ? 300 : 0,
  })
}

/** The window the room had before openings could be drawn: on the left wall. */
export function defaultWindow(room: Pick<RoomBox, 'depth' | 'height'>): RoomOpening {
  const span = Math.min(1500, Math.max(700, Math.round(room.depth * 0.42)))
  const height = Math.min(1300, Math.max(700, Math.round(room.height * 0.42)))
  const sill = Math.min(900, Math.max(0, room.height - height - 200))
  const center = Math.round(room.depth * 0.55)
  const along = Math.max(0, center - Math.round(span / 2))
  return { id: 'window-1', kind: 'window', wall: 'left', along, sill, span, height, depth: 0 }
}

export function openingsIn(room: RoomBox & { openings?: RoomOpening[] }): RoomOpening[] {
  const list = room.openings ?? [defaultWindow(room)]
  return list.map((opening) => clampOpening(room, opening))
}

/** Where a new socket or switch goes when it is put at a spot: the plate is centred on it. */
export function fixtureAt(room: RoomBox, kind: FixtureKind, wall: RoomWall, along: number, up: number | null, id: string): RoomOpening {
  const size = FIXTURE_SIZE[kind]
  return clampOpening(room, {
    id,
    kind,
    wall,
    along: along - size.span / 2,
    span: size.span,
    height: size.height,
    sill: up == null ? FIXTURE_SILL[kind] : up - size.height / 2,
    depth: 0,
  })
}

export function clampOpening(room: RoomBox, opening: RoomOpening): RoomOpening {
  const length = wallLength(room, opening.wall)
  if (isFixture(opening.kind)) {
    const size = FIXTURE_SIZE[opening.kind]
    const { offset: _offset, ...rest } = opening
    void _offset
    const placed = {
      ...rest,
      span: size.span,
      height: size.height,
      sill: Math.max(0, Math.min(room.height - size.height, Math.round(opening.sill))),
      along: Math.max(0, Math.min(Math.max(0, length - size.span), Math.round(opening.along))),
      depth: 0,
      color: openingColor(opening),
    }
    // On a bump's face it stands out with it.
    const mount = bumpMount(room as { openings?: RoomOpening[] }, placed)
    return mount > 0 ? { ...placed, offset: mount } : placed
  }
  // A radiator can be a single 80 mm section; an opening is at least 120 mm.
  const least = opening.kind === 'radiator' ? RADIATOR_SECTION : 120
  const span = Math.max(least, Math.min(Math.max(least, length - 40), Math.round(opening.span)))
  // A bump may run from the floor right up to the ceiling.
  const height = Math.max(120, Math.min(opening.kind === 'bump' ? room.height : room.height - 40, Math.round(opening.height)))
  const sill = opening.kind === 'door' ? 0 : Math.max(0, Math.min(room.height - height, Math.round(opening.sill)))
  const along = Math.max(0, Math.min(Math.max(0, length - span), Math.round(opening.along)))
  // Only a bump carries a pattern photo; empty fields are left out (the database takes no empties).
  const pattern =
    opening.kind === 'bump' && opening.image
      ? { image: opening.image, imageSize: Math.max(50, Math.min(5000, Math.round(opening.imageSize ?? 1000))) }
      : {}
  const depth =
    opening.kind === 'radiator'
      ? RADIATOR_DEPTH
      : opening.kind === 'niche'
      ? Math.max(40, Math.min(800, Math.round(opening.depth || 220)))
      : opening.kind === 'bump'
        ? Math.max(20, Math.min(2000, Math.round(opening.depth || 300)))
        : 0
  const { image: _image, imageSize: _imageSize, ...rest } = opening
  void _image
  void _imageSize
  return { ...rest, span, height, sill, along, depth, color: openingColor(opening), ...pattern }
}

function whole(value: unknown, fallback: number): number {
  const n = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(n) ? Math.round(n) : fallback
}

/** Missing list means the room still has the original window. An empty list means none. */
export function parseOpenings(raw: unknown): RoomOpening[] | undefined {
  if (!Array.isArray(raw)) return undefined
  const out: RoomOpening[] = []
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const row = item as Record<string, unknown>
    const wall = WALLS.find((name) => name === row.wall)
    const kind = KINDS.find((name) => name === row.kind)
    if (!wall || !kind || typeof row.id !== 'string' || row.id.length > 80) continue
    const color = typeof row.color === 'string' && HEX.test(row.color.trim()) ? row.color.trim().toLowerCase() : undefined
    out.push({
      id: row.id,
      kind,
      wall,
      along: whole(row.along, 0),
      span: whole(row.span, 600),
      sill: whole(row.sill, kind === 'door' ? 0 : 900),
      height: whole(row.height, kind === 'door' ? 2100 : 800),
      depth: whole(row.depth, kind === 'niche' ? 220 : kind === 'bump' ? 300 : 0),
      ...(color ? { color } : {}),
      ...((kind === 'window' || kind === 'door') && typeof row.frame === 'string' && (row.frame === WENGE || HEX.test(row.frame))
        ? { frame: row.frame.toLowerCase() }
        : {}),
      ...((kind === 'window' || kind === 'door') && row.blinds === false ? { blinds: false } : {}),
      ...(kind === 'door' && row.terrace === true ? { terrace: true } : {}),
      ...((kind === 'door' || kind === 'window') && row.handle === 'left' ? { handle: 'left' as const } : {}),
      ...((kind === 'door' || kind === 'window') && (row.sashes === 1 || row.sashes === 2) ? { sashes: row.sashes } : {}),
      ...(isFixture(kind) && typeof row.insert === 'string' && HEX.test(row.insert) ? { insert: row.insert.toLowerCase() } : {}),
      ...(kind === 'bump' && imageOf(row.image)
        ? { image: imageOf(row.image), imageSize: whole(row.imageSize, 1000) }
        : {}),
    })
  }
  return out
}

/** The room with one window, door, socket… changed. */
export function withOpening(room: RoomBox, openings: RoomOpening[], id: string, part: Partial<RoomOpening>): RoomOpening[] {
  return openings.map((opening) => (opening.id === id ? clampOpening(room, { ...opening, ...part }) : opening))
}

export const WALL_CHOICES = (['front', 'back', 'left', 'right'] as const).map((wall) => [wall, WALL_NAME[wall]] as const)
export const SASH_CHOICES = [
  [1, 'единичен'],
  [2, 'двоен'],
] as const
export const HANDLE_CHOICES = [
  ['left', 'отляво'],
  ['right', 'отдясно'],
] as const

type OpeningSize = 'pattern' | 'start' | 'end' | 'sill' | 'top' | 'width' | 'height' | 'depth' | 'sections'

/** The sizes of a window, door, socket… that can be typed: what each is called, how much it is and what it changes. In the order asked for; those it does not have are left out. */
export function openingSizes(room: RoomBox, opening: RoomOpening, openings: RoomOpening[], order: readonly OpeningSize[]) {
  const { kind, wall, along, span, sill, height } = opening
  // Measured from a bump when one stands between it and the wall end.
  const lim = wallLimits(room, opening, openings)
  const free = !isFixture(kind)
  type Row = { label: string; value: number; change: (value: number) => Partial<RoomOpening> }
  const rows: Record<OpeningSize, Row | false> = {
    pattern: !!opening.image && { label: 'Шарката през (мм)', value: opening.imageSize ?? 1000, change: (imageSize) => ({ imageSize }) },
    start: { label: limitStartLabel(wall, lim.startBump), value: along - lim.start, change: (gap) => ({ along: lim.start + gap }) },
    end: { label: limitEndLabel(wall, lim.endBump), value: lim.end - along - span, change: (gap) => ({ along: lim.end - span - gap }) },
    sill: kind !== 'door' && { label: 'От пода', value: sill, change: (up) => ({ sill: up }) },
    top: {
      label: 'До тавана',
      value: openingTop(room, opening),
      change: (top) => (kind === 'door' ? { height: room.height - top } : { sill: room.height - height - top }),
    },
    width: free && { label: 'Широчина', value: span, change: (wide) => ({ span: wide }) },
    height: free && { label: 'Височина', value: height, change: (high) => ({ height: high }) },
    depth: (kind === 'niche' || kind === 'bump') && { label: kind === 'niche' ? 'Дълбочина' : 'Колко излиза', value: opening.depth, change: (depth) => ({ depth }) },
    sections: kind === 'radiator' && {
      label: 'Брой секции',
      value: Math.max(1, Math.round(span / RADIATOR_SECTION)),
      change: (count) => ({ span: Math.max(1, Math.round(count)) * RADIATOR_SECTION }),
    },
  }
  return order.flatMap((size) => rows[size] || [])
}
