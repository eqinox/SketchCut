import { Loader2 } from 'lucide-react'

/** Over a picture that stays: something in it is being made anew (the boards of the new colour pulse). */
export function Refreshing3D({ show }: { show: boolean }) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-hidden={!show}
      className={`pointer-events-none absolute top-14 left-1/2 z-10 flex -translate-x-1/2 items-center gap-2 rounded-full bg-neutral-900/85 px-3 py-1.5 text-sm whitespace-nowrap text-white shadow transition-opacity ${
        // Only when it takes a moment: a colour that is ready at once shows no sign.
        show ? 'opacity-100 delay-150 duration-150' : 'opacity-0 duration-200'
      }`}
    >
      <Loader2 className="h-4 w-4 animate-spin" />
      {show ? 'Опреснява…' : ''}
    </div>
  )
}

/**
 * Covers the whole 3D picture while its cabinets, decors and pictures are still coming, so a half
 * drawn room is never seen. When all is there the cover fades and the finished picture shows.
 */
export function Loading3D({ show, label = 'Зарежда 3D…' }: { show: boolean; label?: string }) {
  return (
    <div
      className={`absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 rounded-[inherit] bg-[#dfe3e7] text-neutral-700 transition-[opacity,visibility] ${
        // Up at once; gone with a moment's wait and a fade, so the picture is drawn with what just arrived.
        show ? 'visible opacity-100 duration-0' : 'invisible opacity-0 duration-300 delay-200'
      }`}
      role="status"
      aria-live="polite"
      aria-hidden={!show}
    >
      {show && (
        <>
          <Loader2 className="h-10 w-10 animate-spin text-neutral-500" />
          <span className="text-base font-medium">{label}</span>
          <span className="max-w-[80%] text-center text-xs text-neutral-500">
            Слагам шкафовете, декорите и светлината. Картината ще се покаже цялата, щом е готова.
          </span>
        </>
      )}
    </div>
  )
}
