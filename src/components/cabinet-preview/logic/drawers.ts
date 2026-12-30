import { uniqueDrawerBoxes, type DrawerBoxRails, type InteriorLayout, type KitchenBaseParams } from '@/lib/cabinets'

/** A drawer's hardboard bottom. */
export const DRAWER_BOTTOM_MM = 3

export function uniqueDrawerViews(
  p: {
    width: number
    thickness: number
    slideKind: KitchenBaseParams['slideKind']
    slideLength: number
  },
  layout: InteriorLayout,
): { frontHeight: number; frontHeights: number[]; box: DrawerBoxRails; count: number; label: string }[] {
  return uniqueDrawerBoxes(layout, {
    width: p.width,
    thickness: p.thickness,
    slideLength: p.slideLength,
    slideKind: p.slideKind,
  })
}

export function drawerViewTitle(
  view: { frontHeight: number; frontHeights?: number[]; count: number; label: string },
  total: number,
): string {
  const zone =
    view.label && view.label !== 'Цял шкаф' && view.label !== 'Шкаф' ? ` · ${view.label}` : ''
  const count = view.count > 1 ? ` · ${view.count} бр.` : ''
  if (total === 1) return `Чекмедже${count}${zone}`
  // Fronts 1 mm apart make the same box: one drawing, both heights.
  const heights = (view.frontHeights?.length ? view.frontHeights : [view.frontHeight]).join(' / ')
  return `Чекмедже, чело ${heights} мм${count}${zone}`
}
