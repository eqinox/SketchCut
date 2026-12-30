import { haloParts } from '@/components/cabinet-preview/logic/halo'
import type { PlacedPlinthBox } from '@/components/cabinet-preview/logic/plinth-box'
import { CaptureOnly } from '@/components/cabinet-preview/parts/capture'
import { VANITY_MIRROR_BOARD_MM } from '@/lib/cabinets'
import { Board, BOX_FACES, DimLine, DimText, DRAW_DIM } from '@/lib/cabinets/draw-3d'
import { DEFAULT_HARDBOARD_THICKNESS } from '@/lib/cabinets/materials'
import { MIRROR_GLASS_COLOR, MIRROR_HALO_COLOR, mirrorGlass, type MirrorSpec } from '@/lib/cabinets/mirror'
import { formatMm } from '@/lib/utils'

/** The board that rises behind a vanity, with its mirror. It is screwed on from behind, over the hardboard. */
export function MirrorBoard({ box, mirror }: { box: PlacedPlinthBox; mirror: MirrorSpec | null }) {
  const { p, T, W, cam, sideY, zBack, kneeBoardH } = box
  const z = zBack + (p.hasBack ? DEFAULT_HARDBOARD_THICKNESS : 0)
  const y = sideY - VANITY_MIRROR_BOARD_MM
  const wood = p.colors.side
  // Glass only above the top: lower down the board is behind the top and the pedestals.
  const glass = mirror ? mirrorGlass(W, VANITY_MIRROR_BOARD_MM - T, mirror) : null
  const halo = mirror?.halo
  const at = glass && { x: glass.x, y: y + glass.y, w: glass.width, h: glass.height }
  return (
    <>
      <Board x={0} y={y} z={z} w={W} h={VANITY_MIRROR_BOARD_MM + kneeBoardH} d={T} color={wood} pick="mirror-board" cam={cam} faces={BOX_FACES} />
      {at && halo && (
        <>
          <CaptureOnly solid={{ kind: 'glow', key: 'vanity-mirror', ...at, z, color: MIRROR_HALO_COLOR[halo] }} />
          {haloParts({ ...glass, y: at.y }, z, W, T, wood, halo, sideY - 250).map((part, index) => <CaptureOnly key={index} solid={part} />)}
        </>
      )}
      {/* GlassMania 3 mm. Lit from behind, it is glued on a second board and stands off by its thickness. */}
      {at && <Board {...at} z={halo ? z - T - 3 : z - 6} d={halo ? 3 : 4} color={MIRROR_GLASS_COLOR} cam={cam} faces={{ front: true }} mirrorGlass />}
    </>
  )
}

/** How high the whole mirror board is, left of the cabinet's own height. */
export function MirrorBoardSize({ box }: { box: PlacedPlinthBox }) {
  const { cam, sheet, sideY, zBack, kneeBoardH } = box
  const x = sheet.heightX - sheet.font * 0.85
  const top = cam.proj(0, sideY - VANITY_MIRROR_BOARD_MM, zBack).y
  const bottom = cam.proj(0, sideY + kneeBoardH, zBack).y
  return (
    <g stroke={DRAW_DIM} fill={DRAW_DIM}>
      <DimLine x1={x} y1={top} x2={x} y2={bottom} />
      <DimText x={x - sheet.font * 0.7} y={(top + bottom) / 2} label={formatMm(VANITY_MIRROR_BOARD_MM + kneeBoardH)} fontSize={sheet.font} rotate={-90} />
    </g>
  )
}
