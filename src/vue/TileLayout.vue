<script lang="ts" setup generic="T extends LayoutItem">
import { onActivated, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { DEFAULT_LAYOUT_OPTIONS } from '../constants'
import { createLayout } from '../dom/createLayout'
import type { CellRenderContext, LayoutColors, LayoutInstance, LayoutItem } from '../types'

defineOptions({
  name: 'TileLayout',
  inheritAttrs: false,
})

const props = withDefaults(
  defineProps<{
    layouts: T[]
    maxSize?: number
    minH?: number
    minW?: number
    resize?: boolean
    colors?: LayoutColors
  }>(),
  {
    maxSize: DEFAULT_LAYOUT_OPTIONS.maxSize,
    minH: DEFAULT_LAYOUT_OPTIONS.minH,
    minW: DEFAULT_LAYOUT_OPTIONS.minW,
    resize: DEFAULT_LAYOUT_OPTIONS.resize,
  },
)

const emit = defineEmits<{
  (e: 'update-layouts', layouts: T[]): void
}>()

interface CellTarget {
  id: LayoutItem['id']
  el: HTMLElement
}

const rootEl = ref<HTMLDivElement | null>(null)
const targets = shallowRef<CellTarget[]>([])
const core = shallowRef<LayoutInstance<T> | null>(null)
let disposed = false

const removeTarget = (id: LayoutItem['id']) => {
  targets.value = targets.value.filter((target) => target.id !== id)
}

const handleCellMount = ({ item, contentEl }: CellRenderContext<T>) => {
  if (disposed) return
  const next = targets.value.filter((target) => target.id !== item.id)
  next.push({ id: item.id, el: contentEl })
  targets.value = next
}

const handleCellUnmount = ({ item }: CellRenderContext<T>) => {
  if (disposed) return
  removeTarget(item.id)
}

onMounted(() => {
  if (!rootEl.value) return
  core.value = createLayout(rootEl.value, {
    layouts: props.layouts,
    maxSize: props.maxSize,
    minH: props.minH,
    minW: props.minW,
    resize: props.resize,
    colors: props.colors,
    onUpdateLayouts: (layouts) => emit('update-layouts', layouts),
    onCellMount: handleCellMount,
    onCellUnmount: handleCellUnmount,
  })
})

watch(
  () => props.layouts,
  (layouts) => {
    core.value?.setLayouts(layouts)
  },
  { deep: true },
)

watch(
  () => [props.maxSize, props.minH, props.minW, props.resize] as const,
  ([maxSize, minH, minW, resize]) => {
    core.value?.setOptions({ maxSize, minH, minW, resize })
  },
)

watch(
  () => props.colors,
  (colors) => {
    core.value?.setOptions({ colors })
  },
  { deep: true },
)

onBeforeUnmount(() => {
  disposed = true
  core.value?.destroy()
  core.value = null
  targets.value = []
})

const addLayout = (item?: T) => core.value?.addLayout(item) ?? false
const delLayout = (item: Pick<T, 'id' | 'rowIndexNo' | 'columnIndexNo' | 'height'>) => core.value?.delLayout(item) ?? []
const updateRowsHeight = (layouts: T[], h: number, exceptRowIndex?: number) =>
  core.value ? core.value.updateRowsHeight(layouts, h, exceptRowIndex) : layouts

defineExpose({ addLayout, delLayout, updateRowsHeight })

const simulateMouseMove = (x: number, y: number) => {
  const event = new MouseEvent('mousemove', {
    view: window,
    bubbles: true,
    cancelable: true,
    clientX: x,
    clientY: y,
  })
  document.dispatchEvent(event)
}

onActivated(() => {
  simulateMouseMove(100, 100)
})
</script>

<template>
  <div ref="rootEl" v-bind="$attrs" :class="['tessellayout', { 'is-readonly': !props.resize }]"></div>
  <Teleport v-for="target in targets" :key="String(target.id)" :to="target.el">
    <slot :name="String(target.id)"></slot>
  </Teleport>
</template>
