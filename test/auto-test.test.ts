// Delay tests the app starts by itself (Home's test after a core start, and again in every window
// that lightweight mode makes when the window is opened) start at most once every 10 seconds.
import { describe, expect, it } from 'vitest'
import { AUTO_TEST_GAP_MS, takeAutoTestSlot } from '../src/main/noctur/auto-test'

describe('automatic delay tests', () => {
  it('refuses a second automatic test within 10 seconds, then allows one', () => {
    const start = 1_000_000
    expect(takeAutoTestSlot(start)).toBe(true)
    // The window is closed and opened again 3 s later.
    expect(takeAutoTestSlot(start + 3000)).toBe(false)
    expect(takeAutoTestSlot(start + AUTO_TEST_GAP_MS)).toBe(true)
  })
})
