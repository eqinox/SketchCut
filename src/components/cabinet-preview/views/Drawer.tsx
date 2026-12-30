import { usePicture } from '@/components/cabinet-preview/contexts'
import { scaledDimFont } from '@/components/cabinet-preview/logic/look'
import type { DrawerBoxRails } from '@/lib/cabinets'
import { BETWEEN_FACES, Board, createDrawCam, DimText, SIDE_LEFT_BODY, SIDE_LEFT_TOP, SIDE_RIGHT, SketchSvg } from '@/lib/cabinets/draw-3d'
import { formatMm } from '@/lib/utils'

/** One drawer box on its own, with its sizes. */
export function Drawer3DView({ p, box, boxKey }: {
  p: { thickness: number; colors: { side: string }; dimFontScale?: number }
  box: DrawerBoxRails
  boxKey: string
}) {
  const { marks } = usePicture()
  const T = p.thickness
  const Wd = box.drawerOuterW
  const Hd = box.outer.height
  const Dd = box.outer.width
  const Wi = box.inner.width
  const Hi = box.inner.height
  const innerY = Hd - Hi

  const fontScale = p.dimFontScale ?? 1
  const fontBase = Math.max(40, Math.min(Wd, Hd) * 0.18)
  const font = scaledDimFont(fontBase, fontScale)
  const small = scaledDimFont(Math.max(32, fontBase * 0.7), fontScale)
  const back = createDrawCam({ ox: 0, oy: 0 }).depthDelta(Dd)
  const padL = marks ? font + 36 : 20
  const padT = (marks ? font : 16) + Math.abs(back.y) + (marks ? 24 : 12)
  const cam = createDrawCam({ ox: padL, oy: padT })
  const vbW = padL + Wd + back.x + (marks ? font + 40 : 20)
  const vbH = padT + Hd + (marks ? font + 28 : 16)

  const wood = p.colors.side
  const outer = { y: 0, z: 0, w: T, h: Hd, d: Dd, color: wood, cam }
  const between = { x: T, y: innerY, w: Wi, h: Hi, d: T, color: wood, cam, faces: BETWEEN_FACES }
  const sizes = [
    { at: cam.proj(T / 2, 6, Dd / 2), label: formatMm(Dd) },
    { at: cam.proj(-10, Hd / 2, 0), label: formatMm(Hd), rotate: -90 },
    { at: cam.proj(T + Wi / 2, innerY + Hi / 2, T / 2), label: Hi !== Hd ? `${formatMm(Wi)}×${formatMm(Hi)}` : formatMm(Wi) },
    { at: cam.proj(Wd / 2, 4, Dd), label: formatMm(Wd) },
  ]

  return (
    <SketchSvg vbW={vbW} vbH={vbH} height={400} label="Чекмедже с царги">
      {/* Same order as the cabinet: left body → back between → left top → right → front between. */}
      <Board {...outer} x={0} pick={`box-${boxKey}-left`} faces={SIDE_LEFT_BODY} />
      <Board {...between} z={Dd - T} pick={`box-${boxKey}-back`} />
      <Board {...outer} x={0} pick={`box-${boxKey}-left`} faces={SIDE_LEFT_TOP} />
      <Board {...outer} x={Wd - T} pick={`box-${boxKey}-right`} faces={SIDE_RIGHT} />
      <Board {...between} z={0} pick={`box-${boxKey}-front`} />
      {marks && sizes.map(({ at, label, rotate }, index) => <DimText key={index} x={at.x} y={at.y} label={label} fontSize={small} rotate={rotate} />)}
    </SketchSvg>
  )
}
