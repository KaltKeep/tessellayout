import type { DropSite, LayoutRow } from '../types'

export type LayoutStyle = Record<string, string>

/** 将比例值转为百分比字符串 */
export function floatToPercentage(num: number): string {
  return `${num * 100}%`
}

/** 拖拽跟随缩略块的位置样式 */
export function getThumbStyle(x: number, y: number): LayoutStyle {
  return {
    left: `${x}px`,
    top: `${y}px`,
  }
}

export interface GuideStyleInput {
  isOutside: boolean
  site: DropSite | null
  rows: readonly LayoutRow[]
}

/** 拖拽落点辅助线样式 */
export function getGuideStyle({ isOutside, site, rows }: GuideStyleInput): LayoutStyle {
  if (isOutside || !site) {
    return {}
  }
  if (site.isRow) {
    return {
      display: 'block',
      left: '0px',
      top: floatToPercentage(site.topRatio),
      width: '100%',
      height: '1px',
      transform: site.topRatio ? 'translateY(-1px)' : 'none',
    }
  }
  return {
    display: 'block',
    left: floatToPercentage(site.leftRatio),
    top: floatToPercentage(site.topRatio),
    width: '1px',
    height: floatToPercentage(rows[site.endRowIndex].height),
    transform: site.leftRatio ? 'translateX(-1px)' : 'none',
  }
}
