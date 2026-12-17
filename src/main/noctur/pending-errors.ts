// Noctur: an error raised while the window is still loading (the first core start runs then) waits
// here until the window asks for it; a page that is not listening yet drops messages sent to it.
// An error raised while the window is not in front (silent start, closed to the tray, minimized,
// behind other windows) waits too, until the window has focus: a toast there is gone before anyone
// looks. Such an error also goes to the system's notifications (error-notice.ts).
import type { BrowserWindow, WebContents } from 'electron'

export interface PendingError {
  title: string
  message: string
  supportUrl?: string
}

let listening = false
const pending: PendingError[] = []

/** Whether the window is in front of the user, so that a toast in it is read. */
export function windowSeen(
  window: Pick<BrowserWindow, 'isVisible' | 'isMinimized' | 'isFocused'>
): boolean {
  return window.isVisible() && !window.isMinimized() && window.isFocused()
}

/** Sends the error to the window if it listens and is seen, otherwise keeps it. */
export function deliverError(
  error: PendingError,
  send: (error: PendingError) => void,
  seen: boolean
): void {
  if (listening && seen) send(error)
  else pending.push(error)
}

/** Called by the window once it listens for errors: hands over the kept ones if it is seen. */
export function takePendingErrors(seen: boolean): PendingError[] {
  listening = true
  return seen ? pending.splice(0) : []
}

/** Called when the window comes to the front: sends the kept errors to a page that listens. */
export function sendPendingErrors(send: (error: PendingError) => void): void {
  if (!listening) return
  for (const error of pending.splice(0)) send(error)
}

/**
 * A new window's page, and each page it loads later (a reload), has to ask before errors are sent to
 * it. Moving between the app's own pages stays in the same document, which keeps listening;
 * did-start-loading fires for that too, so it cannot be used here.
 */
export function watchWindowLoads(webContents: Pick<WebContents, 'on'>): void {
  listening = false
  webContents.on('did-start-navigation', (details) => {
    if (details.isMainFrame && !details.isSameDocument) listening = false
  })
}
