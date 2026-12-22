import type { LayoutItem } from '../types'
import { cloneLayouts } from '../utils/clone'
import { patchItem } from '../utils/patch'

export interface ResizeLayoutParams {
  key: 'height' | 'width'
  min: number
  currIndex: number
  delta: number
  changeKey: 'rowIndexNo' | 'columnIndexNo'
}

/**
 * 拖动行列分隔线时计算新的布局尺寸。
 * 当前行列与前一格均需大于最小值，否则返回 null 表示不更新。
 */
export function calcResizeLayouts<T extends LayoutItem>(
  layouts: readonly T[],
  sizes: readonly number[],
  currentRowIndex: number,
  { key, min, currIndex, delta, changeKey }: ResizeLayoutParams,
): T[] | null {
  const currSize = sizes[currIndex] - delta
  const prevSize = sizes[currIndex - 1] + delta

  if (!(currSize > min && prevSize > min)) {
    return null
  }

  return cloneLayouts(layouts).map((v) => {
    // 避免修改其他行
    if (key === 'width' && v.rowIndexNo !== currentRowIndex) {
      return v
    }
    const patch: Partial<LayoutItem> = {}
    if (v[changeKey] === currIndex) {
      patch[key] = currSize
    } else if (v[changeKey] === currIndex - 1) {
      patch[key] = prevSize
    }
    return Object.keys(patch).length ? patchItem(v, patch) : v
  })
}
