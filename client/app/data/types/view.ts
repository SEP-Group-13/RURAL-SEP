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

// The chart's metric: 'count' counts participants per value. An 'average' metric (the average of
// a numeric column per value) needs an API endpoint that does not exist yet.
export type ViewChartMetric = 'count'

// A chart shown on the visualization page, kept as part of the view's settings. The year series
// of a band column are not stored: they follow from the view's selected years.
export interface ViewChart {
  id: string
  type: ViewChartType
  xColumnKey: string
  /** Only used by 'histogram' charts; the bin width is set by the user. */
  binWidth: number
  metric: ViewChartMetric
}

export interface ViewSettings extends ViewQuery {
  id: string
  name: string
  charts: ViewChart[]
}
