/** Every function of a 3D picture's own controls first calls `wake`: the picture sleeps while nothing moves. */
export function wakeOnCall<T extends object>(api: T, wake: () => void): T {
  for (const key of Object.keys(api) as (keyof T)[]) {
    const value = api[key]
    if (typeof value === 'function') {
      api[key] = ((...args: unknown[]) => {
        wake()
        return (value as (...a: unknown[]) => unknown)(...args)
      }) as T[keyof T]
    }
  }
  return api
}
