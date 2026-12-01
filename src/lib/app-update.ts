/** When this copy of the app was built. Shown so it is clear which version is running. */
export const BUILD_TIME: string = __APP_BUILD__

const UPDATING_KEY = 'sketchcut:updating-from'
/** Kept: board photos for the 3D view, so it still works offline. */
const KEEP_CACHES = new Set(['sketchcut-images'])

/** The build time as the phone shows dates, e.g. „01.12 14:32“. */
export function buildLabel(iso: string = BUILD_TIME): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  const two = (n: number) => String(n).padStart(2, '0')
  return `${two(date.getDate())}.${two(date.getMonth() + 1)} ${two(date.getHours())}:${two(date.getMinutes())}`
}

/**
 * Loads the newest version for sure: the app's offline copy (service worker and its caches) is
 * thrown away and the page is fetched again past every cache. Safari and the installed app on
 * the home screen otherwise keep showing the old version for a long time.
 */
export async function reloadNewestVersion(): Promise<void> {
  try {
    sessionStorage.setItem(UPDATING_KEY, BUILD_TIME)
  } catch {
    // Without it, only the note after the reload is missing.
  }
  try {
    if ('serviceWorker' in navigator) {
      const registrations = await navigator.serviceWorker.getRegistrations()
      await Promise.all(registrations.map((registration) => registration.unregister()))
    }
    if ('caches' in window) {
      const keys = await caches.keys()
      await Promise.all(keys.filter((key) => !KEEP_CACHES.has(key)).map((key) => caches.delete(key)))
    }
  } catch {
    // Reload anyway: the address below still goes past the browser's own cache.
  }
  const url = new URL(window.location.href)
  url.searchParams.set('v', Date.now().toString(36))
  window.location.replace(url.toString())
}

/**
 * Right after `reloadNewestVersion`: tidies the address and says whether a newer version came.
 * Returns null on an ordinary start.
 */
export function takeUpdateResult(): { updated: boolean; label: string } | null {
  const url = new URL(window.location.href)
  if (url.searchParams.has('v')) {
    url.searchParams.delete('v')
    window.history.replaceState(window.history.state, '', url.toString())
  }
  let before: string | null
  try {
    before = sessionStorage.getItem(UPDATING_KEY)
    sessionStorage.removeItem(UPDATING_KEY)
  } catch {
    return null
  }
  if (!before) return null
  return { updated: before !== BUILD_TIME, label: buildLabel() }
}

/**
 * Looks for a new version whenever the app comes back to the screen, and every half hour while
 * open. When one is found it takes over and the page reloads by itself.
 */
export function watchForUpdates(): void {
  if (!('serviceWorker' in navigator)) return
  // Only a change of version reloads, not the very first install of the offline copy.
  const hadController = !!navigator.serviceWorker.controller
  let reloading = false
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloading) return
    reloading = true
    window.location.reload()
  })
  const check = () => {
    navigator.serviceWorker
      .getRegistration()
      .then((registration) => registration?.update())
      .catch(() => {})
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') check()
  })
  window.setInterval(check, 30 * 60 * 1000)
}
