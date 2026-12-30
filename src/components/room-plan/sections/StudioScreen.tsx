import { X } from 'lucide-react'
import type { RoomModel } from '@/components/room-plan/logic/use-room-plan'
import { LivePlan } from '@/components/room-plan/sections/LivePlan'
import { RemoveDialog } from '@/components/room-plan/sections/RemoveDialog'
import { Room3d } from '@/components/room-plan/sections/Room3d'
import { StudioBar } from '@/components/room-plan/sections/StudioBar'
import { StudioMenu } from '@/components/room-plan/sections/StudioMenu'
import { StudioPanel } from '@/components/room-plan/sections/StudioPanel'
import { CabinetStrip } from '@/components/CabinetStrip'
import { Button } from '@/components/ui/button'

/** „Проектиране на цял екран“: the room takes the screen, and everything else opens over it. */
export function StudioScreen({ plan }: { plan: RoomModel }) {
  const { showPlan, show3d, setView } = plan
  return (
    <div
      className="fixed inset-0 z-40 flex flex-col pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] bg-[var(--color-background)] text-[var(--color-foreground)]"
      role="region"
      aria-label="Проектиране"
    >
      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
          <main className={`grid min-h-0 min-w-0 flex-1 gap-1 p-1 ${showPlan && show3d ? 'grid-rows-2 md:grid-cols-2 md:grid-rows-1' : 'grid-cols-1'}`}>
            {showPlan && (
              <div className="relative min-h-0">
                <LivePlan plan={plan} fill />
                {show3d && (
                  <button
                    type="button"
                    className="absolute top-2 right-2 z-10 flex items-center gap-1 rounded-md border border-neutral-300 bg-white px-2 py-1.5 text-sm font-medium text-neutral-900 shadow hover:bg-neutral-100"
                    title="Само 3D. Планът се връща от „Изглед“."
                    onClick={() => setView('3d')}
                  >
                    <X className="h-4 w-4" />
                    Скрий плана
                  </button>
                )}
              </div>
            )}
            {show3d && (
              <div className="min-h-0">
                <Room3d plan={plan} heightClass="h-full" bare />
              </div>
            )}
          </main>
          <StudioNote plan={plan} />
          <ReadyStrip plan={plan} />
          <StudioMenu plan={plan} />
        </div>
        <StudioPanel plan={plan} />
      </div>
      <StudioBar plan={plan} />
      <RemoveDialog plan={plan} />
    </div>
  )
}

function StudioNote({ plan: { note, setNote } }: { plan: RoomModel }) {
  if (!note) return null
  return (
    <div
      role="status"
      className="absolute inset-x-3 top-16 z-20 mx-auto flex max-w-md items-start gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-card)] px-3 py-2 text-sm shadow-lg"
    >
      <p className="min-w-0 flex-1">{note}</p>
      <button type="button" className="-m-1 rounded p-1 hover:bg-[var(--color-muted)]" aria-label="Скрий съобщението" onClick={() => setNote('')}>
        <X className="h-5 w-5" />
      </button>
    </div>
  )
}

/** The cabinets to drag into the room, under the picture. */
function ReadyStrip({ plan }: { plan: RoomModel }) {
  const { stripOpen, setStripOpen, stripItems, stripGroup, setStripGroup, cabinets, finishes, setGhost, roomPoint, spotFor, putFromStrip, openKitchen, layWorktops } = plan
  if (!stripOpen) return null
  const [action, onAction] = stripGroup === 'Горни' ? (['Еднакви врати', () => openKitchen('even')] as const) : (['Сложи плот', layWorktops] as const)
  return (
    <CabinetStrip
      items={stripItems}
      group={stripGroup}
      onGroup={setStripGroup}
      cabinets={cabinets}
      finishes={finishes}
      onClose={() => setStripOpen(false)}
      onTap={(item) => putFromStrip(item, null)}
      onDragOver={(item, at) => {
        const point = at && roomPoint(at)
        const spot = point && spotFor(item, point)
        setGhost(spot ? { x: spot.x, y: spot.y, w: spot.w, d: spot.d } : null)
      }}
      onDrop={(item, at) => {
        const point = roomPoint(at)
        if (point) putFromStrip(item, point)
      }}
      actions={
        <Button type="button" size="sm" variant="outline" onClick={onAction}>
          {action}
        </Button>
      }
    />
  )
}
