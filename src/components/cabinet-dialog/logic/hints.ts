import {
  DOOR_CLEARANCE_TOP, DOOR_EDGE_BOTH, type DoorCount, doorCutRuleNote, doorCutSize, doorLeafCount, type DoorSpan,
  DRAWER_DOOR_GAP, drawerFrontCutSize, type InteriorLayout, remainingFrontHeight,
} from '@/lib/cabinets'
import { BED_INNER_DROP_MM, measureBed, parseBedParams } from '@/lib/cabinets/bed'
import { INNER_FRONT_BOTTOM_GAP } from '@/lib/cabinets/materials'
import { lowestFrontGives, zoneInsetFrontHeight } from '@/lib/cabinets/zones'
import { formatMm } from '@/lib/utils'

// The sizes written under the doors, drawers and the bed.

export function doorSizeHint(
  width: number,
  frontH: number,
  layout: InteriorLayout,
  drawerFrontHeights: string[],
  doorCount: DoorCount,
  doorSpan: DoorSpan,
  subtractEdge = true,
  inset = false,
  thickness = 18,
  topGap = DOOR_CLEARANCE_TOP,
): string {
  const fullDrawers = drawerFrontHeights.map((s) => parseInt(s, 10) || 0).filter((n) => n > 0)
  const edge = subtractEdge ? DOOR_EDGE_BOTH : 0
  const cutOpts = {
    ...(subtractEdge ? {} : { subtractEdge: false as const }),
    ...(inset ? { inset: true as const } : {}),
  }
  const innerW = Math.max(0, width - 2 * thickness)
  const parts: string[] = []
  const fullLeaves = doorLeafCount(doorCount)
  if (doorSpan === 'full' && fullLeaves) {
    const leftover = remainingFrontHeight(frontH, fullDrawers, true)
    if (leftover <= edge) parts.push('Няма място за врата на целия шкаф.')
    else {
      const opening = inset ? innerW : width
      const d = doorCutSize(opening, frontH, fullLeaves, cutOpts)
      parts.push(
        `Цял шкаф: ${subtractEdge ? 'рязане' : 'поръчай'} ${formatMm(d.width)} × ${formatMm(leftover - edge)} мм · ${doorCutRuleNote({ withDrawerGaps: fullDrawers.length > 0, subtractEdge, insetFront: inset, topGap: inset ? undefined : topGap })}`,
      )
    }
  }
  for (const z of layout.zones) {
    if (layout.shelves.length === 0 && layout.partitions.length === 0) continue
    const zoneLeaves = doorLeafCount(z.doorCount)
    if (!zoneLeaves) continue
    const openingH = inset ? zoneInsetFrontHeight(z) : z.frontHeight
    const leftover = remainingFrontHeight(openingH, z.drawerFrontHeights, true)
    if (leftover <= edge) {
      parts.push(`${z.label}: няма място за врата.`)
      continue
    }
    const overlayW = z.frontWidth > 0 ? z.frontWidth : width
    const opening = inset ? (z.innerW > 0 ? z.innerW : innerW) : overlayW
    const d = doorCutSize(opening, leftover + DOOR_CLEARANCE_TOP, zoneLeaves, cutOpts)
    parts.push(
      `${z.label}: ${subtractEdge ? 'рязане' : 'поръчай'} ${formatMm(d.width)} × ${formatMm(leftover - edge)} мм (отвор ${formatMm(openingH)} мм, ${doorCutRuleNote({ subtractEdge, insetFront: inset, topGap: z.isLast && !inset ? topGap : undefined })})`,
    )
  }
  return parts.join(' ')
}

export function drawerWidthHint(
  cabinetWidth: number,
  thickness: number,
  layout: InteriorLayout,
  inset: boolean,
  subtractEdge: boolean,
  topGap = DOOR_CLEARANCE_TOP,
): string {
  const opts = {
    inset,
    ...(subtractEdge ? {} : { subtractEdge: false as const }),
  }
  const verb = subtractEdge ? 'рязане' : 'поръчай'
  const parts: string[] = []
  if (layout.fullDrawerFrontHeights.length > 0) {
    const opening = inset ? Math.max(0, cabinetWidth - 2 * thickness) : cabinetWidth
    const h = layout.fullDrawerFrontHeights[0]
    const cut = drawerFrontCutSize(opening, h, opts)
    parts.push(
      `Цял шкаф: ${verb} ${formatMm(cut.width)} мм широчина (${doorCutRuleNote({ insetFront: inset, subtractEdge, topGap: inset ? undefined : topGap })}).`,
    )
  }
  for (const z of layout.zones) {
    if (z.drawerFrontHeights.length === 0) continue
    if (layout.shelves.length === 0 && layout.partitions.length === 0 && layout.fullDrawerFrontHeights.length > 0) {
      continue
    }
    const overlayW = z.frontWidth > 0 ? z.frontWidth : cabinetWidth
    const opening = inset ? (z.innerW > 0 ? z.innerW : Math.max(0, cabinetWidth - 2 * thickness)) : overlayW
    const cut = drawerFrontCutSize(opening, z.drawerFrontHeights[0], opts)
    parts.push(
      `${z.label}: ${verb} ${formatMm(cut.width)} мм широчина.`,
    )
  }
  return parts.join(' ')
}

export function drawerHint(
  frontHeight: number,
  doorCount: number,
  drawerFrontHeights: number[],
  clearanceBottom = 0,
  fromTop = false,
  /** Фуга above the top front, as the user sees it (5 mm under a kitchen worktop). */
  topGap = DOOR_CLEARANCE_TOP,
  /** The fronts go between the sides. */
  inset = false,
): string {
  if (drawerFrontHeights.length === 0) {
    return 'Добави едно или повече чекмеджета — могат да са с различни височини, с или без врата отдолу.'
  }
  const leftover = remainingFrontHeight(frontHeight, drawerFrontHeights, doorCount > 0, clearanceBottom)
  const bottomNote =
    clearanceBottom > 0
      ? `${clearanceBottom} мм от дъното заради долната релса (челото почва оттам, без още 3 мм фуга)`
      : null
  if (doorCount > 0) {
    return leftover > 0
      ? `Вратата отдолу е ${formatMm(leftover)} мм. ${doorCutRuleNote({ withDrawerGaps: true, topGap, insetFront: inset })}.`
      : 'Челата заемат целия корпус — няма място за врата.'
  }
  if (leftover > 4) {
    if (fromTop) {
      return `Чекмеджето почва отгоре, под плота. Отдолу остават ${formatMm(leftover)} мм.`
    }
    return leftover >= 80
      ? `Остават ${formatMm(leftover)} мм. „Разпредели поравно“ ги слага в челата (фуга ${formatMm(topGap)} мм отгоре, ${DRAWER_DOOR_GAP} мм между тях${bottomNote ? `, ${bottomNote}` : ''}) или добави врата отдолу.`
      : `Остават ${formatMm(leftover)} мм. Натисни „Разпредели поравно“, за да влязат в челата с фугите.`
  }
  const gives = inset && clearanceBottom === 0 ? lowestFrontGives(drawerFrontHeights, frontHeight) : 0
  if (gives > 0) return `Най-долното чело се реже с ${formatMm(gives)} мм по-ниско, за да остане фуга ${INNER_FRONT_BOTTOM_GAP} мм под него.`
  if (leftover < 0) return 'Челата излизат над корпуса.'
  return bottomNote
    ? `Челата запълват корпуса. Фуга ${formatMm(topGap)} мм отгоре, ${bottomNote}, ${DRAWER_DOOR_GAP} мм между тях.`
    : `Челата запълват корпуса. Фуга ${formatMm(topGap)} мм отгоре, ${inset ? `${INNER_FRONT_BOTTOM_GAP} мм отдолу, ` : ''}${DRAWER_DOOR_GAP} мм между тях.`
}

export function combineHint(doorCount: number, fromOneBoard: boolean, adjacentParts = false): string {
  if (adjacentParts) {
    return fromOneBoard
      ? 'Горните и долните чела/врати се режат от една плоча за продължена фладера, кантират се, после се разрязват. Фуга 3 мм между частите.'
      : 'Горните и долните чела/врати се режат отделно. Фуга 3 мм между тях.'
  }
  const withDoor = doorCount === 1
  if (!fromOneBoard) {
    if (withDoor) return 'Челата и вратата се режат отделно.'
    return 'Челата се режат отделно.'
  }
  if (doorCount >= 2) {
    const who = doorCount === 2 ? 'Двете врати' : doorCount === 3 ? 'Трите врати' : 'Четирите врати'
    return `Челата се режат от една плоча за продължена фладера, кантират се, после се разрязват. ${who} са по-тесни и се режат отделно.`
  }
  if (withDoor) {
    return 'Челата и вратата се режат от една плоча за продължена фладера, кантират се, после се разрязват.'
  }
  return 'Челата се режат от една плоча за продължена фладера, кантират се, после се разрязват.'
}

export function bedHint(
  len: string,
  wid: string,
  side: string,
  thick: string,
  head: boolean,
  headH: string,
): string {
  const parsed = parseBedParams({
    mattressLength: parseInt(len, 10),
    mattressWidth: parseInt(wid, 10),
    sideHeight: parseInt(side, 10),
    thickness: parseInt(thick, 10),
    headboard: head,
    headboardHeight: parseInt(headH, 10),
  })
  const m = measureBed(parsed)
  return `Легло ${formatMm(m.length)} × ${formatMm(m.width)} мм. Страници ${formatMm(m.sideLength)} × ${formatMm(m.sideHeight)}. Плот ${formatMm(m.topWidth)}. Вътрешни ${formatMm(m.innerHeight)} мм, със ${BED_INNER_DROP_MM} мм по-ниски. Плоскости ${formatMm(Math.round(m.supportWidth))} × ${formatMm(m.innerHeight)}.`
}
