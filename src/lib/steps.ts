import { type SetStateAction, useEffect, useState } from 'react'
import { useLatest } from '@/lib/use-latest'

/** Something that is changed step by step, with the steps before and the ones taken back. */
export type Steps<T> = {
  now: T
  past: T[]
  future: T[]
  /** What the last step came from: more changes from the same are the same step. */
  by: object | null
  /** How many times it went back or forward. */
  turns: number
  /** What came with the change that was last taken back or brought again. */
  turned: T | null
}

const MOST_STEPS = 100

export function firstStep<T>(now: T): Steps<T> {
  return { now, past: [], future: [], by: null, turns: 0, turned: null }
}

/** The change comes on top; what was taken back before it is gone. One that changes nothing is no step. */
export function stepOn<T>(steps: Steps<T>, now: T, by: object): Steps<T> {
  if (Object.is(now, steps.now) || JSON.stringify(now) === JSON.stringify(steps.now)) return steps
  const past = steps.by === by ? steps.past : [...steps.past, steps.now].slice(-MOST_STEPS)
  return { ...steps, now, past, future: [], by }
}

export function stepBack<T>(steps: Steps<T>): Steps<T> {
  const { now, past, future, turns } = steps
  if (past.length === 0) return { ...steps, by: null }
  return { now: past.at(-1)!, past: past.slice(0, -1), future: [now, ...future], by: null, turns: turns + 1, turned: now }
}

export function stepAgain<T>(steps: Steps<T>): Steps<T> {
  const { now, past, future, turns } = steps
  if (future.length === 0) return { ...steps, by: null }
  return { now: future[0]!, past: [...past, now], future: future.slice(1), by: null, turns: turns + 1, turned: future[0]! }
}

/** Typing or dragging without a longer rest than this is one step. */
const REST_MS = 1200

let last: { event: Event | undefined; by: object; field: EventTarget | null; at: number } | null = null

/** What the person is doing now. One click may change many things, and a slider moves through many values: one step. */
function doing(): object {
  const event = window.event
  if (event && last?.event === event) return last.by
  const field = event?.type === 'input' ? event.target : null
  const at = Date.now()
  const same = field && last?.field === field && at - last.at < REST_MS
  last = { event, by: same ? last!.by : {}, field, at }
  return last.by
}

/** A number that is still being typed counts first: its field is left. */
function finishTyping() {
  if (document.activeElement instanceof HTMLInputElement) document.activeElement.blur()
}

/** State with undo. `change` is used like the setter of `useState`. */
export function useSteps<T>(start: () => T) {
  const [steps, setSteps] = useState(() => firstStep(start()))
  const [actions] = useState(() => ({
    change: (next: SetStateAction<T>) => {
      const by = doing()
      setSteps((all) => stepOn(all, typeof next === 'function' ? (next as (now: T) => T)(all.now) : next, by))
    },
    undo: () => {
      finishTyping()
      setSteps(stepBack)
    },
    redo: () => {
      finishTyping()
      setSteps(stepAgain)
    },
  }))
  return { steps, ...actions }
}

/** Ctrl+Z and Ctrl+Y (or Ctrl+Shift+Z) while a window is open, wherever in it the person is. */
export function useUndoKeys(open: boolean, { undo, redo }: { undo: () => void; redo: () => void }) {
  const onKey = useLatest((event: KeyboardEvent) => {
    // By the key's place, not its letter, so it also works with the Bulgarian keyboard on.
    const isY = event.code === 'KeyY'
    if (!(event.ctrlKey || event.metaKey) || event.altKey || !(isY || event.code === 'KeyZ')) return
    // A small window opened over this one has its own fields.
    if (document.querySelectorAll('[role="dialog"]').length > 1) return
    event.preventDefault()
    if (isY || event.shiftKey) redo()
    else undo()
  })
  useEffect(() => {
    if (!open) return
    const listen = (event: KeyboardEvent) => onKey.current(event)
    window.addEventListener('keydown', listen)
    return () => window.removeEventListener('keydown', listen)
  }, [open, onKey])
}
