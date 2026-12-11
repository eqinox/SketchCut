import { Loader2 } from 'lucide-react'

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
