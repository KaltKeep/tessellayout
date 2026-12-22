import { mount, type MountingOptions, type VueWrapper } from '@vue/test-utils'
import { nextTick, type Component } from 'vue'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import TileLayout from '../../src/vue/TileLayout.vue'
import type { LayoutItem } from '../../src/types'
import { dispatchMouseEvent, mockElementRect } from '../helpers'

const GenericTileLayout = TileLayout as unknown as Component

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

describe('Vue TileLayout', () => {
  let rectSpy: ReturnType<typeof mockElementRect>
  let wrappers: VueWrapper[]

  beforeEach(() => {
    rectSpy = mockElementRect({ width: 1000, height: 600 })
    wrappers = []
  })

  afterEach(() => {
    wrappers.forEach((wrapper) => wrapper.unmount())
    wrappers = []
    rectSpy.mockRestore()
    document.body.innerHTML = ''
  })

  const mountLayout = (options: MountingOptions<Component>) => {
    const wrapper = mount(GenericTileLayout, {
      attachTo: document.body,
      ...options,
    })
    wrappers.push(wrapper)
    return wrapper
  }

  const getRoot = (wrapper: VueWrapper): HTMLElement => {
    const root = wrapper.find('.tessellayout').element
    return root as HTMLElement
  }

  it('渲染 BEM 结构、具名插槽与颜色配置', async () => {
    const layouts = [make('a', 0, 0, 1, 0.5), make('b', 1, 0, 1, 0.5)]
    const wrapper = mountLayout({
      props: {
        layouts,
        maxSize: 10,
        minH: 0.1,
        minW: 0.1,
        resize: true,
        colors: { resize: '#123456' },
      },
      slots: {
        a: '<div class="slot-a">Slot A</div>',
        b: '<div class="slot-b">Slot B</div>',
        c: '<div class="slot-c">Slot C</div>',
      },
    })
    await nextTick()
    await nextTick()

    const root = getRoot(wrapper)
    expect(root.classList.contains('tessellayout')).toBe(true)
    expect(root.querySelectorAll('.tessellayout__row')).toHaveLength(2)
    expect(root.querySelectorAll('.tessellayout__col')).toHaveLength(2)
    expect(root.querySelector('.slot-a')?.textContent).toBe('Slot A')
    expect(root.querySelector('.slot-b')?.textContent).toBe('Slot B')
    expect(root.style.getPropertyValue('--tessellayout-resize-color')).toBe('#123456')

    await wrapper.setProps({ layouts: [...layouts, make('c', 0, 0, 1, 1)] })
    await nextTick()
    await nextTick()
    expect(root.querySelectorAll('.tessellayout__col')).toHaveLength(3)
    expect(root.querySelector('.slot-c')?.textContent).toBe('Slot C')

    await wrapper.setProps({ colors: { drag: '#654321' } })
    await nextTick()
    expect(root.style.getPropertyValue('--tessellayout-drag-color')).toBe('#654321')
    expect(root.style.getPropertyValue('--tessellayout-resize-color')).toBe('#3b82f6')
  })

  it('resize=false 时切换只读类与缩放把手', async () => {
    const wrapper = mountLayout({
      props: {
        layouts: [make('a', 0, 0, 1, 0.5), make('b', 1, 0, 1, 0.5)],
        maxSize: 10,
        minH: 0.1,
        minW: 0.1,
        resize: false,
      },
      slots: { a: '<div>A</div>', b: '<div>B</div>' },
    })
    await nextTick()
    await nextTick()

    const root = getRoot(wrapper)
    expect(root.classList.contains('is-readonly')).toBe(true)
    expect(root.querySelectorAll('.tessellayout__resize')).toHaveLength(0)

    await wrapper.setProps({ resize: true })
    await nextTick()
    expect(root.classList.contains('is-readonly')).toBe(false)
    expect(root.querySelectorAll('.tessellayout__resize')).toHaveLength(1)
  })

  it('缩放结束后触发 update-layouts 并暴露实例方法', async () => {
    const layouts = [make('a', 0, 0, 1, 0.5), make('b', 1, 0, 1, 0.5)]
    const wrapper = mountLayout({
      props: { layouts, maxSize: 10, minH: 0.1, minW: 0.1, resize: true },
      slots: { a: '<div>A</div>', b: '<div>B</div>' },
    })
    await nextTick()
    await nextTick()

    const root = getRoot(wrapper)
    dispatchMouseEvent(window, 'mousemove', 500, 200)
    const rowHandle = root.querySelector<HTMLElement>('[data-tessellayout-action="row"]')
    expect(rowHandle).not.toBeNull()
    if (!rowHandle) return

    dispatchMouseEvent(rowHandle, 'mousedown', 500, 200)
    dispatchMouseEvent(root, 'mousemove', 500, 300)
    dispatchMouseEvent(root, 'mousemove', 500, 360)
    dispatchMouseEvent(root, 'mouseup', 500, 360)

    const emitted = wrapper.emitted('update-layouts')
    expect(emitted).toHaveLength(1)
    const payload = emitted?.[0][0] as TestItem[]
    expect(payload[0].height).toBeCloseTo(2 / 3, 6)
    expect(payload[1].height).toBeCloseTo(1 / 3, 6)

    await wrapper.setProps({ layouts: payload })
    await nextTick()
    const rows = root.querySelectorAll<HTMLElement>('.tessellayout__row')
    expect(parseFloat(rows[0].style.height)).toBeCloseTo(400, 6)

    const vm = wrapper.vm as unknown as {
      addLayout: (item?: TestItem) => TestItem[] | false
      delLayout: (item: TestItem) => TestItem[]
      updateRowsHeight: (next: TestItem[], h: number, exceptRowIndex?: number) => TestItem[]
    }
    expect(typeof vm.addLayout).toBe('function')
    expect(typeof vm.delLayout).toBe('function')
    expect(typeof vm.updateRowsHeight).toBe('function')
    const added = vm.addLayout(make('c', 0, 0, 1, 1))
    expect(Array.isArray(added)).toBe(true)
    if (Array.isArray(added)) {
      expect(added).toHaveLength(3)
    }
    expect(vm.updateRowsHeight(payload, -0.1)[0].height).toBeCloseTo(payload[0].height + 0.1, 6)
  })

  it('卸载时清理布局节点与插槽内容', async () => {
    const wrapper = mountLayout({
      props: { layouts: [make('a', 0, 0, 1, 1)], maxSize: 10, minH: 0.1, minW: 0.1, resize: true },
      slots: { a: '<div class="slot-a">Slot A</div>' },
    })
    await nextTick()
    await nextTick()
    expect(document.querySelector('.slot-a')?.textContent).toBe('Slot A')

    wrapper.unmount()
    wrappers = wrappers.filter((item) => item !== wrapper)
    expect(document.querySelector('.tessellayout')).toBeNull()
    expect(document.querySelector('.slot-a')).toBeNull()
  })
})
