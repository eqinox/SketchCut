/**
 * How a door or a drawer shuts. Soft-closing hinges and slides: it moves as pushed until the damper
 * catches it near the end, then slows down and settles without a knock. Plain ones: it speeds up
 * to the end, knocks and gives a small bounce back.
 */
export type Closing = {
  /** Where it started: degrees for a door, the open share (0 to 1) for a drawer. */
  from: number
  /** Seconds since it started to shut. */
  t: number
  soft: boolean
  door: boolean
  /** How far a drawer slides out, mm (a door: unused). */
  travel: number
}

/** Where the damper takes over: the last 12° of a door, the last 40 mm of a drawer. */
function catchPoint(c: Closing): number {
  return c.door ? Math.min(c.from, 12) : Math.min(c.from, 40 / Math.max(40, c.travel))
}

/** Seconds of the push before the damper (soft), or of the whole run (plain). */
function runTime(c: Closing): number {
  const share = c.door ? c.from / 110 : c.from
  if (c.soft) return c.from > catchPoint(c) ? 0.15 + 0.3 * share : 0
  return 0.22 + 0.28 * share
}

/** The slow part at the end, with the damper. */
const SETTLE_S = 0.9
/** The small bounce after a plain front knocks shut. */
const BOUNCE_S = 0.2

export function closingDuration(c: Closing): number {
  return runTime(c) + (c.soft ? SETTLE_S : BOUNCE_S)
}

export function closingValue(c: Closing): number {
  const run = runTime(c)
  if (c.soft) {
    const at = catchPoint(c)
    if (c.t < run) {
      // Pushed: speeds up a little toward the damper.
      const p = c.t / run
      return c.from - (c.from - at) * (p * p)
    }
    // The damper: quick at first, slower and slower, and it settles at 0.
    const u = Math.min(1, (c.t - run) / SETTLE_S)
    return at * (1 - u) ** 4
  }
  if (c.t < run) {
    const p = c.t / run
    return c.from * (1 - p * p)
  }
  // The knock: a little back, and in again.
  const u = Math.min(1, (c.t - run) / BOUNCE_S)
  const amp = c.door ? Math.min(2.5, c.from * 0.08) : Math.min(5 / Math.max(40, c.travel), c.from * 0.05)
  return amp * Math.sin(Math.PI * u) * (1 - u)
}
