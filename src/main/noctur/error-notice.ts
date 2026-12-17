// Noctur: an error the window is not showing (closed to the tray, minimized, behind other windows,
// silent start) also goes to the system's notifications: a toast on Windows, Notification Center on
// macOS. It stays there until read, and a click opens the window, where the same error waits as a
// toast (pending-errors.ts).
import { Notification } from 'electron'
import type { PendingError } from './pending-errors'

// Windows drops the click handler of a notification that was garbage collected.
const live = new Set<Notification>()

/** Shows a system notification unless the window is showing the error; false when none was shown. */
export function noticeError(error: PendingError, seen: boolean, open: () => void): boolean {
  if (seen || !Notification.isSupported()) return false
  const notification = new Notification({ title: error.title, body: error.message })
  live.add(notification)
  const done = (): void => {
    live.delete(notification)
  }
  notification.on('click', () => {
    done()
    open()
  })
  notification.on('close', done)
  notification.show()
  return true
}
