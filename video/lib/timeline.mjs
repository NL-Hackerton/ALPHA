// Time mapping between the raw recording and the edited body of the demo video.

// wait.head and wait.tail override the two figures for one wait (0 removes it whole).
// A transaction wait keeps this many seconds of its start and end; the rest is removed.
export const WAIT_HEAD = 0.5;
export const WAIT_TAIL = 0.3;

/** Sorted, merged raw-time intervals that the edit removes. */
export function removedIntervals(timeline) {
  const spans = [];
  for (const cut of timeline.cuts ?? []) spans.push([cut.from, cut.to]);
  for (const wait of timeline.waits ?? []) {
    // A wait may keep a longer start (wait.head) so a progress display stays readable.
    const head = wait.head ?? WAIT_HEAD;
    const tail = wait.tail ?? WAIT_TAIL;
    if (wait.to - wait.from > head + tail + 0.2) {
      spans.push([wait.from + head, wait.to - tail]);
    }
  }
  spans.sort((a, b) => a[0] - b[0]);
  const merged = [];
  for (const span of spans) {
    const last = merged.at(-1);
    if (last && span[0] <= last[1]) last[1] = Math.max(last[1], span[1]);
    else merged.push([...span]);
  }
  return merged;
}

/** Raw time -> time inside the edited body (before any speed change). */
export function editedTime(removed, t) {
  let gone = 0;
  for (const [from, to] of removed) {
    if (t <= from) break;
    gone += Math.min(t, to) - from;
  }
  return t - gone;
}

/** Raw intervals that survive between two raw times. */
export function keptIntervals(removed, start, end) {
  const kept = [];
  let cursor = start;
  for (const [from, to] of removed) {
    if (to <= cursor) continue;
    if (from >= end) break;
    if (from > cursor) kept.push([cursor, from]);
    cursor = Math.max(cursor, to);
  }
  if (cursor < end) kept.push([cursor, end]);
  return kept;
}
