import { MIRROR_HALO_COLOR, MIRROR_HALO_INSET_MM } from '@/lib/cabinets/mirror'
import type { SceneSolid } from '@/lib/cabinets/scene-solids'

/** White 8 mm strip with 2835 LEDs, 60 per metre. */
const HALO_STRIP_W_MM = 8

const HALO_STRIP_T_MM = 1.5
const HALO_LED_PITCH_MM = 1000 / 60

/**
 * Everything behind a mirror lit from behind, at its real size: a second board screwed on the
 * mirror board, 40 mm in from the glass edge on every side, with the glass glued on its face; the
 * LED strip round that board's edge with every LED; the 12 V driver on the back of the mirror board
 * with its cables through a hole; and the switch on the board's right edge.
 * Only for the 3D picture; the drawing shows the glass alone.
 */
export function haloParts(
  glass: { x: number; y: number; width: number; height: number },
  boardFront: number,
  boardRight: number,
  boardT: number,
  boardColor: string,
  tone: keyof typeof MIRROR_HALO_COLOR,
  switchY: number,
): Extract<SceneSolid, { kind: 'box' }>[] {
  const x0 = glass.x + MIRROR_HALO_INSET_MM
  const x1 = glass.x + glass.width - MIRROR_HALO_INSET_MM
  const y0 = glass.y + MIRROR_HALO_INSET_MM
  const y1 = glass.y + glass.height - MIRROR_HALO_INSET_MM
  if (x1 - x0 < 100 || y1 - y0 < 100) return []
  const z = boardFront - boardT
  const box = (x: number, y: number, zz: number, w: number, h: number, d: number, color: string) =>
    ({ kind: 'box', x, y, z: zz, w, h, d, color, assembly: 'mirror' }) as const
  // The second board, as thick as the mirror board, in the same decor.
  const parts: Extract<SceneSolid, { kind: 'box' }>[] = [box(x0, y0, z, x1 - x0, y1 - y0, boardT, boardColor)]
  // The strip round its edge, so the light falls on the mirror board round the glass.
  const zs = z + (boardT - HALO_STRIP_W_MM) / 2
  const T = HALO_STRIP_T_MM
  const strip = '#f1f1ec'
  parts.push(
    box(x0, y0 - T, zs, x1 - x0, T, HALO_STRIP_W_MM, strip),
    box(x0, y1, zs, x1 - x0, T, HALO_STRIP_W_MM, strip),
    box(x0 - T, y0, zs, T, y1 - y0, HALO_STRIP_W_MM, strip),
    box(x1, y0, zs, T, y1 - y0, HALO_STRIP_W_MM, strip),
  )
  const led = MIRROR_HALO_COLOR[tone]
  const L = 3.5
  const zl = z + (boardT - 2.8) / 2
  const leds = (from: number, to: number, place: (at: number) => Extract<SceneSolid, { kind: 'box' }>) => {
    for (let at = from + HALO_LED_PITCH_MM / 2; at + L <= to; at += HALO_LED_PITCH_MM) parts.push(place(at))
  }
  leds(x0, x1, (at) => box(at, y0 - T - 0.8, zl, L, 0.8, 2.8, led))
  leds(x0, x1, (at) => box(at, y1 + T, zl, L, 0.8, 2.8, led))
  leds(y0, y1, (at) => box(x0 - T - 0.8, at, zl, 0.8, L, 2.8, led))
  leds(y0, y1, (at) => box(x1 + T, at, zl, 0.8, L, 2.8, led))
  const cable = '#f4f4f0'
  const back = boardFront + boardT
  // The strip's lead at the top right corner goes through a hole in the mirror board.
  const holeX = x1 + 12
  const holeY = y0 + 30
  parts.push(box(x1 + T, holeY, zs + 1, holeX - x1 - T, 5, 5, cable))
  parts.push(box(holeX, holeY, zs + 1, 5, 5, back - zs - 1 + 4, cable))
  // Slim 12 V driver screwed on the back of the mirror board, behind the top right of the glass.
  const driverW = 160
  const driverX = Math.max(x0, holeX - 60 - driverW)
  const driverY = holeY + 40
  parts.push(box(driverX, driverY, back, driverW, 32, 22, '#2a2a2d'))
  // On the back: strip lead to the driver, and the mains lead to the switch and on to the socket.
  parts.push(box(holeX, holeY, back, 5, driverY + 6 - holeY + 5, 5, cable))
  parts.push(box(driverX + driverW, driverY + 6, back, holeX - driverX - driverW, 5, 5, cable))
  const mainsY = driverY + 24
  parts.push(box(driverX + driverW, mainsY, back, boardRight - 12 - driverX - driverW, 5, 5, cable))
  parts.push(box(boardRight - 12, mainsY, back, 5, Math.max(5, switchY + 20 - mainsY), 5, cable))
  parts.push(box(boardRight - 12, switchY + 20, back, 12, 5, 5, cable))
  // Rocker switch on the board's right edge, within reach above the desk.
  parts.push(box(boardRight, switchY, boardFront + (boardT - 14) / 2, 6, 40, 14, '#f6f6f3'))
  parts.push(box(boardRight + 6, switchY + 6, boardFront + (boardT - 8) / 2, 4, 28, 8, '#d9d9d4'))
  return parts
}
