// Noctur: the time limit of a delay test, shared by the main process (which sends it to the core) and
// the window (the delay test settings and the end of a test on Home).
//
// The app's HTTP client to the core gives up after CORE_CLIENT_TIMEOUT_MS. A longer limit would end
// every slow test with the app's own error before the core could answer, so the limit sent to the
// core stays a second below it. mihomo also reads a single server's limit as a 16-bit number and
// refuses one above 32767 ms, which this keeps clear of too.

/** How long the app's HTTP client waits for an answer from the core. */
export const CORE_CLIENT_TIMEOUT_MS = 15000
/** The longest delay test limit the app sends to the core. */
export const DELAY_TEST_TIMEOUT_MAX = CORE_CLIENT_TIMEOUT_MS - 1000
/** The limit when the setting is empty. */
export const DELAY_TEST_TIMEOUT_DEFAULT = 5000

/** The limit sent to the core for a `delayTestTimeout` setting. */
export function delayTestTimeout(setting: number | undefined): number {
  if (typeof setting !== 'number' || !Number.isFinite(setting) || setting <= 0) {
    return DELAY_TEST_TIMEOUT_DEFAULT
  }
  return Math.min(Math.round(setting), DELAY_TEST_TIMEOUT_MAX)
}
