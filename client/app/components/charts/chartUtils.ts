import type { ChartCounts, Column, Histogram } from '~/data'

export type ChartType = 'bar' | 'line' | 'pie'

export interface SeriesData {
  label: string
  data: (number | null)[]
}

export interface ChartData {
  labels: string[]
  datasets: SeriesData[]
}

export const CHART_COLORS: string[] = [
  'rgba(54, 162, 235, 0.6)',
  'rgba(255, 99, 132, 0.6)',
  'rgba(75, 192, 192, 0.6)',
  'rgba(255, 206, 86, 0.6)',
  'rgba(153, 102, 255, 0.6)',
  'rgba(255, 159, 64, 0.6)',
]

// The x column of a chart: the configured one when it still exists in the view, otherwise the
// first column of the kind the chart can use.
export function resolveXColumn(columns: Column[], xColumnKey: string): Column | null {
  let first: Column | null = null
  for (const column of columns) {
    if (column.key === xColumnKey) {
      return column
    }
    if (first === null) {
      first = column
    }
  }
  return first
}

// The x column a new chart starts with: study status if the view has it, else the
// resolveXColumn fallback (first column of the kind the chart can use).
export function defaultXColumnKey(columns: Column[]): string {
  const column = resolveXColumn(columns, 'studyStatus')
  if (column === null) {
    return ''
  }
  return column.key
}

// Builds the chart data from the server's counts: one dataset per series (a band column
// has one series per selected year), with the buckets in the order the server sends them.
export function countsToChartData(counts: ChartCounts | null): ChartData {
  if (counts === null || counts.series.length === 0) {
    return { labels: [], datasets: [] }
  }
  const labels: string[] = []
  for (const bucket of counts.series[0].buckets) {
    labels.push(bucket.label)
  }
  const datasets: SeriesData[] = []
  for (const series of counts.series) {
    let label = 'Participants'
    if (series.year !== null) {
      label = `Participants (${series.year})`
    }
    const data: (number | null)[] = []
    for (const bucket of series.buckets) {
      data.push(bucket.count)
    }
    datasets.push({ label, data })
  }
  return { labels, datasets }
}

// Builds the chart data from the server's histogram: one bin per label, in the order the
// server sends them (bin boundaries are multiples of the bin width).
export function histogramToChartData(histogram: Histogram | null): ChartData {
  if (histogram === null || histogram.series.length === 0) {
    return { labels: [], datasets: [] }
  }
  const labels: string[] = []
  const data: (number | null)[] = []
  for (const bin of histogram.series[0].bins) {
    labels.push(`${bin.lowerBound} - ${bin.lowerBound + histogram.binWidth}`)
    data.push(bin.count)
  }
  return { labels, datasets: [{ label: 'Participants', data }] }
}
