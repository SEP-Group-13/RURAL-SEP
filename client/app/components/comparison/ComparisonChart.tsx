import BarLineChart from '~/components/charts/BarLineChart'
import PieChart from '~/components/charts/PieChart'
import type { ChartType } from '~/components/charts/chartUtils'
import { countsToChartData, histogramToChartData } from '~/components/charts/chartUtils'
import type { Column, View } from '~/data'
import { chartHandler, getLatestData, useChartCounts, useHistogram } from '~/data'
import type { ComparisonConfig } from './comparisonTypes'

// Draws the committed comparison with the counts/histogram data the data layer (~/data)
// returns for the selected views
export default function ComparisonChart({ config, views }: { config: ComparisonConfig; views: View[] }) {
  const comparedViews: View[] = []
  for (const view of views) {
    if (config.viewIds.includes(view.getId())) {
      comparedViews.push(view)
    }
  }
  if (comparedViews.length < 2) {
    return <p className="text-sm opacity-70">Fewer than two of the compared views are still open.</p>
  }
  const xColumn = comparedViews[0]?.getColumn(config.xColumnKey) ?? null
  if (xColumn === null) {
    return <p className="text-sm opacity-70">The compared column no longer exists in this view.</p>
  }
  if (config.type === 'histogram') {
    return <HistogramComparison views={comparedViews} xColumn={xColumn} binWidth={config.binWidth} />
  }
  return <CountsComparison views={comparedViews} xColumn={xColumn} type={config.type} />
}

// The counts of a bar, line or pie comparison: participants per value of a category or band
// column, one dataset per view, one colour each.
function CountsComparison({ views, xColumn, type }: { views: View[]; xColumn: Column; type: ChartType }) {
  const { state } = useChartCounts(chartHandler, views, xColumn.key)
  const counts = getLatestData(state)
  const chartData = countsToChartData(counts, views)

  if (state.status === 'error') {
    return <p className="text-sm text-red-500">Could not compare the views: {state.error}</p>
  }
  if (counts !== null && chartData.datasets.length > 0) {
    const title = `Participants by ${xColumn.label}`
    if (type === 'pie') {
      // one pie per view next to each other, so every view stays readable
      return (
        <div className="flex flex-wrap gap-4">
          {chartData.datasets.map((dataset) => (
            <PieChart key={dataset.label} labels={chartData.labels} datasets={[dataset]} title={`${dataset.label} — ${title}`} />
          ))}
        </div>
      )
    }
    return <BarLineChart type={type} labels={chartData.labels} datasets={chartData.datasets} title={title} />
  }
  return null
}

// The distribution of a numeric column of the selected views, one dataset per view.
function HistogramComparison({ views, xColumn, binWidth }: { views: View[]; xColumn: Column; binWidth: number }) {
  const { state } = useHistogram(chartHandler, views, xColumn.key, binWidth)
  const histogram = getLatestData(state)
  const chartData = histogramToChartData(histogram, views)

  if (state.status === 'error') {
    return <p className="text-sm text-red-500">Could not compare the views: {state.error}</p>
  }
  if (histogram !== null && chartData.datasets.length > 0) {
    return <BarLineChart type="bar" labels={chartData.labels} datasets={chartData.datasets} title={`Distribution of ${xColumn.label}`} />
  }
  return null
}
