/**
 * How a door or a drawer shuts. Soft-closing hinges and slides: it moves as pushed until the damper
 * catches it near the end, then it goes on slowly and evenly and settles without a knock. Plain
 * ones: it speeds up to the end, knocks and bounces back twice, a little less each time.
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

/** Where the damper takes over: the last 20° of a door, the last 80 mm of a drawer. */
function catchPoint(c: Closing): number {
  return c.door ? Math.min(c.from, 20) : Math.min(c.from, 80 / Math.max(80, c.travel))
}

/** Seconds of the push before the damper (soft), or of the whole run (plain). */
function runTime(c: Closing): number {
  const share = c.door ? c.from / 110 : c.from
  if (c.soft) return c.from > catchPoint(c) ? 0.2 + 0.25 * share : 0
  return 0.25 + 0.2 * share
}

/** The slow part at the end, with the damper: long enough to see it. */
const SETTLE_S = 1.8
/** The bounces after a plain front knocks shut. */
const BOUNCE_S = 0.35

export function closingDuration(c: Closing): number {
  return runTime(c) + (c.soft ? SETTLE_S : BOUNCE_S)
}

export function closingValue(c: Closing): number {
  const run = runTime(c)
  if (c.soft) {
    const at = catchPoint(c)
    if (c.t < run) {
      // Pushed: it speeds up a little toward the damper.
      const p = c.t / run
      return c.from - (c.from - at) * p ** 1.5
    }
    // The damper: slow and almost even, then it stops gently at 0.
    const u = Math.min(1, (c.t - run) / SETTLE_S)
    return at * (1 - u) ** 1.4
  }
  if (c.t < run) {
    // Let go: faster and faster to the end.
    const p = c.t / run
    return c.from * (1 - p ** 2.2)
  }
  // The knock: back a little, in again, a smaller bounce, and still.
  const u = Math.min(1, (c.t - run) / BOUNCE_S)
  const amp = c.door ? Math.min(4, c.from * 0.12) : Math.min(10 / Math.max(80, c.travel), c.from * 0.08)
  return amp * Math.abs(Math.sin(2 * Math.PI * u)) * (1 - u) ** 2
}
