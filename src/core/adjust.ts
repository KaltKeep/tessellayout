import type { LayoutItem } from '../types'
import { cloneLayouts } from '../utils/clone'
import { patchItem } from '../utils/patch'

/** 更新第一个匹配 id 的布局块宽度 */
export function updateWidthByCol<T extends LayoutItem>(layouts: T[], id: LayoutItem['id'], width: number): T[] {
  const index = layouts.findIndex((v) => v.id === id)
  if (index === -1) {
    return layouts
  }
  return layouts.map((v, i) => (i === index ? patchItem(v, { width }) : v))
}

/**
 * 更新指定行所有列宽，使该行宽度和恢复为 1。
 * 超过 1 时从前往后扣减多余宽度（不低于 minW），不足 1 时补给第一列。
 */
export function updateColsWidth<T extends LayoutItem>(layouts: readonly T[], rowIndex: number, minW: number): T[] {
  let newLayouts: T[] = cloneLayouts(layouts)
  const cols = newLayouts.filter((v) => v.rowIndexNo === rowIndex)
  if (!cols.length) {
    return newLayouts
  }

  const w = cols.reduce((prev, curr) => curr.width + prev, 0)
  if (w > 1) {
    let xc = w - 1
    // 扣完缺口后需要立即中断，避免后续列被重复扣减导致行宽和小于 1
    for (const item of cols) {
      if (xc <= 0) break
      const freeW = item.width - minW
      if (freeW >= xc) {
        newLayouts = updateWidthByCol(newLayouts, item.id, item.width - xc)
        xc = 0
      } else {
        xc = xc - freeW
        newLayouts = updateWidthByCol(newLayouts, item.id, minW)
      }
    }
  } else {
    const xc = 1 - w
    newLayouts = updateWidthByCol(newLayouts, cols[0].id, cols[0].width + xc)
  }
  return newLayouts
}

/** 更新指定行内所有布局块的高度 */
export function updateHeightByRow<T extends LayoutItem>(
  layouts: readonly T[],
  rowIndexNo: number,
  height: number,
): T[] {
  return layouts.map((v) => (v.rowIndexNo === rowIndexNo ? patchItem(v, { height }) : v))
}

/**
 * 计算并更新行高。
 * h > 0 时从前往后依次扣减行高（每行不低于 minH），h <= 0 时把变化量补给第一行。
 * exceptRowIndex 为预留参数，当前不参与计算。
 */
export function updateRowsHeight<T extends LayoutItem>(
  layouts: readonly T[],
  h: number,
  minH: number,
  _exceptRowIndex?: number,
): T[] {
  const data: number[] = []
  layouts.forEach((v) => (data[v.rowIndexNo] = v.height))
  let newLayouts: T[] = cloneLayouts(layouts)
  if (h > 0) {
    let xc = h
    data.find((height, rowIndexNo) => {
      const freeH = height - minH
      if (freeH >= xc) {
        newLayouts = updateHeightByRow(newLayouts, rowIndexNo, height - xc)
        return true
      } else {
        xc = xc - freeH
        newLayouts = updateHeightByRow(newLayouts, rowIndexNo, minH)
        return false
      }
    })
  } else {
    if (data[0]) {
      newLayouts = updateHeightByRow(newLayouts, 0, data[0] - h)
    }
  }
  return newLayouts
}
