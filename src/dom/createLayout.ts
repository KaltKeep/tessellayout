import { DEFAULT_LAYOUT_COLORS, DEFAULT_LAYOUT_OPTIONS, MAX_LAYOUT_SIZE } from '../constants'
import {
  addLayout as addLayoutCore,
  applyDrop,
  calcResizeLayouts,
  delLayout as delLayoutCore,
  getCols,
  getDropSite,
  getRows,
  normalizeRowWidths,
  updateRowsHeight as updateRowsHeightCore,
} from '../core'
import type {
  CellRenderContext,
  LayoutChangeType,
  LayoutColors,
  LayoutInstance,
  LayoutItem,
  LayoutOptions,
} from '../types'
import { cloneLayouts } from '../utils/clone'
import { createMouseTracker } from './mouseTracker'
import { getGuideStyle, getThumbStyle, type LayoutStyle } from './styles'

const ROOT_CLASS = 'tessellayout'
const READONLY_CLASS = 'is-readonly'
const CONTENT_CLASS = 'tessellayout__content'
const ROW_CLASS = 'tessellayout__row'
const COL_CLASS = 'tessellayout__col'
const CELL_CLASS = 'tessellayout__cell'
const RESIZE_CLASS = 'tessellayout__resize'
const RESIZE_ROW_CLASS = 'tessellayout__resize--row'
const RESIZE_COL_CLASS = 'tessellayout__resize--col'
const DROP_THUMB_CLASS = 'tessellayout__drop-thumb'
const DROP_GUIDE_CLASS = 'tessellayout__drop-guide'

const ACTION_ATTRIBUTE = 'data-tessellayout-action'
const ROW_INDEX_ATTRIBUTE = 'data-row-index'
const COL_INDEX_ATTRIBUTE = 'data-col-index'
const DRAG_TITLE_ATTRIBUTE = 'data-drag-title'

const COLOR_VARIABLES: Record<keyof LayoutColors, string> = {
  border: '--tessellayout-border-color',
  text: '--tessellayout-text-color',
  resize: '--tessellayout-resize-color',
  drag: '--tessellayout-drag-color',
  dragThumb: '--tessellayout-drop-thumb-color',
  dragThumbText: '--tessellayout-drop-thumb-text-color',
}

interface ResolvedLayoutOptions<T extends LayoutItem> {
  maxSize: number
  minH: number
  minW: number
  resize: boolean
  colors?: LayoutColors
  renderCell?: LayoutOptions<T>['renderCell']
  onUpdateLayouts?: LayoutOptions<T>['onUpdateLayouts']
  onCellMount?: LayoutOptions<T>['onCellMount']
  onCellUnmount?: LayoutOptions<T>['onCellUnmount']
}

interface CellRecord<T extends LayoutItem> {
  colEl: HTMLDivElement
  contentEl: HTMLDivElement
  handleEl: HTMLSpanElement | null
  item: T
  rowIndex: number
  colIndex: number
  cleanup?: () => void
}

interface RowRecord {
  el: HTMLDivElement
  handleEl: HTMLSpanElement | null
}

function resolveOptions<T extends LayoutItem>(options: LayoutOptions<T>): ResolvedLayoutOptions<T> {
  return {
    maxSize: Math.min(options.maxSize ?? DEFAULT_LAYOUT_OPTIONS.maxSize, MAX_LAYOUT_SIZE),
    minH: options.minH ?? DEFAULT_LAYOUT_OPTIONS.minH,
    minW: options.minW ?? DEFAULT_LAYOUT_OPTIONS.minW,
    resize: options.resize ?? DEFAULT_LAYOUT_OPTIONS.resize,
    colors: options.colors,
    renderCell: options.renderCell,
    onUpdateLayouts: options.onUpdateLayouts,
    onCellMount: options.onCellMount,
    onCellUnmount: options.onCellUnmount,
  }
}

function resolveColors(colors?: LayoutColors): Required<LayoutColors> {
  return {
    border: colors?.border || DEFAULT_LAYOUT_COLORS.border,
    text: colors?.text || DEFAULT_LAYOUT_COLORS.text,
    resize: colors?.resize || DEFAULT_LAYOUT_COLORS.resize,
    drag: colors?.drag || DEFAULT_LAYOUT_COLORS.drag,
    dragThumb: colors?.dragThumb || DEFAULT_LAYOUT_COLORS.dragThumb,
    dragThumbText: colors?.dragThumbText || DEFAULT_LAYOUT_COLORS.dragThumbText,
  }
}

function applyStyle(el: HTMLElement, style: LayoutStyle): void {
  el.removeAttribute('style')
  Object.entries(style).forEach(([key, value]) => {
    el.style.setProperty(key, value)
  })
}

/** 按目标顺序同步子节点，尽量复用已有 DOM，避免不必要的移动与重建 */
function syncChildren(parent: HTMLElement, desired: HTMLElement[]): void {
  desired.forEach((node, index) => {
    const current = parent.children[index]
    if (current !== node) {
      parent.insertBefore(node, current ?? null)
    }
  })
  while (parent.children.length > desired.length) {
    parent.lastElementChild?.remove()
  }
}

/**
 * 创建原生布局实例。
 * 传入的容器元素会作为布局根节点使用，初始化时会清空其内部原有内容。
 */
export function createLayout<T extends LayoutItem = LayoutItem>(
  element: HTMLElement,
  initialOptions: LayoutOptions<T>,
): LayoutInstance<T> {
  if (!element) {
    throw new TypeError('createLayout: container element is required')
  }

  let opts = resolveOptions(initialOptions)
  let sourceLayouts: T[] = initialOptions.layouts
  let layoutsCache: T[] = normalizeRowWidths(cloneLayouts(initialOptions.layouts))

  const cells = new Map<LayoutItem['id'], CellRecord<T>>()
  const rowRecords = new Map<string, RowRecord>()

  let startX = 0
  let startY = 0
  let startRowIndex = 0
  let startColIndex = 0
  let changeType: LayoutChangeType = ''
  let droppingTitle = ''
  let destroyed = false
  let thumbEl: HTMLSpanElement | null = null
  let guideEl: HTMLSpanElement | null = null

  const hadRootClass = element.classList.contains(ROOT_CLASS)
  const hadReadonlyClass = element.classList.contains(READONLY_CLASS)

  const layoutContent = document.createElement('div')
  layoutContent.className = CONTENT_CLASS

  element.classList.add(ROOT_CLASS)
  element.classList.toggle(READONLY_CLASS, !opts.resize)
  element.replaceChildren(layoutContent)

  const tracker = createMouseTracker(element, {
    onMove: () => {
      if (!destroyed && changeType === 'drop' && thumbEl && guideEl) {
        updateDropLayer()
      }
    },
    onSizeChange: () => {
      if (!destroyed) render()
    },
    onOutsideChange: (isOutside) => {
      if (isOutside && changeType) {
        resetVar()
        resetCache()
      }
    },
  })

  element.addEventListener('mousedown', handleMouseDown)
  element.addEventListener('mousemove', handleMouseMove)
  element.addEventListener('mouseup', handleMouseUp)

  applyColors()
  render()

  function applyColors(): void {
    const colors = resolveColors(opts.colors)
    ;(Object.keys(COLOR_VARIABLES) as Array<keyof LayoutColors>).forEach((key) => {
      element.style.setProperty(COLOR_VARIABLES[key], colors[key])
    })
  }

  function getResizeStatus(index: number): boolean {
    return opts.resize && index !== 0 && changeType !== 'drop'
  }

  function createCellContext(cell: CellRecord<T>): CellRenderContext<T> {
    return {
      item: cell.item,
      contentEl: cell.contentEl,
      rowIndex: cell.rowIndex,
      colIndex: cell.colIndex,
    }
  }

  function updateDropLayer(): void {
    if (!thumbEl || !guideEl) return
    const state = tracker.state
    applyStyle(thumbEl, getThumbStyle(state.x, state.y))

    const rowsData = getRows(layoutsCache)
    const site = state.isOutside
      ? null
      : getDropSite({
          layouts: layoutsCache,
          rows: rowsData,
          ratioX: state.elementX / state.elementWidth,
          ratioY: state.elementY / state.elementHeight,
        })
    applyStyle(guideEl, getGuideStyle({ isOutside: state.isOutside, site, rows: rowsData }))
  }

  function ensureDropElements(active: boolean): void {
    if (active) {
      if (!thumbEl) {
        thumbEl = document.createElement('span')
        thumbEl.className = DROP_THUMB_CLASS
      }
      thumbEl.textContent = droppingTitle
      if (!guideEl) {
        guideEl = document.createElement('span')
        guideEl.className = DROP_GUIDE_CLASS
      }
    } else {
      thumbEl?.remove()
      guideEl?.remove()
      thumbEl = null
      guideEl = null
    }
  }

  function render(): void {
    if (destroyed) return
    const state = tracker.state
    const rowsData = getRows(layoutsCache)
    const dropActive = Boolean(changeType === 'drop' && droppingTitle)
    ensureDropElements(dropActive)

    const activeRowKeys = new Set<string>()
    const rowEls: HTMLElement[] = []
    const seenIds = new Set<LayoutItem['id']>()
    const mountedCells: CellRecord<T>[] = []

    for (let rowIndex = 0; rowIndex < rowsData.length; rowIndex++) {
      const rowData = rowsData[rowIndex]
      const cols = getCols(layoutsCache, rowIndex)
      const rowKey = rowData?.id ?? `row-${rowIndex}`
      let rowRecord = rowRecords.get(rowKey)
      if (!rowRecord) {
        const el = document.createElement('div')
        el.className = ROW_CLASS
        rowRecord = { el, handleEl: null }
        rowRecords.set(rowKey, rowRecord)
      }
      activeRowKeys.add(rowKey)
      rowEls.push(rowRecord.el)

      const rowHeight = rowData?.height || opts.minH
      rowRecord.el.style.height = `${(rowHeight * state.elementHeight).toFixed(10)}px`

      if (getResizeStatus(rowIndex)) {
        if (!rowRecord.handleEl) {
          const handle = document.createElement('span')
          handle.className = `${RESIZE_CLASS} ${RESIZE_ROW_CLASS}`
          rowRecord.handleEl = handle
        }
        rowRecord.handleEl.setAttribute(ACTION_ATTRIBUTE, 'row')
        rowRecord.handleEl.setAttribute(ROW_INDEX_ATTRIBUTE, String(rowIndex))
      } else if (rowRecord.handleEl) {
        rowRecord.handleEl.remove()
        rowRecord.handleEl = null
      }

      const colEls: HTMLElement[] = []
      cols.forEach((item, colIndex) => {
        seenIds.add(item.id)
        let cell = cells.get(item.id)
        if (!cell) {
          const colEl = document.createElement('div')
          colEl.className = COL_CLASS
          const contentEl = document.createElement('div')
          contentEl.className = CELL_CLASS
          colEl.appendChild(contentEl)
          cell = {
            colEl,
            contentEl,
            handleEl: null,
            item,
            rowIndex,
            colIndex,
          }
          cells.set(item.id, cell)
          mountedCells.push(cell)
        }
        cell.item = item
        cell.rowIndex = rowIndex
        cell.colIndex = colIndex
        cell.colEl.style.width = `${(item.width * state.elementWidth).toFixed(10)}px`

        if (getResizeStatus(colIndex)) {
          if (!cell.handleEl) {
            const handle = document.createElement('span')
            handle.className = `${RESIZE_CLASS} ${RESIZE_COL_CLASS}`
            cell.handleEl = handle
          }
          cell.handleEl.setAttribute(ACTION_ATTRIBUTE, 'col')
          cell.handleEl.setAttribute(ROW_INDEX_ATTRIBUTE, String(rowIndex))
          cell.handleEl.setAttribute(COL_INDEX_ATTRIBUTE, String(colIndex))
        } else if (cell.handleEl) {
          cell.handleEl.remove()
          cell.handleEl = null
        }

        const colChildren: HTMLElement[] = []
        if (cell.handleEl) {
          colChildren.push(cell.handleEl)
        }
        colChildren.push(cell.contentEl)
        syncChildren(cell.colEl, colChildren)
        colEls.push(cell.colEl)
      })

      const rowChildren: HTMLElement[] = []
      if (rowRecord.handleEl) {
        rowChildren.push(rowRecord.handleEl)
      }
      rowChildren.push(...colEls)
      syncChildren(rowRecord.el, rowChildren)
    }

    const contentChildren: HTMLElement[] = []
    if (thumbEl) contentChildren.push(thumbEl)
    if (guideEl) contentChildren.push(guideEl)
    contentChildren.push(...rowEls)
    syncChildren(layoutContent, contentChildren)

    for (const [key, rowRecord] of rowRecords) {
      if (!activeRowKeys.has(key)) {
        rowRecord.el.remove()
        rowRecords.delete(key)
      }
    }

    const unmountedCells: CellRecord<T>[] = []
    for (const [id, cell] of cells) {
      if (!seenIds.has(id)) {
        unmountedCells.push(cell)
        cells.delete(id)
      }
    }

    mountedCells.forEach((cell) => {
      const context = createCellContext(cell)
      const cleanup = opts.renderCell?.(context)
      if (cleanup) {
        cell.cleanup = cleanup
      }
      opts.onCellMount?.(context)
    })

    unmountedCells.forEach((cell) => {
      const context = createCellContext(cell)
      cell.cleanup?.()
      opts.onCellUnmount?.(context)
    })

    if (thumbEl && guideEl) {
      updateDropLayer()
    }
  }

  function resetVar(): void {
    startX = 0
    startY = 0
    startRowIndex = 0
    startColIndex = 0
    changeType = ''
    droppingTitle = ''
  }

  function updateVar(el: HTMLElement, type: LayoutChangeType): void {
    startRowIndex = Number(el.getAttribute(ROW_INDEX_ATTRIBUTE))
    startColIndex = Number(el.getAttribute(COL_INDEX_ATTRIBUTE))
    droppingTitle = el.getAttribute(DRAG_TITLE_ATTRIBUTE) || ''
    startX = tracker.state.x
    startY = tracker.state.y
    changeType = type
  }

  function resetCache(): void {
    layoutsCache = normalizeRowWidths(cloneLayouts(sourceLayouts))
    render()
  }

  function handleMouseDown(event: MouseEvent): void {
    if (!opts.resize) return
    const target = event.target as HTMLElement | null
    if (target?.getAttribute) {
      const el = (target.closest?.(`[${ACTION_ATTRIBUTE}]`) as HTMLElement | null) ?? target
      const previousType = changeType
      updateVar(el, (el.getAttribute(ACTION_ATTRIBUTE) || '') as LayoutChangeType)
      if (previousType === 'drop' || changeType === 'drop') {
        render()
      }
    }
  }

  function handleMouseMove(): void {
    if (!changeType) return
    const state = tracker.state
    if (changeType === 'row') {
      const data = getRows(layoutsCache).map((v) => v.height)
      const next = calcResizeLayouts(layoutsCache, data, startRowIndex, {
        key: 'height',
        min: opts.minH,
        currIndex: startRowIndex,
        delta: (state.y - startY) / state.elementHeight,
        changeKey: 'rowIndexNo',
      })
      if (next) {
        layoutsCache = next
        render()
      }
      startY = state.y
      return
    }
    if (changeType === 'col') {
      const data = getCols(layoutsCache, startRowIndex).map((v) => v.width)
      const next = calcResizeLayouts(layoutsCache, data, startRowIndex, {
        key: 'width',
        min: opts.minW,
        currIndex: startColIndex,
        delta: (state.x - startX) / state.elementWidth,
        changeKey: 'columnIndexNo',
      })
      if (next) {
        layoutsCache = next
        render()
      }
      startX = state.x
      return
    }
    if (changeType === 'drop') {
      return
    }
  }

  function handleMouseUp(): void {
    if (!changeType) return
    if (changeType === 'drop') {
      const state = tracker.state
      const rowsData = getRows(layoutsCache)
      const site = getDropSite({
        layouts: layoutsCache,
        rows: rowsData,
        ratioX: state.elementX / state.elementWidth,
        ratioY: state.elementY / state.elementHeight,
      })
      if (site) {
        const next = applyDrop(layoutsCache, rowsData, startRowIndex, startColIndex, site, {
          minH: opts.minH,
          minW: opts.minW,
        })
        if (next) {
          opts.onUpdateLayouts?.(next)
        }
        resetVar()
        render()
      }
      return
    }
    resetVar()
    opts.onUpdateLayouts?.(layoutsCache)
    render()
  }

  function setLayouts(nextLayouts: T[]): void {
    if (destroyed) return
    sourceLayouts = nextLayouts
    resetCache()
  }

  function setOptions(patch: Partial<LayoutOptions<T>>): void {
    if (destroyed) return
    opts = {
      maxSize: Math.min(patch.maxSize ?? opts.maxSize, MAX_LAYOUT_SIZE),
      minH: patch.minH ?? opts.minH,
      minW: patch.minW ?? opts.minW,
      resize: patch.resize ?? opts.resize,
      colors: 'colors' in patch ? patch.colors : opts.colors,
      renderCell: 'renderCell' in patch ? patch.renderCell : opts.renderCell,
      onUpdateLayouts: 'onUpdateLayouts' in patch ? patch.onUpdateLayouts : opts.onUpdateLayouts,
      onCellMount: 'onCellMount' in patch ? patch.onCellMount : opts.onCellMount,
      onCellUnmount: 'onCellUnmount' in patch ? patch.onCellUnmount : opts.onCellUnmount,
    }
    applyColors()
    element.classList.toggle(READONLY_CLASS, !opts.resize)
    if (patch.layouts !== undefined) {
      setLayouts(patch.layouts)
    } else {
      render()
    }
  }

  function destroy(): void {
    if (destroyed) return
    destroyed = true
    element.removeEventListener('mousedown', handleMouseDown)
    element.removeEventListener('mousemove', handleMouseMove)
    element.removeEventListener('mouseup', handleMouseUp)
    tracker.destroy()
    for (const cell of cells.values()) {
      const context = createCellContext(cell)
      cell.cleanup?.()
      opts.onCellUnmount?.(context)
    }
    cells.clear()
    rowRecords.clear()
    thumbEl = null
    guideEl = null
    layoutContent.remove()
    Object.values(COLOR_VARIABLES).forEach((varName) => {
      element.style.removeProperty(varName)
    })
    element.classList.toggle(READONLY_CLASS, hadReadonlyClass)
    if (!hadRootClass) {
      element.classList.remove(ROOT_CLASS)
    }
  }

  return {
    getLayouts: () => cloneLayouts(layoutsCache),
    setLayouts,
    setOptions,
    addLayout: (item?: T) =>
      addLayoutCore(layoutsCache, { maxSize: opts.maxSize, minH: opts.minH, minW: opts.minW }, item),
    delLayout: (item: Pick<T, 'id' | 'rowIndexNo' | 'columnIndexNo' | 'height'>) =>
      delLayoutCore(layoutsCache, item, { minH: opts.minH, minW: opts.minW }),
    updateRowsHeight: (layouts: T[], h: number, exceptRowIndex?: number) =>
      updateRowsHeightCore(layouts, h, opts.minH, exceptRowIndex),
    getCellContent: (id: LayoutItem['id']) => cells.get(id)?.contentEl ?? null,
    destroy,
  }
}
