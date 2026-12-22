import type { LayoutItem } from '../types'

/** 以不可变方式更新布局项字段，保留业务扩展的其它字段 */
export function patchItem<T extends LayoutItem>(item: T, patch: Partial<LayoutItem>): T {
  return { ...item, ...patch } as T
}
