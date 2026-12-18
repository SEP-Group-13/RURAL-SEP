import type { ChangeEvent } from 'react'
import { X } from 'lucide-react'
import ChartBody from '~/components/charts/ChartBody'
import { resolveXColumn } from '~/components/charts/chartUtils'
import type { Column, View, ViewChart, ViewChartType } from '~/data'
import { useViewSettings } from '~/data'

const CHART_TYPES: { value: ViewChartType; label: string }[] = [
  { value: 'bar', label: 'Bar' },
  { value: 'line', label: 'Line' },
  { value: 'pie', label: 'Pie' },
  { value: 'histogram', label: 'Histogram' },
]

// renders one chart card, uses chart.id for its parent to know which chart in the array was
// changed or removed; the chart is part of the view's settings, so every change is
// written to the view, and the data is computed by the server.
export default function ChartCard({ chart, view, onChange, onRemove }: {
  chart: ViewChart
  view: View
  onChange: (id: string, next: ViewChart) => void
  onRemove: (id: string) => void
}) {
  const columns = useViewSettings(view).columns
  // A histogram needs a numeric column, the other types one with a fixed set of values
  const usableColumns = usableColumnsFor(chart.type, columns)
  const xColumn = resolveXColumn(usableColumns, chart.xColumnKey)

  function handleSelect(event: ChangeEvent<HTMLSelectElement>) {
    if (event.target.name === 'type') {
      const next = event.target.value as ViewChartType
      onChange(chart.id, { ...chart, type: CHART_TYPES.some((entry) => entry.value === next) ? next : chart.type })
      return
    }
    if (event.target.name === 'xValue') {
      onChange(chart.id, { ...chart, xColumnKey: event.target.value })
    }
  }

  function handleBinWidth(event: ChangeEvent<HTMLInputElement>) {
    onChange(chart.id, { ...chart, binWidth: Number(event.target.value) })
  }

  function handleRemove() {
    onRemove(chart.id)
  }

  const xItems: { value: string; label: string }[] = []
  for (const column of usableColumns) {
    xItems.push({ value: column.key, label: column.label })
  }
  // The API only returns counts for now, so Y is always "Count of rows".
  const yItems: { value: string; label: string }[] = [{ value: '', label: 'Count of rows' }]

  return (
    <section data-manual="chart-card" className="grid content-start gap-2 bg-dashboard-surface p-3">
      <div className="flex items-center gap-2">
        <Select name="type" label="Chart type" value={chart.type} items={CHART_TYPES} onChange={handleSelect} />
        {chart.type === 'histogram' && (
          <label className="flex items-center gap-2">
            Bin width
            <input
              type="number"
              value={chart.binWidth}
              onChange={handleBinWidth}
              min="0"
              step="any"
              className="w-20 bg-sidebar-surface px-2 py-1"
              aria-label="Bin width"
            />
          </label>
        )}
        <button type="button" onClick={handleRemove} title="Remove chart" className="ml-auto cursor-pointer">
          <X className="size-[1em]" />
        </button>
      </div>
      <div className="flex items-center gap-2">
        <Select name="xValue" label="X value" value={xColumn?.key ?? ''} items={xItems} onChange={handleSelect} />
        <Select name="yValue" label="Y value" value="" items={yItems} onChange={handleSelect} />
      </div>
      {xColumn === null && <p className="text-sm opacity-70">{noColumnMessage(chart.type)}</p>}
      {xColumn !== null && <ChartBody chart={chart} xColumn={xColumn} view={view} />}
    </section>
  )
}

// a dropdown of items, you select a value, the dropdown has a label and a name (look downwards
// when using)
function Select({ name, label, value, items, onChange }: {
  name: string
  label: string
  value: string
  items: { value: string; label: string }[]
  onChange: (event: ChangeEvent<HTMLSelectElement>) => void
}) {
  return (
    <label className="flex items-center gap-2">
      {label}
      <select name={name} value={value} onChange={onChange} className="bg-sidebar-surface px-2 py-1" aria-label={label}>
        {items.map((item) => (
          <option key={item.value} value={item.value}>{item.label}</option>
        ))}
      </select>
    </label>
  )
}

// It filters the view's columns to the ones the chart can actually use as its X axis
function usableColumnsFor(type: ViewChartType, columns: Column[]): Column[] {
  const usable: Column[] = []
  for (const column of columns) {
    if (type === 'histogram' ? column.dataType === 'number' : column.dataType === 'category') {
      usable.push(column)
    }
  }
  return usable
}

function noColumnMessage(type: ViewChartType): string {
  if (type === 'histogram') {
    return 'This view has no numeric column to chart.'
  }
  return 'This view has no category column to chart.'
}
