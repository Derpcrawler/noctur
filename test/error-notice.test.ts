// An error the window is not showing (closed to the tray, behind other windows, silent start) also
// goes to the system's notifications, where it stays until read; a click on it opens the window.
// Without it, "TUN Did Not Start" on a closed window reached no one.
import { Notification } from 'electron'
import { describe, expect, it, vi } from 'vitest'
import { noticeError } from '../src/main/noctur/error-notice'

describe('system notification for errors', () => {
  it('notifies when the window is not showing the error, and a click opens the window', () => {
    const shown: Array<{ options: { title?: string }; handlers: Record<string, () => void> }> = []
    vi.spyOn(Notification.prototype, 'show').mockImplementation(function (this: never) {
      shown.push(this)
    })
    const open = vi.fn()
    noticeError({ title: 'TUN Did Not Start', message: 'reason' }, false, open)
    expect(shown.map((n) => n.options.title)).toEqual(['TUN Did Not Start'])
    shown[0].handlers.click()
    expect(open).toHaveBeenCalledTimes(1)
    // In front of the user the toast is enough.
    noticeError({ title: 'seen', message: '' }, true, open)
    expect(shown).toHaveLength(1)
  })
})
