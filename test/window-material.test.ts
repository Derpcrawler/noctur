import { describe, expect, it } from 'vitest'
import { windowsMaterialAvailable } from '../src/main/noctur/window-material'

// Windows 10 and Windows 11 before 22H2 have no Acrylic. Reporting it there would make the page
// transparent with nothing behind it, so the desktop would show through the sidebar unblurred.
describe('windowsMaterialAvailable', () => {
  it('is false before Windows 11 22H2 and true from it', () => {
    expect(windowsMaterialAvailable('10.0.19045')).toBe(false)
    expect(windowsMaterialAvailable('10.0.22000')).toBe(false)
    expect(windowsMaterialAvailable('10.0.22621')).toBe(true)
    expect(windowsMaterialAvailable('10.0.26200')).toBe(true)
  })
})
