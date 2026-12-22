# tessellayout

English | [简体中文](./README.md)

GitHub: [KaltKeep/tessellayout](https://github.com/KaltKeep/tessellayout)

Live examples: [Overview](https://kaltkeep.github.io/tessellayout/) · [Vanilla TypeScript](https://kaltkeep.github.io/tessellayout/vanilla/) · [Vue 3](https://kaltkeep.github.io/tessellayout/vue/) · [React](https://kaltkeep.github.io/tessellayout/react/)

A proportional grid layout engine written in TypeScript for the native DOM, with drag-to-reorder, drag-to-resize and dynamic add/remove support, plus optional Vue 3 and React adapters.

## Features

- Framework-agnostic native DOM core with zero runtime dependencies
- Layout items use 0-1 ratio widths and heights and automatically fill the container
- Drag panel headers to reorder, drag dividers to resize, with live drop guide and drag thumb feedback
- Configurable `maxSize`, `minH`, `minW` and `resize`, up to 10 layout items
- Theme colors configured through `colors`, defaulting to blue for resizing and orange for dragging
- Optional `tessellayout/vue` and `tessellayout/react` subpath adapters in the same package
- Full TypeScript types, unit tests and vanilla / Vue / React examples

## Install

```bash
npm install tessellayout
```

Vue 3 and React are optional peer dependencies, only required when using the matching adapter:

```bash
npm install vue
# or
npm install react react-dom
```

## Quick Start

### Native TypeScript

```ts
import { createLayout, type LayoutInstance, type LayoutItem } from 'tessellayout'
import 'tessellayout/style.css'

interface PanelItem extends LayoutItem {
  title: string
}

const container = document.getElementById('layout')!
let layouts: PanelItem[] = [
  { id: 'a', rowIndexNo: 0, columnIndexNo: 0, width: 0.6, height: 1, title: 'Panel A' },
  { id: 'b', rowIndexNo: 0, columnIndexNo: 1, width: 0.4, height: 1, title: 'Panel B' },
]

let layout: LayoutInstance<PanelItem>
layout = createLayout<PanelItem>(container, {
  layouts,
  maxSize: 10,
  minH: 0.1,
  minW: 0.1,
  resize: true,
  colors: {
    resize: '#3b82f6',
    drag: '#f59e0b',
  },
  renderCell: ({ item, contentEl }) => {
    contentEl.textContent = item.title

    const handle = document.createElement('header')
    handle.dataset.tessellayoutAction = 'drop'
    handle.dataset.rowIndex = String(item.rowIndexNo)
    handle.dataset.colIndex = String(item.columnIndexNo)
    handle.dataset.dragTitle = item.title
    contentEl.prepend(handle)

    return () => handle.remove()
  },
  onUpdateLayouts: (next) => {
    layouts = next
    layout.setLayouts(next)
  },
})

// Call when no longer needed
// layout.destroy()
```

### Vue 3

```ts
// main.ts
import 'tessellayout/style.css'
```

```vue
<script setup lang="ts">
import { ref } from 'vue'
import type { LayoutColors, LayoutItem } from 'tessellayout'
import { TileLayout } from 'tessellayout/vue'

interface PanelItem extends LayoutItem {
  title: string
}

const layouts = ref<PanelItem[]>([
  { id: 'a', rowIndexNo: 0, columnIndexNo: 0, width: 0.6, height: 1, title: 'Panel A' },
  { id: 'b', rowIndexNo: 0, columnIndexNo: 1, width: 0.4, height: 1, title: 'Panel B' },
])

const colors: LayoutColors = { resize: '#3b82f6', drag: '#f59e0b' }

function handleUpdateLayouts(next: PanelItem[]) {
  layouts.value = next
}
</script>

<template>
  <TileLayout
    :layouts="layouts"
    :colors="colors"
    :max-size="10"
    :min-h="0.1"
    :min-w="0.1"
    @update-layouts="handleUpdateLayouts"
  >
    <template v-for="item in layouts" :key="item.id" #[item.id]>
      <article class="panel">
        <header
          data-tessellayout-action="drop"
          :data-row-index="item.rowIndexNo"
          :data-col-index="item.columnIndexNo"
          :data-drag-title="item.title"
        >
          {{ item.title }}
        </header>
      </article>
    </template>
  </TileLayout>
</template>
```

### React

```tsx
import { useRef, useState } from 'react'
import type { LayoutItem } from 'tessellayout'
import { TileLayout, type TileLayoutHandle } from 'tessellayout/react'
import 'tessellayout/style.css'

interface PanelItem extends LayoutItem {
  title: string
}

export function Demo() {
  const [layouts, setLayouts] = useState<PanelItem[]>([
    { id: 'a', rowIndexNo: 0, columnIndexNo: 0, width: 0.6, height: 1, title: 'Panel A' },
    { id: 'b', rowIndexNo: 0, columnIndexNo: 1, width: 0.4, height: 1, title: 'Panel B' },
  ])
  const layoutRef = useRef<TileLayoutHandle<PanelItem>>(null)

  return (
    <TileLayout
      ref={layoutRef}
      layouts={layouts}
      colors={{ resize: '#3b82f6', drag: '#f59e0b' }}
      onUpdateLayouts={setLayouts}
      renderCell={(item) => (
        <article>
          <header
            data-tessellayout-action="drop"
            data-row-index={item.rowIndexNo}
            data-col-index={item.columnIndexNo}
            data-drag-title={item.title}
          >
            {item.title}
          </header>
        </article>
      )}
    />
  )
}
```

## Data Structure

Each layout item implements `LayoutItem` with 0-1 ratio sizes:

| Field           | Type               | Description                                             |
| --------------- | ------------------ | ------------------------------------------------------- |
| `id`            | `string \| number` | Unique id used for DOM reuse and slot lookup            |
| `rowIndexNo`    | `number`           | Row index                                               |
| `columnIndexNo` | `number`           | Column index                                            |
| `width`         | `number`           | Column width ratio; widths in a row are normalized to 1 |
| `height`        | `number`           | Row height ratio; row heights should sum to 1           |

Extra business fields are preserved as-is during layout changes.

## Native API

### `createLayout(element, options)`

The given element is used as the layout root (it receives the `.tessellayout` class), and its existing content is replaced on initialization.

| Option            | Type                                | Default         | Description                                                          |
| ----------------- | ----------------------------------- | --------------- | -------------------------------------------------------------------- |
| `layouts`         | `T[]`                               | required        | Initial layout items                                                 |
| `maxSize`         | `number`                            | `10`            | Maximum number of layout items, capped at 10                         |
| `minH`            | `number`                            | `0.1`           | Minimum row height ratio                                             |
| `minW`            | `number`                            | `0.1`           | Minimum column width ratio                                           |
| `resize`          | `boolean`                           | `true`          | Enable drag reorder and resizing; `false` makes it read-only         |
| `colors`          | `LayoutColors`                      | see color table | Theme colors                                                         |
| `renderCell`      | `(context) => void \| (() => void)` | -               | Cell content renderer called on mount; may return a cleanup function |
| `onUpdateLayouts` | `(layouts: T[]) => void`            | -               | Called after resize or drop ends                                     |
| `onCellMount`     | `(context) => void`                 | -               | Called after a cell content container is created                     |
| `onCellUnmount`   | `(context) => void`                 | -               | Called before a cell is removed                                      |

`context` contains `{ item, contentEl, rowIndex, colIndex }`. Cells are reused by `item.id`, and `renderCell` is only called on first mount; call `getCellContent(id)` to update cell content manually later.

### Instance Methods

| Method                                          | Description                                                                   |
| ----------------------------------------------- | ----------------------------------------------------------------------------- |
| `getLayouts()`                                  | Get a copy of the current internal layout cache                               |
| `setLayouts(layouts)`                           | Replace layout data and re-render                                             |
| `setOptions(patch)`                             | Update options or callbacks, including `layouts`                              |
| `addLayout(item?)`                              | Return layouts with a new row appended, or `false` when `maxSize` is exceeded |
| `delLayout(item)`                               | Return layouts with the given item removed                                    |
| `updateRowsHeight(layouts, h, exceptRowIndex?)` | Return layouts with row heights adjusted by `h`                               |
| `getCellContent(id)`                            | Get the content container of a cell                                           |
| `destroy()`                                     | Remove DOM, listeners and internal state                                      |

`addLayout`, `delLayout` and `updateRowsHeight` do not mutate the internal cache directly; pass their return value to `setLayouts` to apply it.

### Colors: `colors`

All fields are optional and fall back to these defaults:

| Field           | Default   | Description                   |
| --------------- | --------- | ----------------------------- |
| `resize`        | `#3b82f6` | Resize handle highlight color |
| `drag`          | `#f59e0b` | Drop guide color              |
| `dragThumb`     | `#f97316` | Drag thumb background         |
| `dragThumbText` | `#ffffff` | Drag thumb text color         |
| `border`        | `#e2e8f0` | Layout border color           |
| `text`          | `#1e293b` | Text color                    |

The core writes these values to internal variables on the root element for styling; consumers only pass `colors` configuration.

## Drag Contract & Styling

- An element used as a drag handle must have:
  - `data-tessellayout-action="drop"`
  - `data-row-index`: current `rowIndexNo`
  - `data-col-index`: current `columnIndexNo`
  - `data-drag-title` (optional): text shown in the drag thumb
- Clicking child elements inside the handle also starts dragging
- Row and column resize handles are generated automatically:
  - `.tessellayout__resize.tessellayout__resize--row`
  - `.tessellayout__resize.tessellayout__resize--col`
- Class names:
  - `.tessellayout`: root element
  - `.tessellayout.is-readonly`: read-only state
  - `.tessellayout__content`: layout content wrapper
  - `.tessellayout__row`, `.tessellayout__col`, `.tessellayout__cell`: rows, columns and cell content containers
  - `.tessellayout__drop-thumb`, `.tessellayout__drop-guide`: drag thumb and drop guide
- Import the stylesheet once: `import 'tessellayout/style.css'`

## Adapter APIs

### Vue 3: `tessellayout/vue`

`TileLayout` is available as both a named and default export.

| Name                                   | Type                                           | Description                           |
| -------------------------------------- | ---------------------------------------------- | ------------------------------------- |
| `layouts`                              | `T[]`                                          | Layout data                           |
| `maxSize` / `minH` / `minW` / `resize` | same as native                                 | Defaults match native options         |
| `colors`                               | `LayoutColors`                                 | Theme colors                          |
| `@update-layouts`                      | `(layouts: T[]) => void`                       | Layout change event                   |
| Named slot                             | `#[item.id]`                                   | Render cell content by layout item id |
| Exposed methods                        | `addLayout` / `delLayout` / `updateRowsHeight` | Call through a component `ref`        |

### React: `tessellayout/react`

Exports `TileLayout` along with the `TileLayoutProps` and `TileLayoutHandle` types.

| Name                                   | Type                     | Description                                                                              |
| -------------------------------------- | ------------------------ | ---------------------------------------------------------------------------------------- |
| `layouts`                              | `T[]`                    | Layout data                                                                              |
| `maxSize` / `minH` / `minW` / `resize` | same as native           | Defaults match native options                                                            |
| `colors`                               | `LayoutColors`           | Theme colors                                                                             |
| `renderCell`                           | `(item: T) => ReactNode` | Render cell content through a portal                                                     |
| `onUpdateLayouts`                      | `(layouts: T[]) => void` | Layout change callback                                                                   |
| `className` / `style`                  | -                        | Forwarded to the layout root                                                             |
| `ref`                                  | `TileLayoutHandle<T>`    | Exposes `getLayouts` / `addLayout` / `delLayout` / `updateRowsHeight` / `getCellContent` |

## Examples

Three runnable examples are included, all using a unified minimal English UI:

```bash
npm install
npm run example:vanilla   # http://localhost:5173
npm run example:vue       # http://localhost:5174
npm run example:react     # http://localhost:5175
```

Example folders:

- `examples/vanilla`: native TypeScript usage
- `examples/vue`: Vue 3 named slots usage
- `examples/react`: React portal usage

In this repository the examples alias `tessellayout` to `src`; in a real project simply install `tessellayout` and import it by package name.

## License

MIT © KaltKeep
