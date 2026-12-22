import type { LayoutItem } from '../types'

/** 深拷贝布局数据等普通对象，支持数组与 Date，保证计算过程不污染原数据 */
export function cloneDeep<T>(value: T): T {
  if (value === null || typeof value !== 'object') {
    return value
  }
  if (Array.isArray(value)) {
    return value.map((item) => cloneDeep(item)) as unknown as T
  }
  if (value instanceof Date) {
    return new Date(value.getTime()) as unknown as T
  }
  const source = value as Record<string, unknown>
  const result: Record<string, unknown> = {}
  for (const key of Object.keys(source)) {
    result[key] = cloneDeep(source[key])
  }
  return result as T
}

/** 深拷贝布局数组，保证核心计算不会污染调用方数据 */
export function cloneLayouts<T extends LayoutItem>(layouts: readonly T[]): T[] {
  return layouts.map((item) => cloneDeep(item))
}
