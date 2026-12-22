import { describe, expect, it } from 'vitest'
import { DEFAULT_LAYOUT_OPTIONS, MAX_LAYOUT_SIZE } from '../../src/constants'
import {
  addLayout,
  applyDrop,
  calcResizeLayouts,
  canAddColumn,
  canAddRow,
  delLayout,
  getCols,
  getCoordsInLayout,
  getDropSite,
  getRowCount,
  getRows,
  normalizeRowWidths,
  updateColsWidth,
  updateRowsHeight,
} from '../../src/core'
import type { DropSite, LayoutItem } from '../../src/types'

const item = (
  id: LayoutItem['id'],
  rowIndexNo: number,
  columnIndexNo: number,
  width: number,
  height: number,
): LayoutItem => ({
  id,
  rowIndexNo,
  columnIndexNo,
  width,
  height,
})

describe('默认配置', () => {
  it('maxSize 默认与上限均为 10', () => {
    expect(MAX_LAYOUT_SIZE).toBe(10)
    expect(DEFAULT_LAYOUT_OPTIONS.maxSize).toBe(10)
  })
})

describe('normalizeRowWidths', () => {
  it('按行汇总缩放，保留扩展字段与非缩放行的对象引用', () => {
    const layouts = [{ ...item('a', 0, 0, 0.2, 1), label: 'A' }, item('b', 0, 1, 0.3, 1), item('c', 1, 0, 1, 1)]
    const result = normalizeRowWidths(layouts)
    expect(result[0].width).toBeCloseTo(0.4, 10)
    expect(result[1].width).toBeCloseTo(0.6, 10)
    expect((result[0] as LayoutItem & { label: string }).label).toBe('A')
    expect(result[2]).toBe(layouts[2])
    expect(layouts[0].width).toBe(0.2)
  })

  it('误差小于 1e-6 时视为已归一，超出时再缩放', () => {
    const near = [item('a', 0, 0, 1 + 5e-7, 1)]
    expect(normalizeRowWidths(near)[0]).toBe(near[0])

    const beyond = [item('a', 0, 0, 1 + 2e-6, 1)]
    const normalized = normalizeRowWidths(beyond)
    expect(normalized[0]).not.toBe(beyond[0])
    expect(normalized[0].width).toBeCloseTo(1, 10)
  })

  it('行宽和为 0 时保持不变，避免除以 0', () => {
    const layouts = [item('a', 0, 0, 0, 1)]
    expect(normalizeRowWidths(layouts)[0]).toBe(layouts[0])
  })
})

describe('selectors', () => {
  it('getCols 按列索引升序返回指定行元素', () => {
    const layouts = [item('b', 0, 1, 0.5, 1), item('c', 1, 0, 1, 1), item('a', 0, 0, 0.5, 1)]
    expect(getCols(layouts, 0).map((v) => v.id)).toEqual(['a', 'b'])
    expect(getCols(layouts, 2)).toEqual([])
  })

  it('getRows 以 rowIndexNo 为下标，同一行取最后一个元素信息', () => {
    const layouts = [item('a', 0, 0, 0.5, 0.4), item('b', 0, 1, 0.5, 0.5), item('c', 2, 0, 1, 0.3)]
    const rows = getRows(layouts)
    expect(rows).toHaveLength(3)
    expect(rows[0]).toEqual({ height: 0.5, id: '0-b' })
    expect(rows[1]).toBeUndefined()
    expect(rows[2]).toEqual({ height: 0.3, id: '2-c' })
  })

  it('统计行数量并判断能否新增行列', () => {
    const nineRows = Array.from({ length: 9 }, (_, i) => item(`r${i}`, i, 0, 1, 1 / 9))
    expect(getRowCount(nineRows)).toBe(9)
    expect(canAddRow(nineRows, 0.1)).toBe(true)

    const tenRows = Array.from({ length: 10 }, (_, i) => item(`r${i}`, i, 0, 1, 0.1))
    expect(canAddRow(tenRows, 0.1)).toBe(false)

    const nineCols = Array.from({ length: 9 }, (_, i) => item(`c${i}`, 0, i, 1 / 9, 1))
    expect(canAddColumn(nineCols, 0, 0.1)).toBe(true)
    const tenCols = Array.from({ length: 10 }, (_, i) => item(`c${i}`, 0, i, 0.1, 1))
    expect(canAddColumn(tenCols, 0, 0.1)).toBe(false)
  })
})

describe('adjust', () => {
  it('updateColsWidth 超宽时按顺序扣减且不低于 minW', () => {
    const layouts = [item('a', 0, 0, 0.2, 1), item('b', 0, 1, 0.2, 1), item('c', 0, 2, 1, 1), item('d', 1, 0, 0.5, 1)]
    const result = updateColsWidth(layouts, 0, 0.1)
    const widths = result.map((v) => v.width)
    expect(widths[0]).toBeCloseTo(0.1, 10)
    expect(widths[1]).toBeCloseTo(0.1, 10)
    expect(widths[2]).toBeCloseTo(0.8, 10)
    expect(widths[3]).toBe(0.5)
    expect(layouts[0].width).toBe(0.2)
  })

  it('updateColsWidth 不足 1 时补给第一列', () => {
    const layouts = [item('a', 0, 0, 0.2, 1), item('b', 0, 1, 0.3, 1)]
    const result = updateColsWidth(layouts, 0, 0.1)
    expect(result[0].width).toBeCloseTo(0.7, 10)
    expect(result[1].width).toBeCloseTo(0.3, 10)
  })

  it('updateColsWidth 指定行无元素时返回等值副本', () => {
    const layouts = [item('a', 0, 0, 0.5, 1)]
    const result = updateColsWidth(layouts, 1, 0.1)
    expect(result).toEqual(layouts)
    expect(result).not.toBe(layouts)
  })

  it('updateRowsHeight 正值从前往后扣减行高', () => {
    const layouts = [item('a', 0, 0, 1, 0.4), item('b', 1, 0, 1, 0.3), item('c', 2, 0, 1, 0.3)]
    const result = updateRowsHeight(layouts, 0.35, 0.1)
    expect(result[0].height).toBeCloseTo(0.1, 10)
    expect(result[1].height).toBeCloseTo(0.25, 10)
    expect(result[2].height).toBeCloseTo(0.3, 10)
    expect(layouts[0].height).toBe(0.4)
  })

  it('updateRowsHeight 正值超过可扣空间时 retain minH 余量并忽略 exceptRowIndex', () => {
    const layouts = [item('a', 0, 0, 1, 0.4), item('b', 1, 0, 1, 0.3), item('c', 2, 0, 1, 0.3)]
    const result = updateRowsHeight(layouts, 1, 0.1, 1)
    expect(result.map((v) => v.height)).toEqual([0.1, 0.1, 0.1])
  })

  it('updateRowsHeight 负值补给第一行', () => {
    const layouts = [item('a', 0, 0, 1, 0.4), item('b', 1, 0, 1, 0.6)]
    const result = updateRowsHeight(layouts, -0.2, 0.1)
    expect(result[0].height).toBeCloseTo(0.6, 10)
    expect(result[1].height).toBeCloseTo(0.6, 10)
  })
})

describe('coords 与 getDropSite', () => {
  const rows = [
    { height: 0.5, id: '0-a' },
    { height: 0.5, id: '1-b' },
  ]

  it('getCoordsInLayout 计算命中索引、中心偏移与累计比例', () => {
    expect(getCoordsInLayout(rows, 0.25, 'height')).toEqual({ index: 0, centerOffset: 0, layoutRatio: 0 })
    const second = getCoordsInLayout(rows, 0.6, 'height')
    expect(second?.index).toBe(1)
    expect(second?.layoutRatio).toBeCloseTo(0.5, 10)
    expect(second?.centerOffset).toBeCloseTo(-0.3, 10)
    expect(getCoordsInLayout(rows, 0.75, 'height')).toEqual({ index: 1, centerOffset: 0, layoutRatio: 0.5 })
    expect(getCoordsInLayout(rows, 1.2, 'height')).toBeNull()
  })

  it('getDropSite 按鼠标靠近中心方向计算行落点与列落点', () => {
    const layouts = [item('a', 0, 0, 1, 0.5), item('b', 1, 0, 0.3, 0.5), item('c', 1, 1, 0.7, 0.5)]

    const rowTop = getDropSite({ layouts, rows, ratioX: 0.5, ratioY: 0.1 })
    expect(rowTop).toEqual({
      endRowIndex: 0,
      endColIndex: 0,
      topRatio: 0,
      leftRatio: 0,
      isRow: true,
      newRowIndex: 0,
      newColIndex: 0,
    })

    const rowBottom = getDropSite({ layouts, rows, ratioX: 0.5, ratioY: 0.9 })
    expect(rowBottom?.isRow).toBe(true)
    expect(rowBottom?.endRowIndex).toBe(1)
    expect(rowBottom?.newRowIndex).toBe(2)
    expect(rowBottom?.topRatio).toBeCloseTo(1, 10)

    const colRight = getDropSite({ layouts, rows, ratioX: 0.9, ratioY: 0.75 })
    expect(colRight?.isRow).toBe(false)
    expect(colRight?.endRowIndex).toBe(1)
    expect(colRight?.endColIndex).toBe(1)
    expect(colRight?.newColIndex).toBe(2)
    expect(colRight?.leftRatio).toBeCloseTo(1, 10)
    expect(colRight?.topRatio).toBeCloseTo(0.5, 10)

    const colLeft = getDropSite({ layouts, rows, ratioX: 0.2, ratioY: 0.75 })
    expect(colLeft?.isRow).toBe(false)
    expect(colLeft?.endColIndex).toBe(0)
    expect(colLeft?.newColIndex).toBe(1)
    expect(colLeft?.leftRatio).toBeCloseTo(0.3, 10)
  })
})

describe('calcResizeLayouts', () => {
  it('行缩放更新相邻两行高度且不修改输入', () => {
    const layouts = [item('a', 0, 0, 1, 0.5), item('b', 1, 0, 1, 0.5)]
    const next = calcResizeLayouts(layouts, [0.5, 0.5], 1, {
      key: 'height',
      min: 0.1,
      currIndex: 1,
      delta: 0.1,
      changeKey: 'rowIndexNo',
    })
    expect(next?.[0].height).toBeCloseTo(0.6, 10)
    expect(next?.[1].height).toBeCloseTo(0.4, 10)
    expect(layouts[0].height).toBe(0.5)
  })

  it('达到最小值边界时返回 null', () => {
    const layouts = [item('a', 0, 0, 1, 0.5), item('b', 1, 0, 1, 0.5)]
    expect(
      calcResizeLayouts(layouts, [0.5, 0.5], 1, {
        key: 'height',
        min: 0.1,
        currIndex: 1,
        delta: 0.45,
        changeKey: 'rowIndexNo',
      }),
    ).toBeNull()
    expect(
      calcResizeLayouts(layouts, [0.5, 0.5], 1, {
        key: 'height',
        min: 0.1,
        currIndex: 1,
        delta: -0.45,
        changeKey: 'rowIndexNo',
      }),
    ).toBeNull()
  })

  it('列缩放只影响当前行', () => {
    const layouts = [item('a', 0, 0, 0.5, 1), item('b', 0, 1, 0.5, 1), item('c', 1, 0, 1, 1), item('d', 1, 1, 1, 1)]
    const next = calcResizeLayouts(layouts, [0.5, 0.5], 0, {
      key: 'width',
      min: 0.1,
      currIndex: 1,
      delta: 0.1,
      changeKey: 'columnIndexNo',
    })
    expect(next?.map((v) => v.width)).toEqual([0.6, 0.4, 1, 1])
  })
})

describe('applyDrop', () => {
  const limits = { minH: 0.1, minW: 0.1 }

  it('行 -> 行：交换两行顺序，输入保持不变', () => {
    const layouts = [item('a', 0, 0, 1, 0.5), item('b', 1, 0, 1, 0.5)]
    const site: DropSite = {
      endRowIndex: 1,
      endColIndex: 0,
      topRatio: 1,
      leftRatio: 0,
      isRow: true,
      newRowIndex: 2,
      newColIndex: 0,
    }
    const result = applyDrop(layouts, getRows(layouts), 0, 0, site, limits)
    expect(result?.map((v) => [v.id, v.rowIndexNo])).toEqual([
      ['a', 1],
      ['b', 0],
    ])
    expect(layouts[0].rowIndexNo).toBe(0)
  })

  it('行 -> 行：落点未变化时返回 null', () => {
    const layouts = [item('a', 0, 0, 1, 0.5), item('b', 1, 0, 1, 0.5)]
    expect(
      applyDrop(
        layouts,
        getRows(layouts),
        0,
        0,
        { endRowIndex: 0, endColIndex: 0, topRatio: 0, leftRatio: 0, isRow: true, newRowIndex: 0, newColIndex: 0 },
        limits,
      ),
    ).toBeNull()
    expect(
      applyDrop(
        layouts,
        getRows(layouts),
        0,
        0,
        { endRowIndex: 0, endColIndex: 0, topRatio: 0, leftRatio: 0, isRow: true, newRowIndex: 1, newColIndex: 0 },
        limits,
      ),
    ).toBeNull()
  })

  it('列 -> 列：同行移动交换列索引', () => {
    const layouts = [item('a', 0, 0, 0.5, 1), item('b', 0, 1, 0.5, 1)]
    const site: DropSite = {
      endRowIndex: 0,
      endColIndex: 0,
      topRatio: 0,
      leftRatio: 0,
      isRow: false,
      newRowIndex: 0,
      newColIndex: 0,
    }
    const result = applyDrop(layouts, getRows(layouts), 0, 1, site, limits)
    expect(result?.map((v) => [v.id, v.columnIndexNo, v.width])).toEqual([
      ['a', 1, 0.5],
      ['b', 0, 0.5],
    ])
  })

  it('列 -> 列：同一单元格时返回 null', () => {
    const layouts = [item('a', 0, 0, 0.5, 1), item('b', 0, 1, 0.5, 1)]
    expect(
      applyDrop(
        layouts,
        getRows(layouts),
        0,
        1,
        { endRowIndex: 0, endColIndex: 1, topRatio: 0, leftRatio: 0, isRow: false, newRowIndex: 0, newColIndex: 1 },
        limits,
      ),
    ).toBeNull()
  })

  it('列 -> 行：跨行移动并更新行高与列宽', () => {
    const layouts = [item('a', 0, 0, 0.5, 0.5), item('b', 0, 1, 0.5, 0.5), item('c', 1, 0, 1, 0.5)]
    const site: DropSite = {
      endRowIndex: 1,
      endColIndex: 0,
      topRatio: 1,
      leftRatio: 0,
      isRow: true,
      newRowIndex: 2,
      newColIndex: 0,
    }
    const result = applyDrop(layouts, getRows(layouts), 0, 0, site, limits)
    const byId = new Map(result?.map((v) => [v.id, v]))
    expect(byId.get('a')).toMatchObject({ rowIndexNo: 2, columnIndexNo: 0, width: 1 })
    expect(byId.get('a')?.height).toBeCloseTo(0.1, 10)
    expect(byId.get('b')).toMatchObject({ rowIndexNo: 0, columnIndexNo: 0, width: 1 })
    expect(byId.get('b')?.height).toBeCloseTo(0.4, 10)
    expect(byId.get('c')).toMatchObject({ rowIndexNo: 1, columnIndexNo: 0, width: 1 })
    expect(byId.get('c')?.height).toBeCloseTo(0.5, 10)
  })

  it('行 -> 列：整行拖动进入目标行并拆分列宽', () => {
    const layouts = [item('a', 0, 0, 1, 0.5), item('b', 1, 0, 0.5, 0.5), item('c', 1, 1, 0.5, 0.5)]
    const site: DropSite = {
      endRowIndex: 1,
      endColIndex: 0,
      topRatio: 0.5,
      leftRatio: 0.5,
      isRow: false,
      newRowIndex: 1,
      newColIndex: 1,
    }
    const result = applyDrop(layouts, getRows(layouts), 0, 0, site, limits)
    const byId = new Map(result?.map((v) => [v.id, v]))
    expect(byId.get('a')).toMatchObject({ rowIndexNo: 0, columnIndexNo: 1 })
    expect(byId.get('a')?.width).toBeCloseTo(0.1, 10)
    expect(byId.get('b')).toMatchObject({ rowIndexNo: 0, columnIndexNo: 0 })
    expect(byId.get('b')?.width).toBeCloseTo(0.4, 10)
    expect(byId.get('c')).toMatchObject({ rowIndexNo: 0, columnIndexNo: 2 })
    expect(byId.get('c')?.width).toBeCloseTo(0.5, 10)
    expect(byId.get('a')?.height).toBeCloseTo(1, 10)
  })
})

describe('addLayout 与 delLayout', () => {
  const limits = { minH: 0.1, minW: 0.1 }

  it('空布局新增后保持首个元素与 1x1 比例', () => {
    const newItem = item('a', 3, 2, 0.2, 0.2)
    const result = addLayout([], { maxSize: 10, ...limits }, newItem)
    expect(result).toEqual([{ ...newItem, width: 1, height: 1, rowIndexNo: 0, columnIndexNo: 0 }])
  })

  it('非空布局新增时均分高度', () => {
    const layouts = [item('a', 0, 0, 1, 1)]
    const result = addLayout(layouts, { maxSize: 10, ...limits }, item('b', 0, 0, 1, 1))
    expect(result).not.toBe(false)
    if (result === false) return
    expect(result.map((v) => [v.id, v.rowIndexNo, v.height])).toEqual([
      ['a', 0, 0.5],
      ['b', 1, 0.5],
    ])
    expect(layouts[0].height).toBe(1)
  })

  it('达到 maxSize 时返回 false', () => {
    expect(addLayout([item('a', 0, 0, 1, 1)], { maxSize: 1, ...limits }, item('b', 0, 0, 1, 1))).toBe(false)
  })

  it('minH 较大时优先保证已有行，剩余高度补偿给新行', () => {
    const layouts = [item('a', 0, 0, 1, 0.5), item('b', 1, 0, 1, 0.5)]
    const result = addLayout(layouts, { maxSize: 10, minH: 0.4, minW: 0.1 }, item('c', 0, 0, 1, 1))
    expect(result).not.toBe(false)
    if (result === false) return
    expect(result[0].height).toBeCloseTo(0.4, 10)
    expect(result[1].height).toBeCloseTo(0.4, 10)
    expect(result[2].height).toBeCloseTo(0.2, 10)
  })

  it('删除列后归一剩余列宽', () => {
    const layouts = [item('a', 0, 0, 0.5, 0.6), item('b', 0, 1, 0.5, 0.6), item('c', 1, 0, 1, 0.4)]
    const result = delLayout(layouts, layouts[0], limits)
    expect(result.map((v) => [v.id, v.rowIndexNo, v.columnIndexNo, v.width])).toEqual([
      ['b', 0, 0, 1],
      ['c', 1, 0, 1],
    ])
    expect(layouts[0].id).toBe('a')
  })

  it('删除行后把该行高度补给首行', () => {
    const layouts = [item('a', 0, 0, 1, 0.6), item('b', 1, 0, 1, 0.4)]
    const result = delLayout(layouts, layouts[1], limits)
    expect(result).toHaveLength(1)
    expect(result[0]).toMatchObject({ id: 'a', rowIndexNo: 0 })
    expect(result[0].height).toBeCloseTo(1, 10)
  })

  it('删除最后一个元素时返回空数组', () => {
    const layouts = [item('a', 0, 0, 1, 1)]
    expect(delLayout(layouts, layouts[0], limits)).toEqual([])
  })
})
