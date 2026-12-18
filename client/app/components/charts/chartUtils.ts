import type { ChartCounts, Column, Histogram, View } from '~/data'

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

// the reason behind this is because when a view is edited it might mess up the chart, 
// this is in order to make sure that the stored key is still a real column 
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

//  A default so that "Add chart" opens with a working chart.
export function defaultXColumnKey(columns: Column[]): string {
  const column = resolveXColumn(columns, 'studyStatus')
  if (column === null) {
    return ''
  }
  return column.key
}

// converts a /charts/counts response into { labels, datasets }
export function countsToChartData(counts: ChartCounts | null, views?: View[]): ChartData {
  if (counts === null || counts.series.length === 0) {
    return { labels: [], datasets: [] }
  }
  const names = views === undefined ? null : viewNames(views)
  const labels: string[] = []
  for (const bucket of counts.series[0].buckets) {
    labels.push(bucket.label)
  }
  const datasets: SeriesData[] = []
  for (const series of counts.series) {
    let label = names === null ? 'Participants' : (names.get(series.viewId) ?? series.viewId)
    if (series.year !== null) {
      label = `${label} (${series.year})`
    }
    const data: (number | null)[] = []
    for (const bucket of series.buckets) {
      data.push(bucket.count)
    }
    datasets.push({ label, data })
  }
  return { labels, datasets }
}

// converts a /charts/histogram response into { labels, datasets }
// the bins of every series go on one axis: bin boundaries are multiples of the bin width, so
// they line up, and a series that misses another series' bin gets a count of 0 (this is needed
// because the server only lists a view's own bins, so without it the views' bars would not align)
export function histogramToChartData(histogram: Histogram | null, views?: View[]): ChartData {
  if (histogram === null || histogram.series.length === 0) {
    return { labels: [], datasets: [] }
  }
  const names = views === undefined ? null : viewNames(views)
  const bounds = new Set<number>()
  for (const series of histogram.series) {
    for (const bin of series.bins) {
      bounds.add(bin.lowerBound)
    }
  }
  const sorted: number[] = [...bounds].sort((a, b) => a - b)
  const labels: string[] = []
  for (const bound of sorted) {
    labels.push(`${bound} - ${bound + histogram.binWidth}`)
  }
  const datasets: SeriesData[] = []
  for (const series of histogram.series) {
    const countsByBound = new Map<number, number>()
    for (const bin of series.bins) {
      countsByBound.set(bin.lowerBound, bin.count)
    }
    const data: (number | null)[] = []
    for (const bound of sorted) {
      data.push(countsByBound.get(bound) ?? 0)
    }
    const label = names === null ? 'Participants' : (names.get(series.viewId) ?? series.viewId)
    datasets.push({ label, data })
  }
  return { labels, datasets }
}

function viewNames(views: View[]): Map<string, string> {
  const names = new Map<string, string>()
  for (const view of views) {
    names.set(view.getId(), view.getName())
  }
  return names
}
// ALSO, without `views` the datasets are labeled "Participants" (a chart of one view); with `views`
// they are labeled with the view's name, so a comparison can tell them apart.
// this is done because I felt it would be redundant to create a different function for comparisons
