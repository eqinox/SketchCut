import { useEffect, useState, type ReactNode } from 'react'
import { Camera, Download, Share2, X } from 'lucide-react'
import type { RoomStudio } from '@/lib/view3d/room-photo'

type Shot = { state: 'working'; done: number } | { state: 'ready'; url: string; blob: Blob } | { state: 'failed' }

/**
 * „Снимка“: a still photo of what the 3D room shows now, with soft shadows and smooth edges.
 * It is shown full screen, to save on the device or send to the client.
 */
export function PhotoShotButton({
  getStudio,
  className,
  children,
}: {
  getStudio: () => RoomStudio | null
  className?: string
  /** The button's look; the camera icon and „Снимка“ when missing. */
  children?: ReactNode
}) {
  const [shot, setShot] = useState<Shot | null>(null)
  const url = shot?.state === 'ready' ? shot.url : null
  useEffect(() => {
    if (!url) return
    return () => URL.revokeObjectURL(url)
  }, [url])

  const take = async () => {
    const studio = getStudio()
    if (!studio || shot?.state === 'working') return
    setShot({ state: 'working', done: 0 })
    const blob = await studio.photo((done) => setShot({ state: 'working', done }))
    setShot(blob ? { state: 'ready', blob, url: URL.createObjectURL(blob) } : { state: 'failed' })
  }

  const name = `snimka-${new Date().toISOString().slice(0, 10)}.jpg`
  const file = shot?.state === 'ready' ? new File([shot.blob], name, { type: 'image/jpeg' }) : null
  const canShare = !!file && typeof navigator !== 'undefined' && !!navigator.canShare?.({ files: [file] })

  return (
    <>
      <button
        type="button"
        className={className}
        title="Снимка на това, което се вижда: меки сенки и гладки ръбове. Отнема няколко секунди."
        onClick={() => void take()}
        disabled={shot?.state === 'working'}
      >
        {children ?? (
          <>
            <Camera className="h-4 w-4" />
            Снимка
          </>
        )}
      </button>
      {shot && (
        <div
          className="fixed inset-0 z-[60] flex flex-col items-center justify-center gap-3 bg-black/85 p-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))] text-white"
          role="dialog"
          aria-label="Снимка"
        >
          {shot.state === 'working' && (
            <div className="flex w-64 flex-col items-center gap-2 text-sm">
              <span>Правя снимката… {Math.round(shot.done * 100)}%</span>
              <div className="h-2 w-full overflow-hidden rounded-full bg-white/20">
                <div className="h-full bg-white" style={{ width: `${Math.round(shot.done * 100)}%` }} />
              </div>
              <span className="text-xs text-white/70">Не мърдай картината, докато свърши.</span>
            </div>
          )}
          {shot.state === 'failed' && (
            <>
              <p className="text-sm">Снимката не стана. Пробвай с „Графика: Лека“.</p>
              <button type="button" className="rounded-md bg-white px-3 py-1.5 text-sm text-neutral-900" onClick={() => setShot(null)}>
                Затвори
              </button>
            </>
          )}
          {shot.state === 'ready' && (
            <>
              <img src={shot.url} alt="Снимка на стаята" className="max-h-[80vh] max-w-full rounded-md object-contain shadow-2xl" />
              <div className="flex flex-wrap justify-center gap-2">
                <a
                  href={shot.url}
                  download={name}
                  className="flex items-center gap-1.5 rounded-md bg-white px-3 py-1.5 text-sm text-neutral-900"
                >
                  <Download className="h-4 w-4" />
                  Запази
                </a>
                {canShare && file && (
                  <button
                    type="button"
                    className="flex items-center gap-1.5 rounded-md bg-white px-3 py-1.5 text-sm text-neutral-900"
                    onClick={() => void navigator.share({ files: [file], title: 'Снимка' }).catch(() => {})}
                  >
                    <Share2 className="h-4 w-4" />
                    Изпрати
                  </button>
                )}
                <button
                  type="button"
                  className="flex items-center gap-1.5 rounded-md border border-white/60 px-3 py-1.5 text-sm"
                  onClick={() => setShot(null)}
                >
                  <X className="h-4 w-4" />
                  Затвори
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </>
  )
}
