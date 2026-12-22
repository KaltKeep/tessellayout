import type { DropSite, LayoutItem, LayoutRow } from '../types'
import { cloneLayouts } from '../utils/clone'
import { patchItem } from '../utils/patch'
import { updateColsWidth, updateRowsHeight } from './adjust'
import { getCols } from './selectors'

export interface DropLimits {
  minH: number
  minW: number
}

/** 行 -> 行 */
export function dropRowToRow<T extends LayoutItem>(
  layouts: readonly T[],
  startRowIndex: number,
  startColIndex: number,
  site: DropSite,
): T[] {
  const startItem = getCols(layouts, startRowIndex)[startColIndex]
  const isDirectionTop = startRowIndex - site.newRowIndex > 0
  return layouts.map((item) => {
    if (item.id === startItem?.id) {
      return patchItem(item, {
        rowIndexNo: isDirectionTop ? site.newRowIndex : site.newRowIndex - 1,
        columnIndexNo: 0,
        width: 1,
      })
    }
    if (isDirectionTop) {
      if (item.rowIndexNo >= site.newRowIndex && item.rowIndexNo < startRowIndex) {
        return patchItem(item, { rowIndexNo: item.rowIndexNo + 1 })
      }
    } else {
      if (item.rowIndexNo < site.newRowIndex && item.rowIndexNo >= startRowIndex) {
        return patchItem(item, { rowIndexNo: item.rowIndexNo - 1 })
      }
    }
    return item
  })
}

/** 列 -> 行 */
export function dropColToRow<T extends LayoutItem>(
  layouts: readonly T[],
  startRowIndex: number,
  startColIndex: number,
  site: DropSite,
  limits: DropLimits,
): T[] {
  const startItem = getCols(layouts, startRowIndex)[startColIndex]
  let changeStartRowIndex = 0 // 拖动变化的行更改之后的行索引
  let nextLayouts = layouts.map((item) => {
    if (item.id === startItem?.id) {
      return patchItem(item, {
        rowIndexNo: site.newRowIndex,
        columnIndexNo: 0,
        width: 1,
        height: limits.minH,
      })
    }
    const flag = item.rowIndexNo === startRowIndex
    let next = item
    if (item.rowIndexNo >= site.newRowIndex) {
      next = patchItem(next, { rowIndexNo: item.rowIndexNo + 1 })
    }
    if (flag) {
      if (next.columnIndexNo > startColIndex) {
        next = patchItem(next, { columnIndexNo: next.columnIndexNo - 1 })
      }
      changeStartRowIndex = next.rowIndexNo
    }
    return next
  })
  // 更新行高宽
  nextLayouts = updateRowsHeight(nextLayouts, limits.minH, limits.minH, site.newRowIndex)
  // 更新列宽
  nextLayouts = updateColsWidth(nextLayouts, changeStartRowIndex, limits.minW)
  return nextLayouts
}

/** 行 -> 列 */
export function dropRowToCol<T extends LayoutItem>(
  layouts: readonly T[],
  rows: readonly LayoutRow[],
  startRowIndex: number,
  startColIndex: number,
  site: DropSite,
  limits: DropLimits,
): T[] {
  const startItem = getCols(layouts, startRowIndex)[startColIndex]
  let changeHeight = 0
  const isDirectionTop = startRowIndex - site.newRowIndex > 0
  const targetRowHeight = rows[site.endRowIndex].height
  let nextLayouts = layouts.map((item) => {
    if (item.id === startItem?.id) {
      changeHeight = item.height
      return patchItem(item, {
        rowIndexNo: isDirectionTop ? site.newRowIndex : site.newRowIndex - 1,
        columnIndexNo: site.newColIndex,
        width: limits.minW,
        height: targetRowHeight,
      })
    }
    let next = item
    if (item.rowIndexNo === site.endRowIndex) {
      if (item.columnIndexNo >= site.newColIndex) {
        next = patchItem(next, { columnIndexNo: item.columnIndexNo + 1 })
      }
    }
    if (item.rowIndexNo > startRowIndex) {
      next = patchItem(next, { rowIndexNo: item.rowIndexNo - 1 })
    }
    return next
  })
  // 更新行高宽
  nextLayouts = updateRowsHeight(nextLayouts, -changeHeight, limits.minH)
  // 更新列宽
  nextLayouts = updateColsWidth(nextLayouts, isDirectionTop ? site.newRowIndex : site.newRowIndex - 1, limits.minW)
  return nextLayouts
}

/** 列 -> 列 */
export function dropColToCol<T extends LayoutItem>(
  layouts: readonly T[],
  rows: readonly LayoutRow[],
  startRowIndex: number,
  startColIndex: number,
  site: DropSite,
  limits: DropLimits,
): T[] {
  const startItem = getCols(layouts, startRowIndex)[startColIndex]
  const isSameRow = startRowIndex === site.endRowIndex
  const isDirectionLeft = startColIndex - site.newColIndex > 0
  const targetRowHeight = rows[site.endRowIndex].height
  let nextLayouts = layouts.map((item) => {
    if (item.id === startItem?.id) {
      return patchItem(item, {
        rowIndexNo: site.endRowIndex,
        columnIndexNo: isSameRow && !isDirectionLeft ? site.newColIndex - 1 : site.newColIndex,
        width: isSameRow ? item.width : limits.minW,
        height: targetRowHeight,
      })
    }
    // 同行更改列
    if (isSameRow) {
      if (item.rowIndexNo === startRowIndex) {
        if (isDirectionLeft) {
          if (item.columnIndexNo < startColIndex && item.columnIndexNo >= site.newColIndex) {
            return patchItem(item, { columnIndexNo: item.columnIndexNo + 1 })
          }
        } else {
          if (item.columnIndexNo > startColIndex && item.columnIndexNo < site.newColIndex) {
            return patchItem(item, { columnIndexNo: item.columnIndexNo - 1 })
          }
        }
      }
    } else {
      if (item.rowIndexNo === startRowIndex) {
        if (item.columnIndexNo >= startColIndex) {
          return patchItem(item, { columnIndexNo: item.columnIndexNo - 1 })
        }
      } else if (item.rowIndexNo === site.endRowIndex) {
        if (item.columnIndexNo >= site.newColIndex) {
          return patchItem(item, { columnIndexNo: item.columnIndexNo + 1 })
        }
      }
    }
    return item
  })
  // 更新列宽
  if (!isSameRow) {
    nextLayouts = updateColsWidth(nextLayouts, startRowIndex, limits.minW)
    nextLayouts = updateColsWidth(nextLayouts, site.endRowIndex, limits.minW)
  }
  return nextLayouts
}

/**
 * 处理拖放结束：根据落点与起始块宽度选择对应的转换方式。
 * 返回 null 表示落点无效或位置未变化，不需要触发更新。
 */
export function applyDrop<T extends LayoutItem>(
  layouts: readonly T[],
  rows: readonly LayoutRow[],
  startRowIndex: number,
  startColIndex: number,
  site: DropSite,
  limits: DropLimits,
): T[] | null {
  const startWidth = getCols(layouts, startRowIndex)[startColIndex]?.width
  if (site.isRow) {
    if (startWidth === 1) {
      if (startRowIndex === site.newRowIndex || startRowIndex === site.newRowIndex - 1) {
        return null
      }
      return dropRowToRow(cloneLayouts(layouts), startRowIndex, startColIndex, site)
    }
    return dropColToRow(cloneLayouts(layouts), startRowIndex, startColIndex, site, limits)
  }
  if (startRowIndex === site.endRowIndex && startColIndex === site.endColIndex) {
    return null
  }
  if (startWidth === 1) {
    return dropRowToCol(cloneLayouts(layouts), rows, startRowIndex, startColIndex, site, limits)
  }
  return dropColToCol(cloneLayouts(layouts), rows, startRowIndex, startColIndex, site, limits)
}
