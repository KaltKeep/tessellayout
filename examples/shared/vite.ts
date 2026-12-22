import { fileURLToPath } from 'node:url'
import type { Alias } from 'vite'

const resolveFromRoot = (path: string): string => fileURLToPath(new URL(`../../${path}`, import.meta.url))

/** 示例工程在仓库内运行时映射到源码；实际项目安装 tessellayout 后无需这些别名 */
export const tessellayoutAliases: Alias[] = [
  { find: /^tessellayout\/vue$/, replacement: resolveFromRoot('src/vue/index.ts') },
  { find: /^tessellayout\/react$/, replacement: resolveFromRoot('src/react/index.ts') },
  { find: /^tessellayout\/style\.css$/, replacement: resolveFromRoot('src/style.css') },
  { find: /^tessellayout$/, replacement: resolveFromRoot('src/index.ts') },
]
