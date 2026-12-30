import type { ReactNode } from 'react'
import { CLOTHES_RAIL_COLOR, FRONT_FILL, layoutHasFronts, SLIDE_STROKE_COLOR } from '@/components/cabinet-preview/logic/look'
import { uniqueDrawerViews } from '@/components/cabinet-preview/logic/drawers'
import type { ViewProps } from '@/components/cabinet-preview/props'
import { layoutCounts, type CabinetPartColors, type InteriorLayout } from '@/lib/cabinets'

const SHUT_DOORS_SHOW = '(Врати → Затворени)'

/** Under the drawing: which colour is which board, how many doors and drawers there are, and how the box is joined. */
export function Legend({ p, layout, view, top, foot, hood = false, slidingDoors = false, onlyBoards = false, joints }: {
  p: Parameters<typeof uniqueDrawerViews>[0] & { colors: CabinetPartColors; hasBack: boolean }
  layout: InteriorLayout
  view: Pick<ViewProps, 'showFronts' | 'frontColor' | 'backColor'>
  /** What closes the cabinet at the top, if anything does. */
  top: string | null
  foot?: { name: string; color: string } | null
  hood?: boolean
  slidingDoors?: boolean
  /** Nothing about rails, runners and how many doors there are. */
  onlyBoards?: boolean
  joints: string
}) {
  const { colors } = p
  const counts = layoutCounts(layout)
  const tellCounts = !onlyBoards && !view.showFronts
  const boards: [show: boolean, name: string | null, color: string][] = [
    [true, 'Дъно', colors.bottom],
    [true, 'Страници', colors.side],
    [top != null, top, colors.rail],
    [counts.shelfCount > 0 || layout.shelves.length > 0, 'Рафтове', colors.shelf],
    [p.hasBack, 'Фазер', view.backColor],
    [!onlyBoards && counts.clothesRailCount > 0, 'Лост', CLOTHES_RAIL_COLOR],
    [!onlyBoards && uniqueDrawerViews(p, layout).length > 0, 'Водачи', SLIDE_STROKE_COLOR],
  ]
  const doors = slidingDoors ? '2 плъзгащи врати' : counts.doorCount === 1 ? '1 врата' : `${counts.doorCount} врати`
  const boxes = counts.drawerCount === 1 ? '1 чекмедже' : `${counts.drawerCount} чекмеджета`
  return (
    <p className="text-center text-[11px] text-[var(--color-muted-foreground)]">
      {boards.map(([show, name, color]) => (show ? <Entry key={name} color={color}>{`■ ${name}`}</Entry> : null))}
      {foot && <span style={{ color: foot.color }}>{`■ ${foot.name}`}</span>}
      {hood && <Entry>○ Абсорбатор</Entry>}
      {view.showFronts && layoutHasFronts(layout, slidingDoors) && <Entry color={view.frontColor || FRONT_FILL}>{' '}■ Врати и чела</Entry>}
      {tellCounts && (slidingDoors || counts.doorCount > 0) && ` · ${doors} ${SHUT_DOORS_SHOW}`}
      {tellCounts && counts.drawerCount > 0 && ` · ${boxes} ${SHUT_DOORS_SHOW}`}
      {` · ${joints}`}
    </p>
  )
}

function Entry({ color, children }: { color?: string; children: ReactNode }) {
  return <span className="mr-3" style={color ? { color } : undefined}>{children}</span>
}
