import { useState } from 'react'
import type { ReactElement } from 'react'
import Button from '~/components/Button/Button'
import ChartCard from '~/components/charts/ChartCard'
import type { ChartConfig } from '~/components/charts/ChartCard'
import { COUNT_COLUMN_KEY, defaultXColumnKey } from '~/components/charts/chartUtils'
import ViewWrapper from '~/components/Views/ViewWrapper'
import { useViewHandlerState, viewHandler } from '~/data'

// used in order to have charts survive when a page gets changed (as the charts are not stored in the api)
let savedCharts: ChartConfig[] = []
let nextChartId = 1

// dashboard for visualizations: the view tabs at the top are the same ones the participants
// page uses (ViewWrapper). the active one feeds every chart. "Add chart" appends a chart
// for the active view. views created on the participants page appear here automatically.
export default function VisualizationRoute() {
  useViewHandlerState(viewHandler)
  const view = viewHandler.getActiveView()
  const [charts, setCharts] = useState<ChartConfig[]>(savedCharts)

  function updateCharts(next: ChartConfig[]) {
    savedCharts = next
    setCharts(next)
  }

  function addChart() {
    const next: ChartConfig[] = []
    for (const chart of charts) {
      next.push(chart)
    }
    next.push({
      id: `chart-${nextChartId}`,
      type: 'bar',
      xValue: defaultXColumnKey(view.getColumns()),
      yValue: COUNT_COLUMN_KEY,
    })
    nextChartId += 1
    updateCharts(next)
  }

  function updateChart(id: string, next: ChartConfig) {
    const updated: ChartConfig[] = []
    for (const chart of charts) {
      if (chart.id === id) {
        updated.push(next)
      } else {
        updated.push(chart)
      }
    }
    updateCharts(updated)
  }

  function removeChart(id: string) {
    const remaining: ChartConfig[] = []
    for (const chart of charts) {
      if (chart.id !== id) {
        remaining.push(chart)
      }
    }
    updateCharts(remaining)
  }

  const cards: ReactElement[] = []
  for (const chart of charts) {
    cards.push(<ChartCard key={chart.id} chart={chart} view={view} onChange={updateChart} onRemove={removeChart} />)
  }

  return (
    <ViewWrapper>
      <div className="p-3 grid content-start gap-4">
        <div className="flex items-center gap-2">
          <Button onClick={addChart}>Add chart</Button>
          {charts.length === 0 && <p className="text-sm opacity-70">No charts yet — add one to get started.</p>}
        </div>
        <div className="grid grid-cols-2 gap-4">{cards}</div>
      </div>
    </ViewWrapper>
  )
}