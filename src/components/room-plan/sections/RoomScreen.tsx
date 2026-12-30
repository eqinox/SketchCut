import type { RoomModel } from '@/components/room-plan/logic/use-room-plan'
import { PickList } from '@/components/room-plan/parts/fields'
import { LivePlan } from '@/components/room-plan/sections/LivePlan'
import { OpeningEditor, OpeningList } from '@/components/room-plan/sections/OpeningEditor'
import { PieceSettings } from '@/components/room-plan/sections/PieceSettings'
import { RemoveDialog } from '@/components/room-plan/sections/RemoveDialog'
import { Room3d } from '@/components/room-plan/sections/Room3d'
import { RoomDrawings } from '@/components/room-plan/sections/RoomDrawings'
import { LightButtons, PenButtons, RoomFields } from '@/components/room-plan/sections/RoomFields'
import { FoldTitle } from '@/components/PhoneFold'
import { RoomLink } from '@/components/RoomLink'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { isLaid, sizeOfCabinet } from '@/components/room-plan/logic/pieces'
import { Hint } from '@/components/ui/texts'

/** The room among the other parts of the project: its settings, the plan, the client's link and the drawing. */
export function RoomScreen({ plan }: { plan: RoomModel }) {
  const { room, onChange, roomFold, drawingFold, setStudio, note, showPhoto, setShowPhoto } = plan
  return (
    <section className="rounded-lg border border-[var(--color-border)] bg-[var(--color-card)] p-4">
      <div className="flex flex-wrap items-center gap-3">
        <FoldTitle fold={roomFold}>Стая</FoldTitle>
        <Button type="button" onClick={() => setStudio(true)}>
          Проектиране на цял екран
        </Button>
      </div>
      <div className={roomFold.body}>
        <p className="mt-1 text-sm text-[var(--color-muted-foreground)]">
          Светлият размер. Натисни Прозорец, Врата или Ниша и дръпни по стената от къде до къде да е. Готовия отвор се хваща и се носи на друга стена. Изтрий го с бутона до името. Хвани мебела и го плъзни с мишката или с пръст. Ако частта, която опира в стената, се събира в нишата, бутни го. По-плитък шкаф отпред не пречи на по-дълбокия зад него. Оранжевата стрелка сочи челото — там са вратите. Избери мебела и натисни «Завърти», за да я обърнеш. 3D стаята гледа както този план: дясното е вдясно. Отдолу е чертежът: изглед отгоре и отпред, с вериги, които събират размера.
        </p>
        <div className="mt-3 flex flex-wrap items-end gap-3">
          <RoomFields plan={plan} />
        </div>
        <div className="mt-3 flex flex-wrap items-end gap-2">
          <ProjectCabinet plan={plan} />
          <PenButtons plan={plan} />
        </div>
        {note && <p className="mt-2 text-sm text-[var(--color-destructive)]">{note}</p>}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => setShowPhoto((on) => !on)}>
            {showPhoto ? 'Скрий 3D' : 'Покажи 3D'}
          </Button>
          {showPhoto && <LightButtons plan={plan} />}
          <Hint>
            Планът и 3D са едно и също: избереш ли шкаф на едното, светва и на другото.
          </Hint>
        </div>
        <div className={`mt-2 grid items-start gap-3 ${showPhoto ? 'xl:grid-cols-2' : ''}`}>
          <LivePlan plan={plan} fill={false} />
          {showPhoto && <Room3d plan={plan} heightClass="h-[min(70vh,640px)]" bare={false} />}
        </div>
        <PieceSettings plan={plan} />
        <OpeningList plan={plan} />
        <OpeningEditor plan={plan} />
        <RemoveDialog plan={plan} />
        <div className="mt-6">
          <RoomLink
            room={room}
            cabinets={plan.cabinets}
            finishes={plan.finishes}
            userId={plan.userId}
            projectId={plan.projectId}
            replies={plan.clientReplies}
            pricing={plan.pricing}
            onWorkDaysChange={plan.onWorkDaysChange}
            onApplyChoices={plan.onApplyClientChoices}
            onShowVariant={plan.onShowVariant}
            onVariantsChange={(variants) => onChange({ ...room, variants })}
          />
        </div>
      </div>
      <FoldTitle fold={drawingFold} as="h3" className="mt-6 text-base font-semibold">
        Чертеж
      </FoldTitle>
      <div className={drawingFold.body}>
        <p className="mt-1 text-sm text-[var(--color-muted-foreground)]">
          Размери в мм. Веригата по всяка страна събира светлия размер. Отпред е долната страна на изгледа отгоре.
        </p>
        <RoomDrawings plan={plan} />
      </div>
    </section>
  )
}

/** A cabinet of the project, to stand it in the room. */
function ProjectCabinet({ plan }: { plan: RoomModel }) {
  const { cabinets, pick, setPick, addPiece } = plan
  const choices = cabinets.filter((cabinet) => sizeOfCabinet(cabinet, cabinets) && !isLaid(cabinet.typeId))
  return (
    <>
      <div className="min-w-[16rem] flex-1">
        <Label htmlFor="room-cabinet">Мебел от проекта</Label>
        <PickList id="room-cabinet" aria-label="Мебел от проекта" value={pick} onChange={(event) => setPick(event.target.value)}>
          <option value="">Избери шкаф</option>
          {choices.map((cabinet, index) => (
            <option key={cabinet.id} value={cabinet.id}>
              Ш{index + 1} · {cabinet.name}
            </option>
          ))}
        </PickList>
      </div>
      <Button type="button" onClick={addPiece} disabled={!pick}>
        Сложи в стаята
      </Button>
    </>
  )
}
