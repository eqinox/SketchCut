import type { Fittings, Picture } from '@/components/cabinet-preview/contexts'
import type { CabinetPreviewProps, ViewProps } from '@/components/cabinet-preview/props'
import { paintForPieceFinishes } from '@/lib/board-finishes'
import { DEFAULT_HARDBOARD_COLOR, parsePartColors } from '@/lib/cabinets'
import { parseDoorHinges, parseHingeLines } from '@/lib/cabinets/door-hinges'
import { parseMirrorSpec } from '@/lib/cabinets/mirror'

/** From what was asked for to what every piece of the picture is told. */
export function pictureOf(props: CabinetPreviewProps) {
  const { typeId = 'kitchen-base', params, drawStyle = 'line', doorView = 'closed', carcassColor, carcassImage, frontImage, captureSolids = false } = props
  const model = drawStyle === 'model' || captureSolids
  // Real colours. The line drawing is only pencil.
  const coloured = drawStyle === 'color' || model
  const colors = parsePartColors(params.colors)
  const paint = coloured ? paintForPieceFinishes(params.pieceFinishes, props.finishes ?? []) : { colors: {}, images: [] }
  const frontColor = coloured ? props.frontColor : undefined
  const picture: Picture = {
    marks: drawStyle !== 'color',
    model,
    solidsOnly: captureSolids,
    part: props.part ?? 'all',
    hideDoors: props.hideDoors === true,
    outerHeight: props.suppressOuterHeight !== true,
    outerWidth: props.suppressOuterWidth !== true,
    coveredTop: props.coveredTop === true,
  }
  const fittings: Fittings = {
    doorMirror: parseMirrorSpec(params.doorMirror),
    doorHinges: parseDoorHinges(params.doorHinges),
    spanHingeLines: parseHingeLines(params.spanDoorHingeLines),
    fillerColor: carcassColor || colors.side,
    appliances: params.appliances ? { typeId, params } : null,
  }
  const view: ViewProps = {
    params:
      coloured && carcassColor
        ? { ...params, colors: { ...colors, bottom: carcassColor, side: carcassColor, rail: carcassColor, shelf: carcassColor } }
        : params,
    className: props.className,
    showDimLines: props.showDimLines === true,
    showOpeningDims: props.showOpeningDims === true,
    showFronts: props.showFronts === true,
    openDoors: doorView === 'open',
    hideFeet: props.hideFeet === true,
    frontColor,
    // The back is white on the inside and bare fibreboard behind. It has no other colours for now.
    backColor: coloured ? '#ffffff' : DEFAULT_HARDBOARD_COLOR,
  }
  /** The photos of the boards, by the colour of the pieces they go on. */
  const textures = [
    ...(coloured && carcassColor && carcassImage ? [{ color: carcassColor, image: carcassImage }] : []),
    ...(frontColor && frontImage ? [{ color: frontColor, image: frontImage }] : []),
    ...paint.images,
  ]
  return { typeId, coloured, pieceColors: paint.colors, picture, fittings, view, textures }
}
