// Noctur: when the connection came up, for Home's connected time. Connected means the TUN or System
// Proxy is on, as the window counts it. The time is kept here, not in the window, so a window made
// again (lightweight mode closes it) and every window show the same time.
//
// The state is read after a whole connection task (noctur/connection.ts), never between its steps,
// so a change of method while connected keeps the time. It is also read after each core start (at
// app start with the connection already on, the time comes from the first start that succeeds),
// after the core turns the TUN off itself, and after a config change from the window, since the TUN
// page can turn the TUN off.
import { getAppConfig, getControledMihomoConfig } from '../config'
import { mainWindow } from '..'

let since: number | null = null

/** When the connection came up, in milliseconds since the epoch; null while it is off. */
export function connectedSince(): number | null {
  return since
}

/** Reads whether the connection is on, records when it came up or clears it, and tells the window. */
export async function noteConnection(): Promise<void> {
  try {
    const { proxyMode = false } = await getAppConfig()
    const { tun } = await getControledMihomoConfig()
    const next = (tun?.enable ?? false) || proxyMode ? (since ?? Date.now()) : null
    if (next === since) return
    since = next
    mainWindow?.webContents.send('connectedSinceUpdated', since)
  } catch {
    // The next change reads the state again.
  }
}
