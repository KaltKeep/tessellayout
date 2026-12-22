import { createLayout } from 'tessellayout'
import 'tessellayout/style.css'
import '../shared/demo.css'
import { MAX_PANELS, cloneInitialLayouts, createPanelItem, customDemoColors, type DemoItem } from '../shared/layouts'

const mount = document.querySelector<HTMLDivElement>('#layout-root')
const addButton = document.querySelector<HTMLButtonElement>('#add-panel')
const resetButton = document.querySelector<HTMLButtonElement>('#reset-layout')
const themeButton = document.querySelector<HTMLButtonElement>('#toggle-theme')
const metaEl = document.querySelector<HTMLSpanElement>('#layout-meta')

if (!mount || !addButton || !resetButton || !themeButton || !metaEl) {
  throw new Error('Demo elements are missing')
}

let layouts: DemoItem[] = cloneInitialLayouts()
let nextSequence = layouts.length + 1
let useCustomTheme = false

const layout = createLayout<DemoItem>(mount, {
  layouts,
  maxSize: MAX_PANELS,
  minH: 0.15,
  minW: 0.15,
  resize: true,
  colors: useCustomTheme ? customDemoColors : undefined,
  renderCell: ({ item, contentEl }) => {
    const panel = document.createElement('article')
    panel.className = 'demo-panel'

    const bar = document.createElement('div')
    bar.className = 'demo-panel__bar'

    const handle = document.createElement('header')
    handle.className = 'demo-panel__handle'
    handle.dataset.tessellayoutAction = 'drop'
    handle.dataset.rowIndex = String(item.rowIndexNo)
    handle.dataset.colIndex = String(item.columnIndexNo)
    handle.dataset.dragTitle = item.title

    const grip = document.createElement('span')
    grip.className = 'demo-panel__grip'
    grip.setAttribute('aria-hidden', 'true')

    const title = document.createElement('h2')
    title.className = 'demo-panel__title'
    title.textContent = item.title

    handle.append(grip, title)

    const removeButton = document.createElement('button')
    removeButton.type = 'button'
    removeButton.className = 'demo-panel__remove'
    removeButton.textContent = 'Remove'
    removeButton.addEventListener('click', () => removePanel(item.id))

    const body = document.createElement('div')
    body.className = 'demo-panel__body'

    bar.append(handle, removeButton)
    panel.append(bar, body)
    contentEl.appendChild(panel)

    return () => panel.remove()
  },
  onUpdateLayouts: (next) => {
    applyLayouts(next)
  },
})

function syncHandles(): void {
  layouts.forEach((item) => {
    const content = layout.getCellContent(item.id)
    const handle = content?.querySelector<HTMLElement>('[data-tessellayout-action="drop"]')
    if (!handle) return
    handle.dataset.rowIndex = String(item.rowIndexNo)
    handle.dataset.colIndex = String(item.columnIndexNo)
  })
}

function updateToolbar(): void {
  metaEl.textContent = `${layouts.length} / ${MAX_PANELS} panels`
  addButton.disabled = layouts.length >= MAX_PANELS
  themeButton.textContent = useCustomTheme ? 'Default colors' : 'Custom colors'
}

function applyLayouts(next: DemoItem[]): void {
  layouts = next
  layout.setLayouts(next)
  syncHandles()
  updateToolbar()
}

function addPanel(): void {
  const next = layout.addLayout(createPanelItem(nextSequence))
  if (!next) return
  nextSequence += 1
  applyLayouts(next)
}

function removePanel(id: DemoItem['id']): void {
  const target = layouts.find((item) => item.id === id)
  if (!target) return
  applyLayouts(layout.delLayout(target))
}

function resetLayout(): void {
  applyLayouts(cloneInitialLayouts())
}

addButton.addEventListener('click', addPanel)
resetButton.addEventListener('click', resetLayout)
themeButton.addEventListener('click', () => {
  useCustomTheme = !useCustomTheme
  layout.setOptions({ colors: useCustomTheme ? customDemoColors : undefined })
  updateToolbar()
})

updateToolbar()
