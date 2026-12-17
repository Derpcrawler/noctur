// The router imports the Core settings page, so code at the page's module level runs on every
// window load, also on each return from lightweight mode. The system core search runs shell
// commands (`which`, `brew --prefix`, `where`) and must not start until the system core is chosen.
import { expect, it, vi } from 'vitest'

const invoke = vi.fn(async () => undefined)
// The preload's bridge: every call goes through invoke, every listener is a no-op.
vi.stubGlobal('window', {
  api: { platform: 'darwin' },
  electron: { ipcRenderer: { invoke, on: vi.fn(), removeListener: vi.fn(), send: vi.fn() } }
})

it('does not search for a system core when the window loads', async () => {
  await import('../src/renderer/src/pages/mihomo')
  expect(invoke.mock.calls.map((call) => call[0])).not.toContain('findSystemMihomo')
})
