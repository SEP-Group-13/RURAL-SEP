import ChartCard from '~/components/charts/ChartCard'
import { defaultXColumnKey } from '~/components/charts/chartUtils'
import ViewWrapper from '~/components/Views/ViewWrapper'
import Button from '~/components/Button/Button'
import { useViewHandlerState, useViewSettings, viewHandler } from '~/data'
import type { ViewChart } from '~/data'

// dashboard for visualizations: the view tabs at the top are the same ones used in the participant's page
export default function VisualizationRoute() {
  // The view handler only notifies on view-list changes
  useViewHandlerState(viewHandler)
  const view = viewHandler.getActiveView()
  const charts = useViewSettings(view).charts

  function addChart() {
    const chart: ViewChart = {
      id: createChartId(),
      type: 'bar',
      xColumnKey: defaultXColumnKey(view.getColumns()),
      binWidth: 1,
      metric: 'count',
    }
    view.setCharts([...charts, chart])
  }

  function updateChart(id: string, next: ViewChart) {
    view.setCharts(charts.map((chart) => (chart.id === id ? next : chart)))
  }

  function removeChart(id: string) {
    view.setCharts(charts.filter((chart) => chart.id !== id))
  }

  return (
    <ViewWrapper>
      <div className="p-3 grid content-start gap-4">
        <div className="flex items-center gap-2">
          <Button onClick={addChart}>Add chart</Button>
          {charts.length === 0 && <p className="text-sm opacity-70">No charts yet — add one to get started.</p>}
        </div>
        <div className="grid grid-cols-2 gap-4">
          {charts.map((chart) => (
            <ChartCard key={chart.id} chart={chart} view={view} onChange={updateChart} onRemove={removeChart} />
          ))}
        </div>
      </div>
    </ViewWrapper>
  )
}

// A unique id for a new chart of a view. really important, 
// without it we do not have saved onto the client what charts the user made for each view
function createChartId(): string {
  const time = Date.now().toString(36)
  const random = Math.random().toString(36).slice(2, 8)
  return `chart-${time}-${random}`
}
