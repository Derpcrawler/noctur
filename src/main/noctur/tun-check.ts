// Noctur: whether the core has the TUN it was asked for. A TUN that cannot start does not stop the
// core: it logs "Start TUN listening error", sets its own tun.enable to false and keeps running, so
// the app would show Connected while traffic goes out directly. The controller reports that flag, so
// it is read after every core start and hot reload that has the TUN on. When it is off, the config is
// applied once more after a moment (an adapter or address of the previous core can still be in use);
// a TUN that is still off is turned off in the app too, with the core's reason.
//
// A controller that does not answer says nothing about the TUN, so nothing is turned off then.
import { ipcMain } from 'electron'
import { mainWindow, showError } from '..'
import { patchControledMihomoConfig } from '../config'
import { getRuntimeConfig } from '../core/factory'
import { mihomoConfig, putRuntimeConfig } from '../core/mihomoApi'
import { floatingWindow } from '../resolve/floatingWindow'
import { updateTrayIcon } from '../resolve/tray'
import { isShuttingDown } from '../sys/shutdown'
import { t } from '../utils/i18n'
import { noteConnection } from './connected-since'

/**
 * The core may not create a TUN (no root on macOS). The app has turned it off and shown why by the
 * time a start or reload fails with this, so callers do not report it again.
 */
export class TunPermissionError extends Error {}

/** Exported so tests can shorten it. */
export const TUN_CHECK = { retryMs: 2000 }

let latest = 0
let reason = ''

/** Keeps the core's reason for a TUN that did not start, for the message. */
export function readTunError(line: string): void {
  const found = /Start TUN listening error: (.*?)"?\s*$/.exec(line)
  if (found) reason = found[1]
}

/** Saves the TUN as off after the core could not start it, and tells everything that shows it. */
export async function turnTunOff(): Promise<void> {
  await patchControledMihomoConfig({ tun: { enable: false } })
  // The connected time ends with the TUN (connected-since.ts).
  await noteConnection()
  mainWindow?.webContents.send('controledMihomoConfigUpdated')
  floatingWindow?.webContents.send('controledMihomoConfigUpdated')
  ipcMain.emit('updateTrayMenu')
  await updateTrayIcon()
}

// The config the core was given has the TUN on and the core says it is off. Read anew each time:
// a Disconnect during the wait changes the config.
async function tunMissing(): Promise<boolean> {
  if (!(await getRuntimeConfig())?.tun?.enable) return false
  try {
    return (await mihomoConfig()).tun?.enable === false
  } catch {
    return false
  }
}

/**
 * Call when a core start or hot reload begins; run the returned check once the core has applied the
 * config. A check overtaken by a later start or reload ends without acting, since the later one has
 * its own.
 */
export function beginTunCheck(): () => Promise<void> {
  const mine = ++latest
  reason = ''
  const missing = async (): Promise<boolean> =>
    (await tunMissing()) && mine === latest && !isShuttingDown()

  return async () => {
    if (!(await missing())) return
    await new Promise((r) => setTimeout(r, TUN_CHECK.retryMs))
    if (!(await missing())) return
    // A failed call is not the answer; the core's state after it is.
    await putRuntimeConfig().catch(() => {})
    if (!(await missing())) return
    const detail = reason
    await turnTunOff()
    showError(t('tray.tunOffTitle'), [t('tray.tunOff'), detail].filter(Boolean).join('\n'))
  }
}
