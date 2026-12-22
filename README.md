# tessellayout

[English](./README.en.md) | 简体中文

GitHub: [KaltKeep/tessellayout](https://github.com/KaltKeep/tessellayout)

在线示例：[入口](https://kaltkeep.github.io/tessellayout/) · [Vanilla TypeScript](https://kaltkeep.github.io/tessellayout/vanilla/) · [Vue 3](https://kaltkeep.github.io/tessellayout/vue/) · [React](https://kaltkeep.github.io/tessellayout/react/)

一个原生 TypeScript 编写的比例化网格布局引擎：支持拖拽换位、拖边缩放与动态增删布局块，并提供可选的 Vue 3 与 React 适配层。

## 特性

- 原生 DOM 内核，零运行时依赖，不绑定任何框架
- 布局块使用 0-1 比例描述宽高，自动归一铺满容器
- 拖拽面板标题栏换位，拖拽分隔线缩放，实时辅助线与悬浮标题反馈
- 支持 `maxSize`、`minH`、`minW`、`resize` 配置，最多 10 个布局块
- 通过 `colors` 配置主题色，默认缩放蓝色、拖动橘黄色
- 同包提供 `tessellayout/vue` 与 `tessellayout/react` 子路径适配层
- 完整 TypeScript 类型、单元测试与 vanilla / Vue / React 示例

## 安装

```bash
npm install tessellayout
```

Vue 3 或 React 为可选 peer 依赖，仅在对应适配层中使用时才需要安装：

```bash
npm install vue
# 或
npm install react react-dom
```

## 快速开始

### 原生 TypeScript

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

// 需要时销毁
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

## 数据结构

每个布局块实现 `LayoutItem`，宽高均为 0-1 比例值：

| 字段            | 类型               | 说明                              |
| --------------- | ------------------ | --------------------------------- |
| `id`            | `string \| number` | 唯一标识，用于 DOM 复用与插槽匹配 |
| `rowIndexNo`    | `number`           | 行索引                            |
| `columnIndexNo` | `number`           | 列索引                            |
| `width`         | `number`           | 列宽比例，同一行之和会归一为 1    |
| `height`        | `number`           | 行高比例，所有行之和应为 1        |

业务方可以扩展任意额外字段，布局变更时字段会原样保留。

## 原生 API

### `createLayout(element, options)`

传入的元素会作为布局根节点（自动添加 `.tessellayout` 类），初始化时会清空其内部原有内容。

| 配置项            | 类型                                | 默认值   | 说明                                           |
| ----------------- | ----------------------------------- | -------- | ---------------------------------------------- |
| `layouts`         | `T[]`                               | 必填     | 初始布局数据                                   |
| `maxSize`         | `number`                            | `10`     | 最多布局块数量，上限 10                        |
| `minH`            | `number`                            | `0.1`    | 行高最小值（比例）                             |
| `minW`            | `number`                            | `0.1`    | 列宽最小值（比例）                             |
| `resize`          | `boolean`                           | `true`   | 是否允许拖拽换位与缩放，`false` 时为只读       |
| `colors`          | `LayoutColors`                      | 见配色表 | 主题配色                                       |
| `renderCell`      | `(context) => void \| (() => void)` | -        | 单元格内容渲染函数，挂载时调用，可返回清理函数 |
| `onUpdateLayouts` | `(layouts: T[]) => void`            | -        | 缩放或拖放结束后触发                           |
| `onCellMount`     | `(context) => void`                 | -        | 单元格内容容器创建后触发                       |
| `onCellUnmount`   | `(context) => void`                 | -        | 单元格移除前触发                               |

`context` 包含 `{ item, contentEl, rowIndex, colIndex }`。单元格按 `item.id` 复用，`renderCell` 仅在单元格首次挂载时调用；后续需要手动更新内容时可通过实例的 `getCellContent(id)` 获取容器。

### 实例方法

| 方法                                            | 说明                                                  |
| ----------------------------------------------- | ----------------------------------------------------- |
| `getLayouts()`                                  | 获取当前内部布局缓存副本                              |
| `setLayouts(layouts)`                           | 写入新的布局数据并重新渲染                            |
| `setOptions(patch)`                             | 更新配置项或回调，支持传入 `layouts`                  |
| `addLayout(item?)`                              | 返回新增一行后的布局数组；超过 `maxSize` 返回 `false` |
| `delLayout(item)`                               | 返回删除指定布局块后的布局数组                        |
| `updateRowsHeight(layouts, h, exceptRowIndex?)` | 根据行高变化量计算新的布局数组                        |
| `getCellContent(id)`                            | 获取对应单元格的内容容器                              |
| `destroy()`                                     | 移除 DOM、事件监听与内部状态                          |

`addLayout`、`delLayout` 与 `updateRowsHeight` 不会直接修改内部缓存，通常将返回值交给 `setLayouts` 应用。

### 配色配置 `colors`

所有字段均可选，未配置时使用默认值：

| 字段            | 默认值    | 说明               |
| --------------- | --------- | ------------------ |
| `resize`        | `#3b82f6` | 缩放把手高亮颜色   |
| `drag`          | `#f59e0b` | 拖拽辅助线颜色     |
| `dragThumb`     | `#f97316` | 拖拽悬浮块背景色   |
| `dragThumbText` | `#ffffff` | 拖拽悬浮块文字颜色 |
| `border`        | `#e2e8f0` | 布局边框颜色       |
| `text`          | `#1e293b` | 文本颜色           |

内核会将配置写入根元素内部变量供样式使用，使用方只需通过 `colors` 传入配置。

## 拖拽与样式约定

- 面板内需要作为拖拽手柄的元素必须带有：
  - `data-tessellayout-action="drop"`
  - `data-row-index`：当前 `rowIndexNo`
  - `data-col-index`：当前 `columnIndexNo`
  - `data-drag-title`（可选）：拖拽时悬浮块显示的文字
- 点击手柄内部子元素同样可以触发拖拽
- 行/列分隔线由内核自动生成：
  - `.tessellayout__resize.tessellayout__resize--row`
  - `.tessellayout__resize.tessellayout__resize--col`
- 样式类名：
  - `.tessellayout`：根节点
  - `.tessellayout.is-readonly`：只读状态
  - `.tessellayout__content`：内容容器
  - `.tessellayout__row`、`.tessellayout__col`、`.tessellayout__cell`：行、列与单元格内容容器
  - `.tessellayout__drop-thumb`、`.tessellayout__drop-guide`：拖拽悬浮块与辅助线
- 样式需要手动引入一次：`import 'tessellayout/style.css'`

## 适配层 API

### Vue 3：`tessellayout/vue`

命名导出与默认导出均为 `TileLayout`。

| 名称                                   | 类型                                           | 说明                         |
| -------------------------------------- | ---------------------------------------------- | ---------------------------- |
| `layouts`                              | `T[]`                                          | 布局数据                     |
| `maxSize` / `minH` / `minW` / `resize` | 同原生配置                                     | 默认值同原生配置             |
| `colors`                               | `LayoutColors`                                 | 主题配色                     |
| `@update-layouts`                      | `(layouts: T[]) => void`                       | 布局变更事件                 |
| 具名插槽                               | `#[item.id]`                                   | 按布局块 `id` 渲染单元格内容 |
| 暴露方法                               | `addLayout` / `delLayout` / `updateRowsHeight` | 通过组件 `ref` 调用          |

### React：`tessellayout/react`

导出 `TileLayout` 以及类型 `TileLayoutProps`、`TileLayoutHandle`。

| 名称                                   | 类型                     | 说明                                                                                  |
| -------------------------------------- | ------------------------ | ------------------------------------------------------------------------------------- |
| `layouts`                              | `T[]`                    | 布局数据                                                                              |
| `maxSize` / `minH` / `minW` / `resize` | 同原生配置               | 默认值同原生配置                                                                      |
| `colors`                               | `LayoutColors`           | 主题配色                                                                              |
| `renderCell`                           | `(item: T) => ReactNode` | 通过 Portal 渲染单元格内容                                                            |
| `onUpdateLayouts`                      | `(layouts: T[]) => void` | 布局变更回调                                                                          |
| `className` / `style`                  | -                        | 透传到布局根节点                                                                      |
| `ref`                                  | `TileLayoutHandle<T>`    | 暴露 `getLayouts` / `addLayout` / `delLayout` / `updateRowsHeight` / `getCellContent` |

## 示例

仓库内置三个可运行示例，均使用统一的英文极简界面：

```bash
npm install
npm run example:vanilla   # http://localhost:5173
npm run example:vue       # http://localhost:5174
npm run example:react     # http://localhost:5175
```

示例目录：

- `examples/vanilla`：原生 TypeScript 用法
- `examples/vue`：Vue 3 具名插槽用法
- `examples/react`：React Portal 用法

示例在仓库内通过别名映射到 `src` 源码；实际项目安装 `tessellayout` 后直接按包名引入即可。

## License

MIT © KaltKeep
