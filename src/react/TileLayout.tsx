import {
  Fragment,
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type CSSProperties,
  type ForwardedRef,
  type ReactElement,
  type ReactNode,
  type Ref,
} from 'react'
import { createPortal } from 'react-dom'
import { DEFAULT_LAYOUT_OPTIONS } from '../constants'
import { createLayout } from '../dom/createLayout'
import type { CellRenderContext, LayoutColors, LayoutInstance, LayoutItem } from '../types'

export interface TileLayoutHandle<T extends LayoutItem = LayoutItem> {
  getLayouts(): T[]
  addLayout(item?: T): T[] | false
  delLayout(item: Pick<T, 'id' | 'rowIndexNo' | 'columnIndexNo' | 'height'>): T[]
  updateRowsHeight(layouts: T[], h: number, exceptRowIndex?: number): T[]
  getCellContent(id: LayoutItem['id']): HTMLElement | null
}

export interface TileLayoutProps<T extends LayoutItem = LayoutItem> {
  layouts: T[]
  maxSize?: number
  minH?: number
  minW?: number
  resize?: boolean
  colors?: LayoutColors
  className?: string
  style?: CSSProperties
  renderCell?: (item: T) => ReactNode
  onUpdateLayouts?: (layouts: T[]) => void
}

function TileLayoutInner<T extends LayoutItem>(
  props: TileLayoutProps<T>,
  ref: ForwardedRef<TileLayoutHandle<T>>,
): ReactElement {
  const {
    layouts,
    maxSize = DEFAULT_LAYOUT_OPTIONS.maxSize,
    minH = DEFAULT_LAYOUT_OPTIONS.minH,
    minW = DEFAULT_LAYOUT_OPTIONS.minW,
    resize = DEFAULT_LAYOUT_OPTIONS.resize,
    colors,
    className,
    style,
    renderCell,
    onUpdateLayouts,
  } = props

  const hostRef = useRef<HTMLDivElement>(null)
  const coreRef = useRef<LayoutInstance<T> | null>(null)
  const updateHandlerRef = useRef(onUpdateLayouts)
  updateHandlerRef.current = onUpdateLayouts

  const [targets, setTargets] = useState<Map<LayoutItem['id'], HTMLElement>>(() => new Map())

  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    let active = true

    const handleCellMount = ({ item, contentEl }: CellRenderContext<T>) => {
      if (!active) return
      setTargets((prev) => {
        const next = new Map(prev)
        next.set(item.id, contentEl)
        return next
      })
    }

    const handleCellUnmount = ({ item }: CellRenderContext<T>) => {
      if (!active) return
      setTargets((prev) => {
        if (!prev.has(item.id)) return prev
        const next = new Map(prev)
        next.delete(item.id)
        return next
      })
    }

    const instance = createLayout(host, {
      layouts: props.layouts,
      maxSize,
      minH,
      minW,
      resize,
      colors,
      onUpdateLayouts: (next) => updateHandlerRef.current?.(next),
      onCellMount: handleCellMount,
      onCellUnmount: handleCellUnmount,
    })
    coreRef.current = instance

    return () => {
      active = false
      coreRef.current = null
      instance.destroy()
    }
    // 仅首次挂载创建内核，后续 props 变化由下方 effect 同步
  }, [])

  const prevLayoutsRef = useRef(layouts)
  useEffect(() => {
    if (prevLayoutsRef.current === layouts) return
    prevLayoutsRef.current = layouts
    coreRef.current?.setLayouts(layouts)
  }, [layouts])

  const prevOptionsRef = useRef({ maxSize, minH, minW, resize, colors })
  useEffect(() => {
    const prev = prevOptionsRef.current
    if (
      prev.maxSize === maxSize &&
      prev.minH === minH &&
      prev.minW === minW &&
      prev.resize === resize &&
      prev.colors === colors
    ) {
      return
    }
    prevOptionsRef.current = { maxSize, minH, minW, resize, colors }
    coreRef.current?.setOptions({ maxSize, minH, minW, resize, colors })
  }, [maxSize, minH, minW, resize, colors])

  useImperativeHandle(
    ref,
    () => ({
      getLayouts: () => coreRef.current?.getLayouts() ?? [],
      addLayout: (item?: T) => coreRef.current?.addLayout(item) ?? false,
      delLayout: (item: Pick<T, 'id' | 'rowIndexNo' | 'columnIndexNo' | 'height'>) =>
        coreRef.current?.delLayout(item) ?? [],
      updateRowsHeight: (nextLayouts: T[], h: number, exceptRowIndex?: number) =>
        coreRef.current ? coreRef.current.updateRowsHeight(nextLayouts, h, exceptRowIndex) : nextLayouts,
      getCellContent: (id: LayoutItem['id']) => coreRef.current?.getCellContent(id) ?? null,
    }),
    [],
  )

  const itemById = new Map<LayoutItem['id'], T>()
  layouts.forEach((item) => itemById.set(item.id, item))

  return (
    <>
      <div
        ref={hostRef}
        className={['tessellayout', !resize && 'is-readonly', className].filter(Boolean).join(' ')}
        style={style}
      />
      {renderCell
        ? Array.from(targets.entries()).map(([id, contentEl]) => {
            const item = itemById.get(id)
            if (!item) return null
            return createPortal(<Fragment key={String(id)}>{renderCell(item)}</Fragment>, contentEl)
          })
        : null}
    </>
  )
}

export const TileLayout = forwardRef(TileLayoutInner) as <T extends LayoutItem = LayoutItem>(
  props: TileLayoutProps<T> & { ref?: Ref<TileLayoutHandle<T>> },
) => ReactElement
