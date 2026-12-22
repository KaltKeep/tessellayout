import type { LayoutColors, LayoutItem } from 'tessellayout'

export interface DemoItem extends LayoutItem {
  title: string
}

export const MAX_PANELS = 10

export const customDemoColors: LayoutColors = {
  border: '#d8d2c4',
  text: '#1d1c1a',
  resize: '#7c5cff',
  drag: '#0d9488',
  dragThumb: '#0d9488',
  dragThumbText: '#ffffff',
}

export const initialLayouts: DemoItem[] = [
  { id: 'panel-1', rowIndexNo: 0, columnIndexNo: 0, width: 0.58, height: 0.55, title: 'Panel A' },
  { id: 'panel-2', rowIndexNo: 0, columnIndexNo: 1, width: 0.42, height: 0.55, title: 'Panel B' },
  { id: 'panel-3', rowIndexNo: 1, columnIndexNo: 0, width: 1, height: 0.45, title: 'Panel C' },
]

export const cloneInitialLayouts = (): DemoItem[] => initialLayouts.map((item) => ({ ...item }))

const panelTitle = (sequence: number): string => `Panel ${String.fromCharCode(65 + ((sequence - 1) % 26))}`

export const createPanelItem = (sequence: number): DemoItem => ({
  id: `panel-${sequence}`,
  rowIndexNo: 0,
  columnIndexNo: 0,
  width: 1,
  height: 1,
  title: panelTitle(sequence),
})
