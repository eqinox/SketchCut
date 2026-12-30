import type { RoomModel } from '@/components/room-plan/logic/use-room-plan'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'

/** Off the room only, or out of the project too. */
export function RemoveDialog({ plan }: { plan: RoomModel }) {
  const { asking, setConfirmRemove, removeFromRoom, removeEverywhere } = plan
  const spots = asking?.otherSpots ?? 0
  return (
    <Dialog open={!!asking} onOpenChange={(open) => !open && setConfirmRemove(null)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Изтриване на «{asking?.name ?? 'шкаф'}»</DialogTitle>
          <DialogDescription>
            Да го махна само от стаята, или и от списъка с шкафове? Ако го махнеш и от списъка, излиза и от разкроя и от цената.
            {spots > 0 && ` Същият шкаф стои още на ${spots} ${spots === 1 ? 'място' : 'места'} в стаята — при триене от списъка и те изчезват.`}
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => setConfirmRemove(null)}>
            Отказ
          </Button>
          <Button type="button" variant="outline" onClick={() => asking && removeFromRoom(asking.pieceId)}>
            Само от стаята
          </Button>
          <Button type="button" variant="destructive" onClick={() => asking && removeEverywhere(asking.pieceId)}>
            И от списъка
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
