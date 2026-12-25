import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { ArrowLeft, ChevronRight, TriangleAlert, X } from 'lucide-react'
import { SheetBar } from '@/components/ui/sheet-bar'
import { knockNotes, stopText, type Knock } from '@/lib/knocks'
import type { RoomStudio } from '@/lib/view3d/room-photo'

/**
 * What the 3D room has to say, over the picture: which doors and drawers will run into something
 * (a tap on a line shows it), what just stopped a front, and the way back from a handle.
 */
export function RoomNotices({ studio, nameOf, fillHint = false }: { studio: RoomStudio; nameOf: (pieceId: string) => string; /** The cabinets can be changed here: say what helps. */ fillHint?: boolean }) {
  const [knocks, setKnocks] = useState<Knock[]>(() => studio.knocks())
  const [open, setOpen] = useState(false)
  const [stop, setStop] = useState('')
  const timer = useRef(0)
  const nameRef = useRef(nameOf)
  useEffect(() => {
    nameRef.current = nameOf
  }, [nameOf])
  useEffect(() => {
    const offKnocks = studio.onKnocks(setKnocks)
    const offStopped = studio.onStopped((front, what) => {
      setStop(stopText(front, what, nameRef.current))
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => setStop(''), 4500)
    })
    return () => {
      offKnocks()
      offStopped()
      window.clearTimeout(timer.current)
    }
  }, [studio])
  const atPull = useSyncExternalStore(studio.subscribe, studio.atPull)
  const notes = useMemo(() => knockNotes(knocks, nameOf), [knocks, nameOf])

  return (
    <div className="pointer-events-none flex flex-col items-start gap-1.5 text-neutral-900">
      {atPull && (
        <div className="pointer-events-auto flex gap-1 rounded-xl bg-black/65 p-1 text-sm text-white shadow-lg">
          <button type="button" className="flex items-center gap-1 rounded-lg px-2.5 py-1.5 hover:bg-white/15" onClick={() => studio.leavePull()}>
            <ArrowLeft className="h-4 w-4" />
            Назад
          </button>
          <button type="button" className="flex items-center gap-1 rounded-lg px-2.5 py-1.5 hover:bg-white/15" onClick={() => studio.showPull()}>
            Следваща дръжка
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}
      {notes.length > 0 && (!open || atPull) && (
        <button
          type="button"
          className="pointer-events-auto flex items-center gap-1.5 rounded-xl bg-amber-400 px-3 py-2 text-sm font-semibold text-neutral-950 shadow-lg hover:bg-amber-300"
          onClick={() => {
            if (atPull) studio.leavePull()
            setOpen(true)
          }}
        >
          <TriangleAlert className="h-4 w-4" />
          Ще се удари: {notes.length}
        </button>
      )}
      {notes.length > 0 && open && !atPull && (
        <div data-sheet className="pointer-events-auto max-h-[45vh] w-[min(21rem,calc(100vw-1rem))] overflow-y-auto rounded-xl bg-white px-3 pb-3 shadow-2xl">
          <SheetBar className="-mx-3 bg-white px-3 pt-2 pb-1" lineClassName="md:hidden" onClose={() => setOpen(false)}>
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold">Ще се удари при отваряне</h2>
              <button type="button" className="-mr-1.5 rounded p-2 hover:bg-neutral-100" aria-label="Затвори" onClick={() => setOpen(false)}>
                <X className="h-5 w-5" />
              </button>
            </div>
          </SheetBar>
          <ul className="flex flex-col gap-1.5">
            {notes.map((note) => (
              <li key={note.key}>
                <button
                  type="button"
                  className="w-full rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-2 text-left text-sm hover:bg-amber-100"
                  onClick={() => {
                    setOpen(false)
                    studio.showFronts(note.ids)
                  }}
                >
                  <span className="block font-medium">{note.text}</span>
                  <span className="block text-xs text-neutral-700">{note.detail}</span>
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-neutral-500">Натисни ред, за да го видиш в 3D.</p>
          {fillHint && notes.some((note) => note.atWall) && (
            <p className="mt-1 text-xs text-neutral-700">За врата, която опира в стената или в перваза: избери шкафа → „Размери“ → „Парче до стената“.</p>
          )}
        </div>
      )}
      {stop && (
        <p role="status" className="rounded-lg bg-black/75 px-3 py-1.5 text-sm text-white shadow-lg">
          {stop}
        </p>
      )}
    </div>
  )
}
