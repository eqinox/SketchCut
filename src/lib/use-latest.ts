import { useLayoutEffect, useRef } from 'react'

/** Always holds the newest value: for listeners and timers that are set up once and must not see an old one. */
export function useLatest<T>(value: T) {
  const ref = useRef(value)
  useLayoutEffect(() => {
    ref.current = value
  })
  return ref
}
