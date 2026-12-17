// An error raised while the window is still loading, such as a failed first core start, is kept
// until the window asks for it instead of being sent into a page that drops it; a reloading page
// has to ask again, and moving to another page of the app does not stop errors from being sent.
import { EventEmitter } from 'events'
import { describe, expect, it } from 'vitest'
import {
  deliverError,
  sendPendingErrors,
  takePendingErrors,
  watchWindowLoads
} from '../src/main/noctur/pending-errors'

describe('errors before the window listens', () => {
  it('keeps an error raised while the window loads until the window asks for it', () => {
    const sent: string[] = []
    const send = (e: { title: string }): void => {
      sent.push(e.title)
    }
    const page = new EventEmitter()
    watchWindowLoads(page as never)
    deliverError({ title: 'Core not found', message: '' }, send, true)
    expect(sent).toEqual([])
    expect(takePendingErrors(true).map((e) => e.title)).toEqual(['Core not found'])
    deliverError({ title: 'later', message: '' }, send, true)
    expect(sent).toEqual(['later'])
    // Electron's events for a move from Home to Settings.
    page.emit('did-start-loading')
    page.emit('did-start-navigation', { isMainFrame: true, isSameDocument: true })
    deliverError({ title: 'on another page', message: '' }, send, true)
    expect(sent).toEqual(['later', 'on another page'])
    page.emit('did-start-navigation', { isMainFrame: true, isSameDocument: false })
    deliverError({ title: 'during a reload', message: '' }, send, true)
    expect(sent).toEqual(['later', 'on another page'])
  })
})

// With silent start, or after the window is closed to the tray, the page listens in a hidden window:
// a toast sent there is gone before anyone opens the window ("TUN Did Not Start" on Windows).
describe('errors while the window is hidden', () => {
  it('keeps them until the window is shown', () => {
    const sent: string[] = []
    const send = (e: { title: string }): void => {
      sent.push(e.title)
    }
    takePendingErrors(true) // what the test above left
    watchWindowLoads(new EventEmitter() as never)
    // The page mounts while the window is hidden.
    expect(takePendingErrors(false)).toEqual([])
    deliverError({ title: 'TUN Did Not Start', message: '' }, send, false)
    expect(sent).toEqual([])
    sendPendingErrors(send)
    expect(sent).toEqual(['TUN Did Not Start'])
    sendPendingErrors(send)
    expect(sent).toEqual(['TUN Did Not Start'])
  })
})
