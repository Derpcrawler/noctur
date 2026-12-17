// Noctur: delay tests the app starts by itself (Home's test of every group after a core start, and
// again in each new window, which lightweight mode makes every time the window is opened) start at
// most once per AUTO_TEST_GAP_MS. The window asks here before it starts one, so the limit holds across
// windows. Tests a person starts (Test All, the test buttons on Proxy Groups, the menu bar menu's
// test, opening a group's menu on Home) do not ask and are never limited.

export const AUTO_TEST_GAP_MS = 10_000

// A monotonic clock, so a change of the system time neither blocks nor repeats a test.
let last = -Infinity

/** True when an automatic test may start now; it then counts as started. */
export function takeAutoTestSlot(now = performance.now()): boolean {
  if (now - last < AUTO_TEST_GAP_MS) return false
  last = now
  return true
}
