/** 布局块数量上限：minH / minW 为 0.1 时最多展示 10 个 */
export const MAX_LAYOUT_SIZE = 10

/** 默认配置 */
export const DEFAULT_LAYOUT_OPTIONS = {
  maxSize: MAX_LAYOUT_SIZE,
  minH: 0.1,
  minW: 0.1,
  resize: true,
} as const

/** 默认配色：缩放蓝色、拖动橘黄色 */
export const DEFAULT_LAYOUT_COLORS = {
  border: '#e2e8f0',
  text: '#1e293b',
  resize: '#3b82f6',
  drag: '#f59e0b',
  dragThumb: '#f97316',
  dragThumbText: '#ffffff',
} as const
