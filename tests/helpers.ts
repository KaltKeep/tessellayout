import { vi } from 'vitest'

export interface MockRectOptions {
  left?: number
  top?: number
  width?: number
  height?: number
}

/** jsdom 中元素尺寸默认为 0，统一 mock 根节点尺寸以便渲染与交互测试 */
export function mockElementRect(options: MockRectOptions = {}) {
  const left = options.left ?? 0
  const top = options.top ?? 0
  const width = options.width ?? 1000
  const height = options.height ?? 600
  const rect = {
    left,
    top,
    width,
    height,
    right: left + width,
    bottom: top + height,
    x: left,
    y: top,
    toJSON: () => ({}),
  } as DOMRect
  return vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(rect)
}

/** 触发鼠标事件，并保证 jsdom 下 pageX / pageY 与目标坐标一致 */
export function dispatchMouseEvent(
  target: EventTarget,
  type: 'mousedown' | 'mousemove' | 'mouseup',
  x = 0,
  y = 0,
): MouseEvent {
  const event = new MouseEvent(type, {
    bubbles: true,
    cancelable: true,
    clientX: x,
    clientY: y,
  })
  if (event.pageX !== x) {
    Object.defineProperty(event, 'pageX', { value: x })
  }
  if (event.pageY !== y) {
    Object.defineProperty(event, 'pageY', { value: y })
  }
  target.dispatchEvent(event)
  return event
}
