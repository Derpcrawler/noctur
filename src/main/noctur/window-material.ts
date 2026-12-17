import type { BrowserWindowConstructorOptions } from 'electron'
import { release } from 'os'

// Noctur: every main window is created with the system's material (the desktop and windows behind
// it, blurred) and a clear base color. The page paints its own opaque background over the whole
// window.
//
// macOS: the sidebar material. It is never added to an open window: in Electron 44, a window that
// gets it after creation stops clearing the page's transparent areas, so the sidebar keeps showing
// old frames of the page wherever the page does not redraw. It stays active when the window is not
// in front (visualEffectState 'active'): by default macOS turns it flat grey on an inactive window,
// and the glass should look the same whether or not the window has focus.
//
// Windows: Acrylic, which blurs what is behind the window as the macOS sidebar does (Mica only
// takes the wallpaper's color). Windows 11 22H2 (build 22621) and later have it; older versions
// draw nothing, so the page stays opaque there. Windows turns it flat grey while another window is in
// front.

// Windows 11 22H2 or later, from os.release() ("10.0.22621").
export function windowsMaterialAvailable(osRelease: string): boolean {
  const [major, , build] = osRelease.split('.').map(Number)
  return major >= 10 && build >= 22621
}

export const materialSupported =
  process.platform === 'darwin' ||
  (process.platform === 'win32' && windowsMaterialAvailable(release()))

// Options for the main window: the material where there is one, nothing elsewhere.
export function materialOptions(): Partial<BrowserWindowConstructorOptions> {
  if (!materialSupported) return {}
  return process.platform === 'darwin'
    ? { vibrancy: 'sidebar', visualEffectState: 'active', backgroundColor: '#00000000' }
    : { backgroundMaterial: 'acrylic', backgroundColor: '#00000000' }
}
