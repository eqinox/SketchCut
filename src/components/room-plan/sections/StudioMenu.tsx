import {
  AlignEndHorizontal, BrickWall, Camera, Columns3, CookingPot, Droplets, Footprints, LayoutGrid, Lightbulb, type LucideIcon,
  Minus, Palette, PanelLeft, Ruler, SquareDashed, ZoomIn,
} from 'lucide-react'
import type { RoomModel } from '@/components/room-plan/logic/use-room-plan'
import { MENU_TILE, MenuTile } from '@/components/room-plan/parts/buttons'
import { SheetHead } from '@/components/room-plan/parts/fields'
import { LightButtons, PenButtons } from '@/components/room-plan/sections/RoomFields'
import { PhotoShotButton } from '@/components/PhotoShot'
import { Segmented } from '@/components/ui/choice'
import { SINK_COLORS } from '@/lib/cabinets/worktop-items'

type Tile = { icon: LucideIcon; label: string; title?: string; onClick: () => void }

/** „Добави“ or „Изглед“, over the room. */
export function StudioMenu({ plan }: { plan: RoomModel }) {
  const { menu, setMenu } = plan
  if (!menu) return null
  const name = menu === 'add' ? 'Добави' : 'Изглед'
  return (
    <>
      {/* A tap on the room puts the menu away and touches nothing. */}
      <div className="absolute inset-0 z-20" aria-hidden onClick={() => setMenu(null)} />
      <section
        key={menu}
        data-sheet
        aria-label={name}
        className="absolute inset-x-0 bottom-0 z-30 max-h-[70%] overflow-y-auto rounded-t-xl border border-[var(--color-border)] bg-[var(--color-card)] px-3 pb-3 shadow-2xl md:inset-x-auto md:bottom-2 md:left-2 md:w-96 md:rounded-xl"
      >
        <SheetHead title={name} closeLabel="Затвори менюто" onClose={() => setMenu(null)} />
        {menu === 'add' ? <AddMenu plan={plan} /> : <ViewMenu plan={plan} />}
      </section>
    </>
  )
}

function AddMenu({ plan }: { plan: RoomModel }) {
  const { setMenu, startTool, dropTools, setDrawCabinet, setStripOpen, roomStudio, openKitchen } = plan
  /** Puts the menu away first. */
  const from = (act: () => void) => () => {
    setMenu(null)
    act()
  }
  const openStrip = () => {
    startTool()
    dropTools()
    setStripOpen(true)
    // Once the strip has taken its place, so the room fits in what is left.
    window.setTimeout(() => roomStudio?.showRoom(), 150)
  }
  const drawOne = () => {
    startTool()
    dropTools()
    setDrawCabinet(true)
  }
  const tiles: Tile[] = [
    { icon: LayoutGrid, label: 'Готови шкафове', onClick: openStrip },
    { icon: Ruler, label: 'Сложи плот', onClick: from(plan.layWorktops) },
    { icon: BrickWall, label: 'Гръб', title: 'Гръб на кухнята: плоскост на стената над плота', onClick: from(plan.addSplash) },
    { icon: AlignEndHorizontal, label: 'Цокъл', title: 'Цокъл пред крачетата на долните шкафове', onClick: from(plan.layKicks) },
    { icon: PanelLeft, label: 'Парче до стената', title: 'Отстояние от стената, за да не се удрят вратите в перваза', onClick: from(plan.showFiller) },
    { icon: Minus, label: 'Водобран', title: 'Водобран на плота, до стената', onClick: from(plan.addStrip) },
    { icon: Droplets, label: 'Мивка', onClick: from(() => plan.addItem({ kind: 'sink', drainer: 'none', color: SINK_COLORS[0].color })) },
    { icon: CookingPot, label: 'Котлони', onClick: from(() => plan.addItem({ kind: 'hob', burners: 4 })) },
    { icon: Columns3, label: 'Еднакви врати', title: 'Преоразмерява горните шкафове, за да станат вратите им еднакви', onClick: () => openKitchen('even') },
    { icon: Lightbulb, label: 'Лед осветление', title: 'Лента под горните шкафове, в задния край', onClick: () => openKitchen('led') },
    { icon: SquareDashed, label: 'Начертай шкаф', onClick: drawOne },
  ]
  return (
    <>
      <div className="grid grid-cols-3 gap-2">
        {tiles.map((tile) => (
          <MenuTile key={tile.label} {...tile} />
        ))}
      </div>
      <h4 className="mt-3 mb-1.5 text-xs font-medium text-[var(--color-muted-foreground)]">По стените</h4>
      <div className="grid grid-cols-3 gap-2 [&>button]:h-10 [&>button]:px-1">
        <PenButtons plan={plan} size="sm" />
      </div>
    </>
  )
}

const VIEWS = [
  ['3d', '3D'],
  ['2d', 'План'],
  ['both', 'План + 3D'],
] as const

function ViewMenu({ plan }: { plan: RoomModel }) {
  const { view, setView, show3d, setMenu, setPanel, setStripOpen, startTool, dropTools, setMoveOn, setWalk, roomStudio } = plan
  return (
    <div className="space-y-3">
      <Segmented
        label="Изглед"
        partClassName="px-3 py-2 text-sm"
        value={view}
        options={VIEWS}
        onPick={(next) => {
          setView(next)
          if (next === '2d') setWalk(false)
        }}
      />
      {show3d && (
        <div className="flex flex-wrap gap-2">
          <LightButtons plan={plan} />
        </div>
      )}
      <div className="grid grid-cols-3 gap-2">
        <MenuTile
          icon={Palette}
          label="Цветове"
          onClick={() => {
            setMenu(null)
            setStripOpen(false)
            setPanel('colors')
          }}
        />
        {show3d && (
          <>
            <MenuTile
              icon={Footprints}
              label="Разходка"
              title="Движи камерата като в игра: W A S D натам, накъдето гледаш, E / Q нагоре и надолу, мишката гледа. На телефон — палецът отляво движи, пръстът отдясно гледа."
              onClick={() => {
                startTool()
                dropTools()
                setMoveOn(false)
                setWalk(true)
              }}
            />
            <PhotoShotButton getStudio={() => roomStudio} className={MENU_TILE}>
              <Camera className="h-5 w-5" />
              Снимка
            </PhotoShotButton>
            <MenuTile
              icon={ZoomIn}
              label="Дръжка отблизо"
              title="Приближава камерата до дръжка на шкаф; пак: до следващата"
              onClick={() => {
                setMenu(null)
                roomStudio?.showPull()
              }}
            />
          </>
        )}
      </div>
    </div>
  )
}
