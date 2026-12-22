import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createLayout } from '../../src/dom/createLayout'
import type { LayoutInstance, LayoutItem, LayoutOptions } from '../../src/types'
import { dispatchMouseEvent, mockElementRect } from '../helpers'

interface TestItem extends LayoutItem {
  title?: string
}

const make = (id: string, rowIndexNo: number, columnIndexNo: number, width: number, height: number): TestItem => ({
  id,
  rowIndexNo,
  columnIndexNo,
  width,
  height,
  title: id.toUpperCase(),
})

describe('createLayout', () => {
  let rectSpy: ReturnType<typeof mockElementRect>
  let host: HTMLDivElement
  let cleanups: Array<() => void>

  const mountLayout = <T extends LayoutItem>(
    layouts: T[],
    options: Omit<LayoutOptions<T>, 'layouts'> = {},
  ): LayoutInstance<T> => {
    const instance = createLayout<T>(host, {
      layouts,
      maxSize: 10,
      minH: 0.1,
      minW: 0.1,
      resize: true,
      ...options,
    })
    cleanups.push(instance.destroy)
    return instance
  }

  beforeEach(() => {
    rectSpy = mockElementRect({ width: 1000, height: 600 })
    host = document.createElement('div')
    document.body.appendChild(host)
    cleanups = []
  })

  afterEach(() => {
    cleanups.forEach((destroy) => destroy())
    cleanups = []
    rectSpy.mockRestore()
    host.remove()
    document.body.innerHTML = ''
  })

  it('渲染语义类名、尺寸、拖拽属性与颜色配置', () => {
    const layouts = [make('a', 0, 0, 0.5, 0.5), make('b', 0, 1, 0.5, 0.5), make('c', 1, 0, 1, 0.5)]
    const cleanupA = vi.fn()
    const onCellMount = vi.fn()
    const onCellUnmount = vi.fn()
    const instance = mountLayout(layouts, {
      colors: {
        border: '#111111',
        text: '#222222',
        resize: '#333333',
        drag: '#444444',
        dragThumb: '#555555',
        dragThumbText: '#666666',
      },
      renderCell: ({ item, contentEl }) => {
        contentEl.textContent = item.title ?? ''
        return item.id === 'a' ? cleanupA : undefined
      },
      onCellMount,
      onCellUnmount,
    })

    expect(host.classList.contains('tessellayout')).toBe(true)
    expect(host.querySelector('.tessellayout__content')).not.toBeNull()
    const rows = host.querySelectorAll<HTMLElement>('.tessellayout__row')
    expect(rows).toHaveLength(2)
    expect(parseFloat(rows[0].style.height)).toBeCloseTo(300, 6)
    expect(parseFloat(rows[1].style.height)).toBeCloseTo(300, 6)

    const cols = host.querySelectorAll<HTMLElement>('.tessellayout__col')
    expect(cols).toHaveLength(3)
    expect(parseFloat(cols[0].style.width)).toBeCloseTo(500, 6)
    expect(parseFloat(cols[1].style.width)).toBeCloseTo(500, 6)

    const cells = host.querySelectorAll<HTMLElement>('.tessellayout__cell')
    expect(Array.from(cells).map((el) => el.textContent)).toEqual(['A', 'B', 'C'])
    expect(onCellMount).toHaveBeenCalledTimes(3)
    expect(instance.getCellContent('a')).toBe(cells[0])
    expect(instance.getCellContent('missing')).toBeNull()

    const rowHandle = host.querySelector<HTMLElement>('.tessellayout__resize--row')
    expect(rowHandle).not.toBeNull()
    expect(rowHandle?.className).toBe('tessellayout__resize tessellayout__resize--row')
    expect(rowHandle?.getAttribute('data-tessellayout-action')).toBe('row')
    expect(rowHandle?.getAttribute('data-row-index')).toBe('1')

    const colHandle = host.querySelector<HTMLElement>('.tessellayout__resize--col')
    expect(colHandle).not.toBeNull()
    expect(colHandle?.getAttribute('data-tessellayout-action')).toBe('col')
    expect(colHandle?.getAttribute('data-row-index')).toBe('0')
    expect(colHandle?.getAttribute('data-col-index')).toBe('1')
    expect(host.querySelectorAll('.tessellayout__resize')).toHaveLength(2)

    expect(host.style.getPropertyValue('--tessellayout-border-color')).toBe('#111111')
    expect(host.style.getPropertyValue('--tessellayout-text-color')).toBe('#222222')
    expect(host.style.getPropertyValue('--tessellayout-resize-color')).toBe('#333333')
    expect(host.style.getPropertyValue('--tessellayout-drag-color')).toBe('#444444')
    expect(host.style.getPropertyValue('--tessellayout-drop-thumb-color')).toBe('#555555')
    expect(host.style.getPropertyValue('--tessellayout-drop-thumb-text-color')).toBe('#666666')

    const copied = instance.getLayouts()
    copied[0].width = 999
    expect(instance.getLayouts()[0].width).toBe(0.5)

    instance.setOptions({ colors: { resize: '#ff0000' } })
    expect(host.style.getPropertyValue('--tessellayout-resize-color')).toBe('#ff0000')
    expect(host.style.getPropertyValue('--tessellayout-border-color')).toBe('#e2e8f0')

    instance.setOptions({ colors: undefined })
    expect(host.style.getPropertyValue('--tessellayout-resize-color')).toBe('#3b82f6')
    expect(host.style.getPropertyValue('--tessellayout-drag-color')).toBe('#f59e0b')
    expect(host.style.getPropertyValue('--tessellayout-drop-thumb-color')).toBe('#f97316')

    instance.destroy()
    expect(cleanupA).toHaveBeenCalledTimes(1)
    expect(onCellUnmount).toHaveBeenCalledTimes(3)
    expect(host.className).toBe('')
    expect(host.children).toHaveLength(0)
    expect(host.style.getPropertyValue('--tessellayout-resize-color')).toBe('')
    instance.destroy()
    expect(onCellUnmount).toHaveBeenCalledTimes(3)
  })

  it('按 item.id 复用单元格 DOM，增删时触发挂载与卸载回调', () => {
    const layouts = [make('a', 0, 0, 1, 0.5), make('b', 1, 0, 1, 0.5)]
    const onCellMount = vi.fn()
    const onCellUnmount = vi.fn()
    const instance = mountLayout(layouts, {
      renderCell: ({ item, contentEl }) => {
        contentEl.textContent = item.title ?? ''
      },
      onCellMount,
      onCellUnmount,
    })

    const contentA = instance.getCellContent('a')
    expect(contentA).not.toBeNull()
    expect(onCellMount).toHaveBeenCalledTimes(2)

    instance.setLayouts([make('b', 0, 0, 1, 0.5), make('a', 1, 0, 1, 0.5)])
    expect(instance.getCellContent('a')).toBe(contentA)
    expect(onCellMount).toHaveBeenCalledTimes(2)
    expect(onCellUnmount).not.toHaveBeenCalled()
    expect(Array.from(host.querySelectorAll('.tessellayout__cell')).map((el) => el.textContent)).toEqual(['B', 'A'])

    instance.setLayouts([make('a', 0, 0, 1, 1)])
    expect(instance.getCellContent('b')).toBeNull()
    expect(onCellUnmount).toHaveBeenCalledTimes(1)
    expect(onCellUnmount.mock.calls[0][0].item.id).toBe('b')
  })

  it('拖拽行分隔线缩放并在结束时触发 onUpdateLayouts', () => {
    const layouts = [make('a', 0, 0, 1, 0.5), make('b', 1, 0, 1, 0.5)]
    const onUpdateLayouts = vi.fn()
    const instance = mountLayout(layouts, { onUpdateLayouts })

    dispatchMouseEvent(window, 'mousemove', 500, 200)
    const rowHandle = host.querySelector<HTMLElement>('[data-tessellayout-action="row"]')
    expect(rowHandle).not.toBeNull()
    if (!rowHandle) return

    dispatchMouseEvent(rowHandle, 'mousedown', 500, 200)
    dispatchMouseEvent(host, 'mousemove', 500, 300)
    dispatchMouseEvent(host, 'mousemove', 500, 360)
    dispatchMouseEvent(host, 'mouseup', 500, 360)

    expect(onUpdateLayouts).toHaveBeenCalledTimes(1)
    const next = onUpdateLayouts.mock.calls[0][0] as TestItem[]
    expect(next[0].height).toBeCloseTo(2 / 3, 6)
    expect(next[1].height).toBeCloseTo(1 / 3, 6)
    const rows = host.querySelectorAll<HTMLElement>('.tessellayout__row')
    expect(parseFloat(rows[0].style.height)).toBeCloseTo(400, 6)
    expect(parseFloat(rows[1].style.height)).toBeCloseTo(200, 6)

    expect(instance.getLayouts()[0].height).toBeCloseTo(2 / 3, 6)
    expect(layouts[0].height).toBe(0.5)
  })

  it('拖拽内部子元素也能触发 drop，并更新辅助层与落点', () => {
    const layouts = [make('a', 0, 0, 1, 0.5), make('b', 1, 0, 1, 0.5)]
    const onUpdateLayouts = vi.fn()
    const instance = mountLayout(layouts, {
      renderCell: ({ item, contentEl }) => {
        const handle = document.createElement('header')
        handle.dataset.tessellayoutAction = 'drop'
        handle.dataset.rowIndex = String(item.rowIndexNo)
        handle.dataset.colIndex = String(item.columnIndexNo)
        handle.dataset.dragTitle = item.title ?? ''
        const child = document.createElement('span')
        child.textContent = item.title ?? ''
        handle.appendChild(child)
        contentEl.appendChild(handle)
      },
      onUpdateLayouts,
    })

    dispatchMouseEvent(window, 'mousemove', 500, 100)
    const handle = instance.getCellContent('a')?.querySelector<HTMLElement>('[data-tessellayout-action="drop"]')
    const child = handle?.firstElementChild as HTMLElement | undefined
    expect(handle).not.toBeNull()
    expect(child).not.toBeUndefined()
    if (!handle || !child) return

    dispatchMouseEvent(child, 'mousedown', 500, 100)
    expect(host.querySelector('.tessellayout__drop-thumb')?.textContent).toBe('A')
    expect(host.querySelector('.tessellayout__drop-guide')).not.toBeNull()
    expect(host.querySelectorAll('.tessellayout__resize')).toHaveLength(0)

    dispatchMouseEvent(window, 'mousemove', 400, 520)
    const thumb = host.querySelector<HTMLElement>('.tessellayout__drop-thumb')
    expect(thumb?.style.left).toBe('400px')
    expect(thumb?.style.top).toBe('520px')
    expect(host.querySelector<HTMLElement>('.tessellayout__drop-guide')?.style.display).toBe('block')

    dispatchMouseEvent(window, 'mousemove', 500, 550)
    dispatchMouseEvent(host, 'mouseup', 500, 550)

    expect(onUpdateLayouts).toHaveBeenCalledTimes(1)
    const next = onUpdateLayouts.mock.calls[0][0] as TestItem[]
    expect(next.map((v) => [v.id, v.rowIndexNo])).toEqual([
      ['a', 1],
      ['b', 0],
    ])
    expect(host.querySelector('.tessellayout__drop-thumb')).toBeNull()
    expect(host.querySelectorAll('.tessellayout__resize')).toHaveLength(1)
    expect(instance.getLayouts().map((v) => v.id)).toEqual(['a', 'b'])

    instance.setLayouts(next)
    expect(Array.from(host.querySelectorAll('.tessellayout__cell')).map((el) => el.textContent)).toEqual(['B', 'A'])
  })

  it('鼠标移出布局时取消交互并恢复缓存', () => {
    const layouts = [make('a', 0, 0, 1, 0.5), make('b', 1, 0, 1, 0.5)]
    const onUpdateLayouts = vi.fn()
    mountLayout(layouts, { onUpdateLayouts })

    dispatchMouseEvent(window, 'mousemove', 500, 200)
    const rowHandle = host.querySelector<HTMLElement>('[data-tessellayout-action="row"]')
    if (!rowHandle) throw new Error('row handle missing')

    dispatchMouseEvent(rowHandle, 'mousedown', 500, 200)
    dispatchMouseEvent(host, 'mousemove', 500, 300)
    dispatchMouseEvent(host, 'mousemove', 500, 360)

    dispatchMouseEvent(window, 'mousemove', 2000, 2000)
    const rows = host.querySelectorAll<HTMLElement>('.tessellayout__row')
    expect(parseFloat(rows[0].style.height)).toBeCloseTo(300, 6)
    expect(parseFloat(rows[1].style.height)).toBeCloseTo(300, 6)

    dispatchMouseEvent(host, 'mouseup', 500, 360)
    expect(onUpdateLayouts).not.toHaveBeenCalled()
  })

  it('resize 为 false 时只读并隐藏缩放把手', () => {
    const layouts = [make('a', 0, 0, 1, 0.5), make('b', 1, 0, 1, 0.5)]
    const instance = mountLayout(layouts, { resize: false })

    expect(host.classList.contains('is-readonly')).toBe(true)
    expect(host.querySelectorAll('.tessellayout__resize')).toHaveLength(0)

    instance.setOptions({ resize: true })
    expect(host.classList.contains('is-readonly')).toBe(false)
    expect(host.querySelectorAll('.tessellayout__resize')).toHaveLength(1)
  })

  it('maxSize 会被限制为最多 10 个', () => {
    const layouts = Array.from({ length: 10 }, (_, i) => make(`p${i}`, i, 0, 1, 0.1))
    const instance = mountLayout(layouts, { maxSize: 99 })
    expect(instance.addLayout(make('extra', 0, 0, 1, 1))).toBe(false)
  })
})
