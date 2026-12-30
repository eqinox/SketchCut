import type { RoomBase } from '@/components/room-plan/logic/room-base'

/** Uploaded photos are long; only that there is one matters. */
const photo = (value: string | undefined) => (value ? (value.startsWith('data:') ? '(снимка)' : value) : undefined)

/**
 * The whole design as text for Claude: the room, its cabinets, where the camera looks from, the
 * light and the graphics. Pasted into a chat, the same picture can be set up and looked at.
 */
export function roomForClaude({ room, cabinets, finishes, roomStudio, lampOn, night, blindsDown, ledOn, walk, graphics }: RoomBase): string {
  const data = {
    sketchcutRoom: 1,
    room: {
      ...room,
      wallImage: photo(room.wallImage),
      floorImage: photo(room.floorImage),
      ceilingImage: photo(room.ceilingImage),
      openings: room.openings?.map((opening) => ('image' in opening && typeof opening.image === 'string' ? { ...opening, image: photo(opening.image) } : opening)),
      // The client's colour variants do not change the picture on screen.
      variants: undefined,
    },
    cabinets: cabinets.map(({ id, name, typeId, quantity, params }) => ({ id, name, typeId, quantity, params })),
    finishes: finishes.map(({ id, name, color, image }) => ({ id, name, color, image: photo(image) })),
    view: roomStudio?.view() ?? null,
    lighting: { lamp: lampOn, night, blinds: blindsDown, led: ledOn },
    walk,
    graphics,
    screen: { width: window.innerWidth, height: window.innerHeight, pixelRatio: window.devicePixelRatio },
  }
  return `3D проектиране от SketchCut:\n\`\`\`json\n${JSON.stringify(data)}\n\`\`\``
}
