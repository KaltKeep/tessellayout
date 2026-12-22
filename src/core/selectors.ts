import type { LayoutItem, LayoutRow } from '../types'

/** 获取指定行的布局块，按列索引升序排列 */
export function getCols<T extends LayoutItem>(layouts: readonly T[], rowIndexNo: number): T[] {
  return layouts.filter((v) => v.rowIndexNo === rowIndexNo).sort((a, b) => a.columnIndexNo - b.columnIndexNo)
}

/**
 * 构建按 rowIndexNo 索引的行信息数组。
 * 数组以 rowIndexNo 为下标，可能存在空位；同一行有多个布局块时取最后一个元素。
 */
export function getRows<T extends LayoutItem>(layouts: readonly T[]): LayoutRow[] {
  const data: LayoutRow[] = []
  layouts.forEach((v) => {
    data[v.rowIndexNo] = {
      height: v.height,
      id: `${v.rowIndexNo}-${v.id}`,
    }
  })
  return data
}

/** 行数量（去重后的 rowIndexNo 个数） */
export function getRowCount<T extends LayoutItem>(layouts: readonly T[]): number {
  return new Set(layouts.map((v) => v.rowIndexNo)).size
}

/** 是否还可以新增一行 */
export function canAddRow<T extends LayoutItem>(layouts: readonly T[], minH: number): boolean {
  return 1 / (getRowCount(layouts) + 1) >= minH
}

/** 指定行是否还可以新增一列 */
export function canAddColumn<T extends LayoutItem>(layouts: readonly T[], rowIndexNo: number, minW: number): boolean {
  return 1 / (getCols(layouts, rowIndexNo).length + 1) >= minW
}
