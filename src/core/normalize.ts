import type { LayoutItem } from '../types'

/** 行宽归一：每行宽度之和应为 1，存在偏差时按比例缩放修正 */
export function normalizeRowWidths<T extends LayoutItem>(layouts: readonly T[]): T[] {
  const rowSums = new Map<number, number>()
  layouts.forEach((v) => rowSums.set(v.rowIndexNo, (rowSums.get(v.rowIndexNo) || 0) + v.width))
  return layouts.map((v) => {
    const sum = rowSums.get(v.rowIndexNo) || 0
    if (!sum || Math.abs(sum - 1) < 1e-6) return v
    return { ...v, width: v.width / sum }
  })
}
