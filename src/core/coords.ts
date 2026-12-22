import type { DropSite, LayoutCoords, LayoutItem, LayoutRow } from '../types'
import { getCols } from './selectors'

/**
 * 获取鼠标坐标在布局行/列中的位置。
 * 返回命中的索引、相对中心偏移以及前面已累积的比例位置。
 */
export function getCoordsInLayout<K extends 'height' | 'width'>(
  data: readonly { [P in K]: number }[],
  ratio: number,
  key: K,
): LayoutCoords | null {
  let coords: LayoutCoords | null = null
  let layoutRatio = 0
  let remainingRatio = ratio
  data.find((v, index) => {
    const size = v[key]
    if (remainingRatio - size > 0) {
      remainingRatio -= size
      layoutRatio += size
      return false
    }
    // 剩余 : 当前 - 距离中心
    const centerOffset = remainingRatio / size - 0.5
    coords = {
      index,
      centerOffset,
      layoutRatio,
    }
    return true
  })
  return coords
}

export interface DropSiteInput<T extends LayoutItem> {
  layouts: readonly T[]
  rows: readonly LayoutRow[]
  ratioX: number
  ratioY: number
}

/** 获取鼠标在拖动 drop 过程中的落点数据 */
export function getDropSite<T extends LayoutItem>({
  layouts,
  rows,
  ratioX,
  ratioY,
}: DropSiteInput<T>): DropSite | null {
  const yc = getCoordsInLayout(rows, ratioY, 'height')
  if (!yc) return null

  // 计算鼠标在列中的位置
  const cols = getCols(layouts, yc.index)
  const xc = getCoordsInLayout(cols, ratioX, 'width')
  if (!xc) return null

  const isRow = Math.abs(yc.centerOffset) - Math.abs(xc.centerOffset) > 0
  let [endRowIndex, endColIndex, topRatio, leftRatio, newRowIndex, newColIndex] = [0, 0, 0, 0, 0, 0]
  if (isRow) {
    endRowIndex = yc.index
    topRatio = yc.centerOffset > 0 ? yc.layoutRatio + rows[endRowIndex].height : yc.layoutRatio
    newRowIndex = yc.centerOffset > 0 ? endRowIndex + 1 : endRowIndex
  } else {
    endRowIndex = yc.index
    endColIndex = xc.index
    newRowIndex = endRowIndex
    newColIndex = xc.centerOffset > 0 ? endColIndex + 1 : endColIndex
    leftRatio = xc.centerOffset > 0 ? xc.layoutRatio + cols[endColIndex].width : xc.layoutRatio
    topRatio = yc.layoutRatio
  }

  return {
    endRowIndex,
    endColIndex,
    topRatio,
    leftRatio,
    isRow,
    newRowIndex,
    newColIndex,
  }
}
