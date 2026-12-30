import { boxTopInner, parseBoxParams } from './box'
import { kitchenBaseFrontTopExtra } from './materials'
import { type measureNightstand, parseNightstandParams } from './nightstand'
import { parseSectionParams } from './section'
import { kitchenTopBetweenSides, type CabinetTopStyle } from './types'
import { parseVanityParams, vanityRailedBoxes, type VanityParams } from './vanity'
import { parseWardrobeParams } from './wardrobe'
import { layoutInterior, withoutHingedDoors, type InteriorLayout } from './zones'

type InteriorInput = Parameters<typeof layoutInterior>[0]

/** What a type's own parser fills in, as far as the inside of the cabinet goes. */
type FilledParams = Omit<InteriorInput, 'innerH' | 'innerW' | 'overlayCovers' | 'fasciaH' | 'railedBoxes' | 'fixedShelves' | 'doorSpan'> &
  Partial<Pick<InteriorInput, 'fixedShelves' | 'doorSpan'>> & { topStyle?: CabinetTopStyle; railWidth?: number; doorTopGap?: number }

/** The types on a plinth or legs: a nightstand and everything made from it. */
export function isPlinthBoxType(typeId: string | undefined): boolean {
  return typeId === 'nightstand' || typeId === 'vanity' || typeId === 'section' || typeId === 'box' || typeId === 'wardrobe'
}

/** The filled-in params of a cabinet on a plinth. */
export function plinthParams(typeId: string, raw: Record<string, unknown>) {
  if (typeId === 'vanity') return parseVanityParams(raw)
  if (typeId === 'section') return parseSectionParams(raw)
  if (typeId === 'box') return parseBoxParams(raw)
  if (typeId === 'wardrobe') return parseWardrobeParams(raw)
  return parseNightstandParams(raw)
}

/** The top of a cabinet on a plinth stands between its sides, not over them. */
export function topBetweenSides(typeId: string, raw: { topOver?: unknown }): boolean {
  return typeId === 'section' || typeId === 'wardrobe' || (typeId === 'box' && boxTopInner(raw))
}

/** Where the shelves, the pages and the openings of a cabinet are, whatever its type. */
export function cabinetInterior(
  typeId: string,
  p: FilledParams,
  size: {
    innerH: number
    innerW: number
    /** How a cabinet on a plinth measures. Kitchen cabinets have none. */
    box?: ReturnType<typeof measureNightstand> | null
    /** Its doors slide, so the fronts behind them cover neither the top nor the bottom. */
    sliding?: boolean
  },
): InteriorLayout {
  const { innerH, innerW, box, sliding = box?.sliding === true } = size
  const wall = typeId === 'kitchen-wall'
  const topExtra = typeId === 'kitchen-base' ? kitchenBaseFrontTopExtra(p.doorTopGap) : 0
  const covers = () => {
    if (sliding) return { top: false, bottom: false }
    if (box) return { top: box.frontCoversTop, bottom: box.frontCoversBottom }
    if (wall) return { top: true, bottom: true }
    return p.topStyle && kitchenTopBetweenSides(p.topStyle) ? { topExtra } : { top: false, bottom: true, topExtra }
  }
  return layoutInterior({
    innerH,
    innerW,
    thickness: p.thickness,
    fixedShelves: p.fixedShelves ?? [],
    partitions: p.partitions ?? [],
    doorSpan: sliding ? 'full' : (p.doorSpan ?? 'full'),
    doorCount: sliding ? 0 : p.doorCount,
    shelfCount: p.shelfCount,
    movableShelves: p.movableShelves,
    drawerFrontHeights: p.drawerFrontHeights,
    cutFromOneBoard: p.cutFromOneBoard,
    hasClothesRail: p.hasClothesRail,
    clothesRails: p.clothesRails,
    zones: sliding ? withoutHingedDoors(p.zones) : p.zones,
    overlayCovers: covers(),
    innerDoors: p.innerDoors,
    innerDrawerFronts: p.innerDrawerFronts,
    fasciaH: p.topStyle === 'fascia' && !wall ? p.railWidth : 0,
    slidingTrack: sliding,
    railedBoxes: typeId === 'vanity' ? vanityRailedBoxes(p as unknown as VanityParams) : undefined,
  })
}
