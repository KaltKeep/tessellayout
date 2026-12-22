import type { LayoutItem, LayoutSizeLimits } from '../types'
import { cloneLayouts } from '../utils/clone'
import { updateColsWidth, updateRowsHeight } from './adjust'
import { getRows } from './selectors'

export interface AddLayoutOptions extends LayoutSizeLimits {
  maxSize: number
}

/**
 * 新增布局块（新起一行）。
 * 超过 maxSize 时返回 false；否则返回新的布局数组，不修改传入数据。
 */
export function addLayout<T extends LayoutItem>(
  layouts: readonly T[],
  options: AddLayoutOptions,
  item?: T,
): T[] | false {
  const length = layouts.length
  if (length + 1 > options.maxSize) {
    return false
  }
  let nextLayouts: T[] = cloneLayouts(layouts)
  const newRowIndex = getRows(layouts).length

  if (!length) {
    nextLayouts.push({
      ...item,
      width: 1,
      height: 1,
      rowIndexNo: newRowIndex,
      columnIndexNo: 0,
    } as T)
    return nextLayouts
  }

  // 目标均分行高，不低于 minH
  const totalRows = length + 1
  const targetH = Math.max(1 / totalRows, options.minH)

  // 先添加新行
  nextLayouts.push({
    ...item,
    width: 1,
    height: targetH,
    rowIndexNo: newRowIndex,
    columnIndexNo: 0,
  } as T)

  // 从已有行中扣除高度（每行至少保留 minH）
  let remaining = targetH
  const uniqueRows = [...new Set<number>(nextLayouts.map((v) => v.rowIndexNo))].sort((a, b) => a - b)
  for (const rIdx of uniqueRows) {
    if (rIdx === newRowIndex) continue
    if (remaining <= 0) break
    const rowH = nextLayouts.find((v) => v.rowIndexNo === rIdx)!.height
    const freeH = rowH - options.minH
    const deduct = Math.min(freeH, remaining)
    if (deduct > 0) {
      nextLayouts = nextLayouts.map((v) => (v.rowIndexNo === rIdx ? { ...v, height: rowH - deduct } : v))
      remaining -= deduct
    }
  }

  // 补偿未扣完的部分（确保总和为 1）
  const newH = targetH - remaining
  nextLayouts = nextLayouts.map((v) => (v.rowIndexNo === newRowIndex ? { ...v, height: newH } : v))

  return nextLayouts
}

/** 删除布局块；删除列时归一剩余列宽，删除行时归一剩余行高 */
export function delLayout<T extends LayoutItem>(
  layouts: readonly T[],
  item: Pick<LayoutItem, 'id' | 'rowIndexNo' | 'columnIndexNo' | 'height'>,
  limits: LayoutSizeLimits,
): T[] {
  let nextLayouts: T[] = cloneLayouts(layouts)

  nextLayouts = nextLayouts.filter((v) => v.id !== item.id)

  if (nextLayouts.length === 0) {
    return []
  }

  const colLength = nextLayouts.filter((v) => v.rowIndexNo === item.rowIndexNo).length
  // 删除列
  if (colLength > 0) {
    nextLayouts = nextLayouts.map((v) => ({
      ...v,
      columnIndexNo: v.columnIndexNo > item.columnIndexNo ? v.columnIndexNo - 1 : v.columnIndexNo,
    }))
    nextLayouts = updateColsWidth(nextLayouts, item.rowIndexNo, limits.minW)
  } else {
    // 删除行
    nextLayouts = nextLayouts.map((v) => ({
      ...v,
      rowIndexNo: v.rowIndexNo > item.rowIndexNo ? v.rowIndexNo - 1 : v.rowIndexNo,
    }))
    nextLayouts = updateRowsHeight(nextLayouts, -item.height, limits.minH)
  }
  return nextLayouts
}
