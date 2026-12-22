import { useRef, useState } from 'react'
import { TileLayout, type TileLayoutHandle } from 'tessellayout/react'
import { MAX_PANELS, cloneInitialLayouts, createPanelItem, customDemoColors, type DemoItem } from '../../shared/layouts'

export default function App() {
  const [layouts, setLayouts] = useState<DemoItem[]>(() => cloneInitialLayouts())
  const [customTheme, setCustomTheme] = useState(false)
  const layoutRef = useRef<TileLayoutHandle<DemoItem>>(null)
  const nextSequenceRef = useRef(layouts.length + 1)

  const addPanel = () => {
    const next = layoutRef.current?.addLayout(createPanelItem(nextSequenceRef.current))
    if (!next) return
    nextSequenceRef.current += 1
    setLayouts(next)
  }

  const removePanel = (item: DemoItem) => {
    const next = layoutRef.current?.delLayout(item)
    if (!next) return
    setLayouts(next)
  }

  const resetLayout = () => {
    setLayouts(cloneInitialLayouts())
  }

  return (
    <main className="demo-page">
      <header className="demo-header">
        <h1 className="demo-title">Tessellayout</h1>
        <p className="demo-subtitle">React example. Drag a panel header to reorder, drag a divider to resize.</p>
      </header>

      <section aria-label="Layout demo">
        <div className="demo-toolbar">
          <button
            type="button"
            className="demo-button demo-button--primary"
            disabled={layouts.length >= MAX_PANELS}
            onClick={addPanel}
          >
            Add panel
          </button>
          <button type="button" className="demo-button" onClick={resetLayout}>
            Reset
          </button>
          <button type="button" className="demo-button" onClick={() => setCustomTheme((value) => !value)}>
            {customTheme ? 'Default colors' : 'Custom colors'}
          </button>
          <span className="demo-meta">
            {layouts.length} / {MAX_PANELS} panels
          </span>
        </div>

        <TileLayout
          ref={layoutRef}
          className="demo-canvas"
          layouts={layouts}
          colors={customTheme ? customDemoColors : undefined}
          maxSize={MAX_PANELS}
          minH={0.15}
          minW={0.15}
          onUpdateLayouts={setLayouts}
          renderCell={(item) => (
            <article className="demo-panel">
              <div className="demo-panel__bar">
                <header
                  className="demo-panel__handle"
                  data-tessellayout-action="drop"
                  data-row-index={item.rowIndexNo}
                  data-col-index={item.columnIndexNo}
                  data-drag-title={item.title}
                >
                  <span className="demo-panel__grip" aria-hidden="true" />
                  <h2 className="demo-panel__title">{item.title}</h2>
                </header>
                <button type="button" className="demo-panel__remove" onClick={() => removePanel(item)}>
                  Remove
                </button>
              </div>
              <div className="demo-panel__body" />
            </article>
          )}
        />
      </section>
    </main>
  )
}
