import { useSyncExternalStore } from 'react'
import { DefaultLoadingManager } from 'three'

/**
 * Whether the 3D pictures are still fetching pictures (board decors, floor, walls). Every
 * TextureLoader without its own manager reports to three.js's default one.
 */
let busy = false
const listeners = new Set<() => void>()
const set = (next: boolean) => {
  if (busy === next) return
  busy = next
  listeners.forEach((listener) => listener())
}
DefaultLoadingManager.onStart = () => set(true)
DefaultLoadingManager.onLoad = () => set(false)
DefaultLoadingManager.onError = () => {
  // One missing picture does not keep the sign up for ever: the rest goes on loading.
}
DefaultLoadingManager.onProgress = (_url, loaded, total) => set(loaded < total)

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useTexturesLoading(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => busy,
    () => false,
  )
}
