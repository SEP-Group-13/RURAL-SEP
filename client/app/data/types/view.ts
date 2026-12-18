import type { Column } from './column'
import type { Filter } from './filter'

export type YearSelection = 'all' | number[]

export type SortDirection = 'asc' | 'desc'

export interface SortRule {
  columnKey: string
  direction: SortDirection
}

export interface ViewQuery {
  columns: Column[]
  filters: Filter[]
  sort: SortRule | null
  selectedYears: YearSelection

  excludedIds: string[]
}

export type ViewChartType = 'bar' | 'line' | 'pie' | 'histogram'

// The chart's metric: 'count' counts participants per value.
export type ViewChartMetric = 'count'

// A chart shown on the visualization page, kept as part of the view's settings.
export interface ViewChart {
  id: string
  type: ViewChartType
  xColumnKey: string
  binWidth: number // only used by histograms
  metric: ViewChartMetric
}

export interface ViewSettings extends ViewQuery {
  id: string
  name: string
  charts: ViewChart[]
}
