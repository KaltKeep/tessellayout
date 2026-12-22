/**
 * 单个布局块数据。
 * 宽度、高度均为 0-1 的比例值；业务方可以扩展其它字段，布局变更时会原样保留。
 */
export interface LayoutItem {
  id: string | number
  rowIndexNo: number
  columnIndexNo: number
  width: number
  height: number
}

/** 一行的渲染信息，数组下标即 rowIndexNo */
export interface LayoutRow {
  height: number
  id: string
}

/** 当前正在进行的交互类型 */
export type LayoutChangeType = '' | 'row' | 'col' | 'drop'

/** 拖拽落点计算结果 */
export interface DropSite {
  endRowIndex: number
  endColIndex: number
  topRatio: number
  leftRatio: number
  isRow: boolean
  newRowIndex: number
  newColIndex: number
}

/** 鼠标在布局行列中的命中信息 */
export interface LayoutCoords {
  index: number
  centerOffset: number
  layoutRatio: number
}

/** 行列缩放的最小尺寸限制（比例值） */
export interface LayoutSizeLimits {
  minH: number
  minW: number
}

/** 单元格内容渲染上下文 */
export interface CellRenderContext<T extends LayoutItem = LayoutItem> {
  item: T
  contentEl: HTMLElement
  rowIndex: number
  colIndex: number
}

/** 颜色配置，未提供的字段使用默认配色 */
export interface LayoutColors {
  /** 布局边框颜色 */
  border?: string
  /** 文本颜色 */
  text?: string
  /** 缩放把手高亮颜色 */
  resize?: string
  /** 拖拽辅助线颜色 */
  drag?: string
  /** 拖拽悬浮块背景色 */
  dragThumb?: string
  /** 拖拽悬浮块文字颜色 */
  dragThumbText?: string
}

/** 单元格内容渲染函数，可返回清理函数 */
export type CellRenderer<T extends LayoutItem = LayoutItem> = (context: CellRenderContext<T>) => void | (() => void)

/** createLayout 配置项 */
export interface LayoutOptions<T extends LayoutItem = LayoutItem> {
  layouts: T[]
  /** 最多允许的布局块数量，默认 10，最大 10 */
  maxSize?: number
  /** 行高最小值（比例），默认 0.1 */
  minH?: number
  /** 列宽最小值（比例），默认 0.1 */
  minW?: number
  /** 是否允许拖拽换位与拖边缩放，默认 true */
  resize?: boolean
  /** 主题颜色配置 */
  colors?: LayoutColors
  renderCell?: CellRenderer<T>
  onUpdateLayouts?: (layouts: T[]) => void
  onCellMount?: (context: CellRenderContext<T>) => void
  onCellUnmount?: (context: CellRenderContext<T>) => void
}

/** createLayout 返回的布局实例 */
export interface LayoutInstance<T extends LayoutItem = LayoutItem> {
  /** 获取当前内部布局缓存副本 */
  getLayouts(): T[]
  /** 更新布局数据并重新渲染 */
  setLayouts(layouts: T[]): void
  /** 更新配置项与回调 */
  setOptions(options: Partial<LayoutOptions<T>>): void
  /** 生成新增一行后的布局数组；超过 maxSize 返回 false */
  addLayout(item?: T): T[] | false
  /** 生成删除指定布局块后的布局数组 */
  delLayout(item: Pick<T, 'id' | 'rowIndexNo' | 'columnIndexNo' | 'height'>): T[]
  /** 根据行高变化量计算新的布局数组 */
  updateRowsHeight(layouts: T[], h: number, exceptRowIndex?: number): T[]
  /** 获取单元格内容容器 */
  getCellContent(id: LayoutItem['id']): HTMLElement | null
  /** 销毁实例，移除 DOM、事件与监听 */
  destroy(): void
}
