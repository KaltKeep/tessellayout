<script setup lang="ts">
import { computed, ref } from 'vue'
import type { LayoutColors } from 'tessellayout'
import { TileLayout } from 'tessellayout/vue'
import { MAX_PANELS, cloneInitialLayouts, createPanelItem, customDemoColors, type DemoItem } from '../../shared/layouts'

interface LayoutExpose {
  addLayout: (item?: DemoItem) => DemoItem[] | false
  delLayout: (item: DemoItem) => DemoItem[]
  updateRowsHeight: (layouts: DemoItem[], h: number, exceptRowIndex?: number) => DemoItem[]
}

const layouts = ref<DemoItem[]>(cloneInitialLayouts())
const layoutRef = ref<LayoutExpose | null>(null)
const customTheme = ref(false)
const colors = computed<LayoutColors | undefined>(() => (customTheme.value ? customDemoColors : undefined))
let nextSequence = layouts.value.length + 1

function handleUpdateLayouts(next: DemoItem[]): void {
  layouts.value = next
}

function addPanel(): void {
  const next = layoutRef.value?.addLayout(createPanelItem(nextSequence))
  if (!next) return
  nextSequence += 1
  layouts.value = next
}

function removePanel(item: DemoItem): void {
  const next = layoutRef.value?.delLayout(item)
  if (!next) return
  layouts.value = next
}

function resetLayout(): void {
  layouts.value = cloneInitialLayouts()
}
</script>

<template>
  <main class="demo-page">
    <header class="demo-header">
      <h1 class="demo-title">Tessellayout</h1>
      <p class="demo-subtitle">Vue 3 example. Drag a panel header to reorder, drag a divider to resize.</p>
    </header>

    <section aria-label="Layout demo">
      <div class="demo-toolbar">
        <button
          type="button"
          class="demo-button demo-button--primary"
          :disabled="layouts.length >= MAX_PANELS"
          @click="addPanel"
        >
          Add panel
        </button>
        <button type="button" class="demo-button" @click="resetLayout">Reset</button>
        <button type="button" class="demo-button" @click="customTheme = !customTheme">
          {{ customTheme ? 'Default colors' : 'Custom colors' }}
        </button>
        <span class="demo-meta">{{ layouts.length }} / {{ MAX_PANELS }} panels</span>
      </div>

      <TileLayout
        ref="layoutRef"
        class="demo-canvas"
        :layouts="layouts"
        :colors="colors"
        :max-size="MAX_PANELS"
        :min-h="0.15"
        :min-w="0.15"
        @update-layouts="handleUpdateLayouts"
      >
        <template v-for="item in layouts" :key="item.id" #[item.id]>
          <article class="demo-panel">
            <div class="demo-panel__bar">
              <header
                class="demo-panel__handle"
                data-tessellayout-action="drop"
                :data-row-index="item.rowIndexNo"
                :data-col-index="item.columnIndexNo"
                :data-drag-title="item.title"
              >
                <span class="demo-panel__grip" aria-hidden="true"></span>
                <h2 class="demo-panel__title">{{ item.title }}</h2>
              </header>
              <button type="button" class="demo-panel__remove" @click="removePanel(item)">Remove</button>
            </div>
            <div class="demo-panel__body"></div>
          </article>
        </template>
      </TileLayout>
    </section>
  </main>
</template>
