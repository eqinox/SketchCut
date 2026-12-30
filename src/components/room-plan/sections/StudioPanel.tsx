import type { ReactNode } from 'react'
import type { RoomModel } from '@/components/room-plan/logic/use-room-plan'
import { SheetHead } from '@/components/room-plan/parts/fields'
import { KitchenColorsSection } from '@/components/room-plan/sections/KitchenColorsSection'
import { NewCabinetPanel } from '@/components/room-plan/sections/NewCabinetPanel'
import { OpeningList } from '@/components/room-plan/sections/OpeningEditor'
import { PieceSettings } from '@/components/room-plan/sections/PieceSettings'
import { RoomFields } from '@/components/room-plan/sections/RoomFields'
import { KitchenSizesSection, LedSection } from '@/components/room-plan/sections/RoomTabs'
import { EvenDoors } from '@/components/EvenDoors'
import { ProjectColors } from '@/components/ProjectColors'
import { OpeningFields } from '@/components/OpeningFields'
import { Segmented } from '@/components/ui/choice'
import { evenRows } from '@/lib/even-doors'
import { OPENING_NAME } from '@/lib/room-openings'

const ROOM_TABS = [
  ['room', 'Стаята'],
  ['sizes', 'Размери на кухнята'],
  ['colors', 'Цветове на мебелите'],
] as const

/** The panel beside the room (under it on a phone): the settings of what is picked, or of the whole room. */
export function StudioPanel({ plan }: { plan: RoomModel }) {
  const { shown, setPanel, setSketch, selectedRow, pickedOpening } = plan
  if (!shown) return null
  const title = {
    new: 'Нов шкаф',
    piece: selectedRow?.name,
    opening: pickedOpening && OPENING_NAME[pickedOpening.kind],
    even: 'Еднакви врати на горните',
    led: 'Лед осветление',
    room: 'Стая',
    colors: 'Стая',
    sizes: 'Стая',
  }[shown]
  return (
    <aside
      key={shown}
      data-sheet
      className="max-h-[45vh] w-full shrink-0 overflow-y-auto border-t border-[var(--color-border)] bg-[var(--color-card)] px-3 pb-3 md:max-h-none md:w-80 md:border-t-0 md:border-l"
      aria-label="Свойства"
    >
      <SheetHead
        className="mb-2"
        title={title}
        closeLabel="Затвори панела"
        onClose={() => {
          setPanel(null)
          setSketch(null)
        }}
      />
      {(shown === 'room' || shown === 'sizes' || shown === 'colors') && (
        <Segmented className="mb-3" label="Какво се настройва" value={shown} options={ROOM_TABS} onPick={setPanel} />
      )}
      <PanelBody plan={plan} shown={shown} />
    </aside>
  )
}

function PanelBody({ plan, shown }: { plan: RoomModel; shown: NonNullable<RoomModel['shown']> }): ReactNode {
  const { room, cabinets, finishes, standing, newCabinet, pickedOpening } = plan
  switch (shown) {
    case 'new':
      return (
        newCabinet && (
          <NewCabinetPanel
            key={`${newCabinet.x}:${newCabinet.y}:${newCabinet.w}:${newCabinet.d}`}
            sketch={newCabinet}
            room={room}
            onCreate={plan.createSketched}
            onCancel={() => plan.setSketch(null)}
          />
        )
      )
    case 'sizes':
      return <KitchenSizesSection plan={plan} />
    case 'colors':
      return (
        <>
          {(plan.kitchenLook || plan.kitchenTops.length > 0) && (
            <>
              <KitchenColorsSection plan={plan} />
              <h4 className="mb-2 text-sm font-semibold">Целият проект</h4>
            </>
          )}
          <ProjectColors cabinets={cabinets} finishes={finishes} priceEur={plan.projectPriceEur} onSwap={plan.onSwapColor} />
        </>
      )
    case 'led':
      return <LedSection plan={plan} />
    case 'even':
      return <EvenDoors rows={evenRows(room, standing)} nameOf={plan.nameOfCabinet} onLay={plan.layRow} />
    case 'piece':
      return <PieceSettings plan={plan} />
    case 'opening':
      return pickedOpening && <OpeningFields opening={pickedOpening} room={room} onPatch={(part) => plan.patchOpening(pickedOpening.id, part)} />
    case 'room':
      return (
        <>
          <div className="flex flex-wrap items-end gap-3">
            <RoomFields plan={plan} />
          </div>
          <OpeningList plan={plan} />
        </>
      )
  }
}
