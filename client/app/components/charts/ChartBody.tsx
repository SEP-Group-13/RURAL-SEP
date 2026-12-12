import BarLineChart from '~/components/charts/BarLineChart'
import PieChart from '~/components/charts/PieChart'
import type { ChartData, ChartType } from '~/components/charts/chartUtils'
import { countsToChartData, histogramToChartData } from '~/components/charts/chartUtils'
import type { Column, View, ViewChart } from '~/data'
import { chartHandler, getLatestData, useChartCounts, useHistogram } from '~/data'

// Draws one configured chart of a view with the data the server computed for it: a 'histogram'
// comes from POST /charts/histogram, every other type from POST /charts/counts.
export default function ChartBody({ chart, xColumn, view }: { chart: ViewChart; xColumn: Column; view: View }) {
  if (chart.type === 'histogram') {
    return <HistogramBody chart={chart} xColumn={xColumn} view={view} />
  }
  return <CountsBody type={chart.type} xColumn={xColumn} view={view} />
}

// The counts of a bar, line or pie chart: participants per value of a category or band column.
function CountsBody({ type, xColumn, view }: { type: ChartType; xColumn: Column; view: View }) {
  const { state } = useChartCounts(chartHandler, [view], xColumn.key)
  const counts = getLatestData(state)
  const chartData = countsToChartData(counts)

  if (state.status === 'error') {
    return <p className="text-sm text-red-500">Could not load the chart: {state.error}</p>
  }
  if (counts !== null && chartData.labels.length > 0) {
    const title = chartTitle(chartData, xColumn, view)
    if (type === 'pie') {
      return <PieChart labels={chartData.labels} datasets={chartData.datasets} title={title} />
    }
    return <BarLineChart type={type} labels={chartData.labels} datasets={chartData.datasets} title={title} />
  }
  return null
}

// The distribution of a numeric column in the bins the server computed from the bin width.
function HistogramBody({ chart, xColumn, view }: { chart: ViewChart; xColumn: Column; view: View }) {
  const { state } = useHistogram(chartHandler, [view], xColumn.key, chart.binWidth)
  const histogram = getLatestData(state)
  const chartData = histogramToChartData(histogram)

  if (state.status === 'error') {
    return <p className="text-sm text-red-500">Could not load the chart: {state.error}</p>
  }
  if (histogram !== null && chartData.labels.length > 0) {
    const title = `Distribution of ${xColumn.label} — ${view.getName()}`
    return <BarLineChart type="bar" labels={chartData.labels} datasets={chartData.datasets} title={title} />
  }
  return null
}

function chartTitle(data: ChartData, xColumn: Column, view: View): string {
  if (data.datasets.length === 0) {
    return 'Chart'
  }
  return `${data.datasets[0].label} by ${xColumn.label} — ${view.getName()}`
}
