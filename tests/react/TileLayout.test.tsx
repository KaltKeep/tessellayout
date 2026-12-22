import { createRef, StrictMode, useState } from 'react'
import { act, cleanup, render, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { TileLayout, type TileLayoutHandle } from '../../src/react/TileLayout'
import type { LayoutItem } from '../../src/types'
import { dispatchMouseEvent, mockElementRect } from '../helpers'

interface TestItem extends LayoutItem {
  title: string
}

const make = (id: string, rowIndexNo: number, columnIndexNo: number, width: number, height: number): TestItem => ({
  id,
  rowIndexNo,
  columnIndexNo,
  width,
  height,
  title: id.toUpperCase(),
})

const globalWithAct = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
globalWithAct.IS_REACT_ACT_ENVIRONMENT = true

describe('React TileLayout', () => {
  let rectSpy: ReturnType<typeof mockElementRect>

  beforeEach(() => {
    rectSpy = mockElementRect({ width: 1000, height: 600 })
  })

  afterEach(() => {
    cleanup()
    rectSpy.mockRestore()
    document.body.innerHTML = ''
  })

  it('通过 Portal 渲染 renderCell 内容，并在 StrictMode 下正常清理', async () => {
    const layouts = [make('a', 0, 0, 1, 1)]
    const { unmount } = render(
      <StrictMode>
        <TileLayout
          layouts={layouts}
          colors={{ resize: '#123456', drag: '#654321' }}
          renderCell={(item) => <div className="react-cell">{item.title}</div>}
        />
      </StrictMode>,
    )

    await waitFor(() => {
      expect(document.querySelectorAll('.react-cell')).toHaveLength(1)
    })
    const root = document.querySelector<HTMLElement>('.tessellayout')
    expect(root).not.toBeNull()
    expect(document.querySelector('.react-cell')?.textContent).toBe('A')
    expect(document.querySelectorAll('.tessellayout__cell')).toHaveLength(1)
    expect(root?.style.getPropertyValue('--tessellayout-resize-color')).toBe('#123456')
    expect(root?.style.getPropertyValue('--tessellayout-drag-color')).toBe('#654321')

    unmount()
    expect(document.querySelector('.react-cell')).toBeNull()
    expect(document.querySelector('.tessellayout')).toBeNull()
  })

  it('受控更新下缩放触发 onUpdateLayouts 并保持内容', async () => {
    const initial = [make('a', 0, 0, 1, 0.5), make('b', 1, 0, 1, 0.5)]

    function Controlled() {
      const [layouts, setLayouts] = useState<TestItem[]>(initial)
      return (
        <TileLayout
          className="test-layout"
          layouts={layouts}
          maxSize={10}
          minH={0.1}
          minW={0.1}
          onUpdateLayouts={setLayouts}
          renderCell={(item) => <div className="react-cell">{item.title}</div>}
        />
      )
    }

    render(<Controlled />)
    await waitFor(() => {
      expect(document.querySelectorAll('.react-cell')).toHaveLength(2)
    })

    const root = document.querySelector<HTMLElement>('.tessellayout')
    expect(root?.classList.contains('test-layout')).toBe(true)
    if (!root) return
    dispatchMouseEvent(window, 'mousemove', 500, 200)
    const rowHandle = root.querySelector<HTMLElement>('[data-tessellayout-action="row"]')
    expect(rowHandle).not.toBeNull()
    if (!rowHandle) return

    act(() => {
      dispatchMouseEvent(rowHandle, 'mousedown', 500, 200)
      dispatchMouseEvent(root, 'mousemove', 500, 300)
      dispatchMouseEvent(root, 'mousemove', 500, 360)
      dispatchMouseEvent(root, 'mouseup', 500, 360)
    })

    await waitFor(() => {
      const rows = root.querySelectorAll<HTMLElement>('.tessellayout__row')
      expect(parseFloat(rows[0].style.height)).toBeCloseTo(400, 6)
      expect(parseFloat(rows[1].style.height)).toBeCloseTo(200, 6)
    })
    expect(document.querySelectorAll('.react-cell')).toHaveLength(2)
  })

  it('ref 句柄支持增删面板，属性更新同步颜色与布局', async () => {
    const handleRef = createRef<TileLayoutHandle<TestItem>>()
    const layouts = [make('a', 0, 0, 1, 1)]
    const renderLayouts = (next: TestItem[], resizeColor: string) => (
      <TileLayout
        ref={handleRef}
        layouts={next}
        colors={{ resize: resizeColor }}
        renderCell={(item) => <div className="react-cell">{item.title}</div>}
      />
    )

    const { rerender, unmount } = render(renderLayouts(layouts, '#111111'))
    await waitFor(() => {
      expect(document.querySelectorAll('.react-cell')).toHaveLength(1)
    })

    let added: TestItem[] | false = false
    act(() => {
      added = handleRef.current?.addLayout(make('b', 0, 0, 1, 1)) ?? false
    })
    expect(Array.isArray(added)).toBe(true)
    if (!Array.isArray(added)) return
    expect(added).toHaveLength(2)

    rerender(renderLayouts(added, '#222222'))
    await waitFor(() => {
      expect(document.querySelectorAll('.react-cell')).toHaveLength(2)
    })
    const root = document.querySelector<HTMLElement>('.tessellayout')
    expect(root?.style.getPropertyValue('--tessellayout-resize-color')).toBe('#222222')

    const removedItem = added[1]
    let removed: TestItem[] = []
    act(() => {
      removed = handleRef.current?.delLayout(removedItem) ?? []
    })
    expect(removed).toHaveLength(1)

    rerender(renderLayouts(removed, '#333333'))
    await waitFor(() => {
      expect(document.querySelectorAll('.react-cell')).toHaveLength(1)
      expect(handleRef.current?.getCellContent(removedItem.id)).toBeNull()
    })
    expect(document.querySelector('.react-cell')?.textContent).toBe('A')
    expect(handleRef.current?.getLayouts()).toHaveLength(1)

    unmount()
  })
})
