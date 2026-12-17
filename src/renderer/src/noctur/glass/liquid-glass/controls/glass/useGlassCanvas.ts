'use client'

import { useCallback, useEffect, useLayoutEffect, useRef } from 'react'

import { getGlassRuntime, type GlassViewHandle, type GlassViewSpec, type GlassViewStats } from './runtime'

// Noctur: the renderer is imported directly, not loaded as its own chunk, and once it is up views are
// made at once. Through import() even a loaded renderer answers a frame or two later, so some switches
// would show empty for those frames when a page opens.
type Runtime = Awaited<ReturnType<typeof getGlassRuntime>>
let ready: Runtime | null = null
let runtimeReady: Promise<Runtime> | null = null
const whenReady = (): Promise<Runtime> => (runtimeReady ??= getGlassRuntime().then((r) => (ready = r)))

/**
 * Registers a canvas with the shared glass renderer. The spec is read fresh every
 * frame, so callers keep animation state in refs and simply return a new spec.
 */
export function useGlassCanvas(spec: GlassViewSpec) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const specRef = useRef(spec)
  specRef.current = spec
  const handle = useRef<GlassViewHandle | null>(null)

  // Noctur: a layout effect, so the view is made (and its first frame drawn) before the page is shown;
  // a passive effect can run after the browser has painted the page once.
  useLayoutEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    let disposed = false
    const made = ready ? ready.createView(canvas, () => specRef.current) : whenReady().then((r) => r.createView(canvas, () => specRef.current))
    made
      .then((view) => {
        if (disposed) view.dispose()
        else handle.current = view
      })
      .catch((error) => console.warn('Liquid glass renderer unavailable', error))
    return () => {
      disposed = true
      handle.current?.dispose()
      handle.current = null
    }
  }, [])

  // Any React render (new props, theme, size) repaints once.
  useEffect(() => {
    handle.current?.invalidate()
  })

  const invalidate = useCallback(() => handle.current?.invalidate(), [])
  /** Running totals of GPU passes for this canvas (zero until the renderer is up). */
  const stats = useCallback((): GlassViewStats => handle.current?.stats() ?? { renders: 0, ms: 0 }, [])
  return { canvasRef, invalidate, stats }
}
