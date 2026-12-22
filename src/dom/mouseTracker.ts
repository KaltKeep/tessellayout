export interface MouseTrackerState {
  x: number
  y: number
  elementX: number
  elementY: number
  elementWidth: number
  elementHeight: number
  isOutside: boolean
}

export interface MouseTrackerCallbacks {
  onMove?: () => void
  onSizeChange?: () => void
  onOutsideChange?: (isOutside: boolean) => void
}

export interface MouseTracker {
  state: MouseTrackerState
  measure: () => void
  destroy: () => void
}

/**
 * 追踪鼠标相对布局根元素的位置与尺寸。
 * x/y 使用页面坐标，elementX/elementY 为相对根元素的偏移。
 */
export function createMouseTracker(root: HTMLElement, callbacks: MouseTrackerCallbacks = {}): MouseTracker {
  const state: MouseTrackerState = {
    x: 0,
    y: 0,
    elementX: 0,
    elementY: 0,
    elementWidth: 0,
    elementHeight: 0,
    isOutside: true,
  }

  let destroyed = false

  const updateMetrics = (notify: boolean): void => {
    const rect = root.getBoundingClientRect()
    const prevWidth = state.elementWidth
    const prevHeight = state.elementHeight
    const prevOutside = state.isOutside

    const positionX = rect.left + window.pageXOffset
    const positionY = rect.top + window.pageYOffset
    state.elementWidth = rect.width
    state.elementHeight = rect.height
    state.elementX = state.x - positionX
    state.elementY = state.y - positionY
    state.isOutside =
      state.elementX < 0 || state.elementY < 0 || state.elementX > rect.width || state.elementY > rect.height

    if (!notify) return
    if (state.elementWidth !== prevWidth || state.elementHeight !== prevHeight) {
      callbacks.onSizeChange?.()
    }
    if (state.isOutside !== prevOutside) {
      callbacks.onOutsideChange?.(state.isOutside)
    }
  }

  const handleMouseMove = (event: MouseEvent): void => {
    if (destroyed) return
    state.x = event.pageX
    state.y = event.pageY
    updateMetrics(true)
    callbacks.onMove?.()
  }

  const handleDocumentMouseLeave = (): void => {
    if (destroyed || state.isOutside) return
    state.isOutside = true
    callbacks.onOutsideChange?.(true)
  }

  const handleResize = (): void => {
    if (destroyed) return
    updateMetrics(true)
  }

  window.addEventListener('mousemove', handleMouseMove, { passive: true })
  document.addEventListener('mouseleave', handleDocumentMouseLeave)

  let resizeObserver: ResizeObserver | null = null
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(handleResize)
    resizeObserver.observe(root)
  }

  // 初始化时先同步一次尺寸与坐标，保证首次渲染拿到真实容器尺寸
  updateMetrics(false)

  return {
    state,
    measure: () => updateMetrics(false),
    destroy: () => {
      if (destroyed) return
      destroyed = true
      window.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseleave', handleDocumentMouseLeave)
      resizeObserver?.disconnect()
    },
  }
}
