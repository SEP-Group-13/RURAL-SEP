import type { ChangeEvent } from 'react'
import Button from '~/components/Button/Button'
import { CHART_TYPES } from './comparisonTypes'
import type { ComparisonType } from './comparisonTypes'

// The chart type, X attribute, bin width and Y selectors plus the Compare button.
// Y is always "Count of rows" until there is a support for averages. (which would be pretty useful)
export default function ComparisonSelectors({ type, onTypeChange, xColumnKey, xItems, onXChange, binWidth, onBinWidthChange, canCompare, onCompare }: {
  type: ComparisonType
  onTypeChange: (event: ChangeEvent<HTMLSelectElement>) => void
  xColumnKey: string
  xItems: { value: string; label: string }[]
  onXChange: (event: ChangeEvent<HTMLSelectElement>) => void
  binWidth: string
  onBinWidthChange: (event: ChangeEvent<HTMLInputElement>) => void
  canCompare: boolean
  onCompare: () => void
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <label className="flex items-center gap-2">
        Chart type
        <select value={type} onChange={onTypeChange} className="bg-sidebar-surface px-2 py-1">
          {CHART_TYPES.map((entry) => (
            <option key={entry.value} value={entry.value}>{entry.label}</option>
          ))}
        </select>
      </label>
      <label className="flex items-center gap-2">
        X value
        <select
          value={xColumnKey}
          onChange={onXChange}
          disabled={xItems.length === 0}
          className="bg-sidebar-surface px-2 py-1"
        >
          {xItems.map((item) => (
            <option key={item.value} value={item.value}>{item.label}</option>
          ))}
        </select>
      </label>
      {type === 'histogram' && (
        <label className="flex items-center gap-2">
          Bin width
          <input
            type="number"
            value={binWidth}
            onChange={onBinWidthChange}
            min="0"
            step="any"
            className="w-20 bg-sidebar-surface px-2 py-1"
          />
        </label>
      )}
      <label className="flex items-center gap-2">
        Y value
        <select disabled className="bg-sidebar-surface px-2 py-1">
          <option>Count of rows</option>
        </select>
      </label>
      <Button onClick={onCompare} disabled={!canCompare}>Compare</Button>
    </div>
  )
}
