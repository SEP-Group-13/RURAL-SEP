import type { ChangeEvent } from 'react'
import { MAX_CHART_VIEWS } from '~/data'
import type { Column, View } from '~/data'
import ComparisonSelectors from './ComparisonSelectors'
import { isComparisonType } from './comparisonTypes'
import type { ComparisonConfig, ComparisonSelection } from './comparisonTypes'

// selection card of the comparison page. 
// The user ticks the views to compare 2 to 10 views, picks the chart type, the X attribute and (for a histogram) the bin width, then clicks Compare. 
// The card remembers nothing, the page keeps the selection, hence navigating away shouldn't change anything.
export default function ComparisonCard({ views, selection, onSelectionChange, onCompare }: {
  views: View[]
  selection: ComparisonSelection
  onSelectionChange: (next: ComparisonSelection) => void
  onCompare: (config: ComparisonConfig) => void
}) {
  // vselection is "remembered" through localStorarge
  const selectedIds = selection.viewIds.filter((id) => views.some((view) => view.getId() === id))

  // each column is identified by name in every selected view, so the X options come from the
  // first selected view (the request later reports a view that lacks that column).
  const firstView = firstSelectedView(views, selectedIds)
  const columns: Column[] = firstView !== null ? firstView.getColumns() : []
  const usableColumns = selection.type === 'histogram' ? numberColumns(columns) : categoryColumns(columns)
  const xColumn = usableColumns.find((column) => column.key === selection.xColumnKey) ?? usableColumns[0] ?? null

  const canCompare = selectedIds.length >= 2 && xColumn !== null

  function change(changes: Partial<ComparisonSelection>) {
    onSelectionChange({
      viewIds: selectedIds,
      type: selection.type,
      xColumnKey: selection.xColumnKey,
      binWidth: selection.binWidth,
      ...changes,
    })
  }

  function toggleView(viewId: string) {
    if (selectedIds.includes(viewId)) {
      change({ viewIds: selectedIds.filter((id) => id !== viewId) })
      return
    }
    if (selectedIds.length >= MAX_CHART_VIEWS) {
      return
    }
    change({ viewIds: [...selectedIds, viewId] })
  }

  function handleTypeChange(event: ChangeEvent<HTMLSelectElement>) {
    const value = event.target.value
    change({ type: isComparisonType(value) ? value : selection.type })
  }

  function handleXChange(event: ChangeEvent<HTMLSelectElement>) {
    change({ xColumnKey: event.target.value })
  }

  function handleBinWidthChange(event: ChangeEvent<HTMLInputElement>) {
    change({ binWidth: event.target.value })
  }

  function compare() {
    if (xColumn === null) {
      return
    }
    onCompare({ viewIds: selectedIds, type: selection.type, xColumnKey: xColumn.key, binWidth: Number(selection.binWidth) })
  }

  // the X options depend on the chart type: only columns with a fixed set of values can be
  // counted, only numeric columns can be a histogram
  const xItems: { value: string; label: string }[] = []
  for (const column of usableColumns) {
    xItems.push({ value: column.key, label: column.label })
  }

  return (
    <section className="grid content-start gap-3">
      <div className="grid content-start gap-1">
        {views.map((view) => (
          <label key={view.getId()} className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={selectedIds.includes(view.getId())}
              onChange={() => toggleView(view.getId())}
              aria-label={`Compare ${view.getName()}`}
            />
            <span>{view.getName()}</span>
          </label>
        ))}
      </div>
      <ComparisonSelectors
        type={selection.type}
        onTypeChange={handleTypeChange}
        xColumnKey={xColumn?.key ?? ''}
        xItems={xItems}
        onXChange={handleXChange}
        binWidth={selection.binWidth}
        onBinWidthChange={handleBinWidthChange}
        canCompare={canCompare}
        onCompare={compare}
      />
    </section>
  )
}

function firstSelectedView(views: View[], selectedIds: string[]): View | null {
  for (const view of views) {
    if (selectedIds.includes(view.getId())) {
      return view
    }
  }
  return null
}

function categoryColumns(columns: Column[]): Column[] {
  return columns.filter((column) => column.dataType === 'category')
}

function numberColumns(columns: Column[]): Column[] {
  return columns.filter((column) => column.dataType === 'number')
}
