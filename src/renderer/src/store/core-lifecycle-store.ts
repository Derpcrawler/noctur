import { create } from 'zustand'

// Noctur: `run` is the number the main process gives each core start. The first start is announced
// twice (by startCore and by the startup code, for a window that loaded late), so listeners run only
// when the number changes. A window made after the core started (lightweight mode closes the old
// one) asks for the current number when it attaches, so its first restart is a change from a run it
// knows; a window that loads before the first start gets 0 and keeps waiting for the event.
interface CoreLifecycleStore {
  run: number
}

export const useCoreLifecycleStore = create<CoreLifecycleStore>(() => ({
  run: 0
}))

export const subscribeCoreStarted = (callback: () => void): (() => void) =>
  useCoreLifecycleStore.subscribe((state, previous) => {
    if (state.run !== previous.run) callback()
  })

let attached = false
let ipcListener: ((_event: unknown, run: number) => void) | null = null

export const attachCoreLifecycleStore = (): (() => void) => {
  if (attached) {
    return () => {
      /* already attached, noop detach */
    }
  }
  attached = true

  ipcListener = (_event, run): void => {
    useCoreLifecycleStore.setState({ run })
  }
  window.electron.ipcRenderer.on('core-started', ipcListener)
  Promise.resolve(window.electron.ipcRenderer.invoke('coreRun')).then(
    (run: unknown) => {
      if (typeof run === 'number' && run > useCoreLifecycleStore.getState().run) {
        useCoreLifecycleStore.setState({ run })
      }
    },
    () => {}
  )

  return (): void => {
    if (!attached) return
    attached = false
    if (ipcListener) {
      window.electron.ipcRenderer.removeListener('core-started', ipcListener)
      ipcListener = null
    }
  }
}
