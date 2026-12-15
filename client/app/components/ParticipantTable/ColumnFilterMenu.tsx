
import { useState } from 'react'
import type { ReactNode } from 'react'
import Button from '~/components/Button/Button'
import {
  dataHandler,
  getCategoryOptions,
  getFilterOperatorFor,
  getLatestData,
  useDatasetInfo,
  useViewSettings,
} from '~/data'
import type { Column, DatasetInfo, Filter, SortDirection, View } from '~/data'
import BandEditor from './BandEditor'

// The Column tab of the column burger menu.
// Provides sorting, filtering, and band configuration for one column.
// The parent burger menu owns popup positioning, backdrop, Escape handling, and tab navigation.
// onClose closes the entire burger menu.
// Filter editor selection is determined by getFilterOperatorFor(column.dataType):
// - Number columns use range filtering with minimum and maximum inputs.
// - Text columns use prefix matching.
// - Category columns use selectable values.
// Applying a filter delegates validation to view.setFilter().
// Stored filters are subsequently exposed through view.toQuery().filters in RowSource.

/**
 * Renders the column options menu containing sorting, filtering,
 * filter reset, and band configuration controls.
 * The menu delegates popup management to its parent component.
 */
export default function ColumnFilterMenu({view, column, onClose}
  : {view: View; column: Column; onClose: () => void})
  {
  // Retrieve the current filters, sorting, and column settings from the view.
  const settings = useViewSettings(view)

  // Obtain the latest dataset metadata for category filter options.
  const datasetInfo = getLatestData(useDatasetInfo(dataHandler).state)

  // Find the filter currently associated with the selected column.
  const current = settings.filters.find((filter) => filter.columnKey === column.key)

  // Determine the active sorting direction, if this column is currently sorted.
  const sorted = settings.sort?.columnKey === column.key ? settings.sort.direction : null

  // Select the appropriate filter editor based on the column's data type.
  const operator = getFilterOperatorFor(column.dataType)

  // Apply a filter or remove the existing filter when null is supplied.
  // A filter allowing every possible value is equivalent to having no filter.
  const apply = (filter: Filter | null): string | null => {
    if (filter === null) {
      // Remove the column's filter when no restriction is required.
      view.removeFilter(column.key)
    } else {
      // Delegate filter validation and storage to the view.
      const result = view.setFilter(filter)
      if (!result.ok) {
        // Return validation errors so the editor can display them.
        return result.error
      }
    }

    // Close the entire dropdown after a successful operation.
    onClose()
    return null
  }

  return (
    <div>
      {/* Provide ascending and descending sorting controls. */}
      <Section title="Sort">
        <SortButtons view={view} column={column} sorted={sorted} />
      </Section>

      {/* Render the filter editor appropriate for the column's data type. */}
      <Section title="Filter">
        {operator === 'between' && <RangeEditor column={column} current={current} apply={apply} />}
        {operator === 'in' && (
          <CategoryEditor column={column} datasetInfo={datasetInfo} current={current} apply={apply} />
        )}
        {operator === 'startsWith' && <TextEditor column={column} current={current} apply={apply} />}

        {/* URF 3.15: reset both filtering and sorting for this column. */}
        {(current !== undefined || sorted !== null) && (
          <Button
            className="w-full mt-2"
            onClick={() => {
              view.resetColumn(column.key)
              onClose()
            }}
          >
            Reset column
          </Button>
        )}
      </Section>

      {/* Band configuration is available for numeric and existing band columns. */}
      {(column.dataType === 'number' || column.source.kind === 'band') && (
        <BandEditor view={view} column={column} onClose={onClose} />
      )}
    </div>
  )
}

/**
 * Provides a reusable section within the column dropdown.
 * Each section has a heading, top border, and consistent spacing.
 */
function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mt-3 pt-2 border-t border-dashboard-surface first:mt-0">
      <p className="mb-1 text-sm font-semibold">{title}</p>
      {children}
    </div>
  )
}

/**
 * Provides ascending and descending sorting controls.
 * Numeric columns use numerical labels; other columns use alphabetical labels.
 * Selecting the currently active direction disables sorting.
 */
function SortButtons({ view, column, sorted }: { view: View; column: Column; sorted: SortDirection | null }) {
  // Choose sorting labels according to the column's data type.
  const labels = column.dataType === 'number' ? ['Low → High', 'High → Low'] : ['A → Z', 'Z → A']

  // Define the two supported sorting directions.
  const directions: SortDirection[] = ['asc', 'desc']

  return (
    <div className="flex gap-2">
      {/* Generate one button for each supported sorting direction. */}
      {directions.map((direction, index) => (
        <Button
          key={direction}
          // Expose the active sorting state for accessibility.
          aria-pressed={sorted === direction}
          className={`flex-1 bg-dashboard-surface ${sorted === direction ? 'font-semibold' : ''}`}
          // Toggle sorting off when its active direction is selected again.
          onClick={() => (sorted === direction ? view.clearSort() : view.setSort(column.key, direction))}
        >
          {labels[index]}
        </Button>
      ))}
    </div>
  )
}

// Shared callback type used by all filter editors.
// Returns null on success or an error message when validation fails.
type Apply = (filter: Filter | null) => string | null

/**
 * Shared wrapper for filter editor content.
 * Displays validation errors and provides a consistent Apply button.
 */
function EditorShell({ error, onApply, children }: { error: string | null; onApply: () => void; children: ReactNode }) {
  return (
    <div>
      {/* Render the editor-specific input controls. */}
      {children}

      {/* Display any validation error returned by the editor. */}
      {error !== null && <p className="text-sm text-red-400 mt-1">{error}</p>}

      {/* Submit the current editor configuration. */}
      <Button className="w-full mt-2" onClick={onApply}>
        Apply
      </Button>
    </div>
  )
}

/**
 * Editor for numeric range filters.
 * Allows independent minimum and maximum values.
 * Empty inputs represent unbounded range limits.
 */
function RangeEditor({ column, current, apply }: { column: Column; current: Filter | undefined; apply: Apply }) {
  // Reuse the existing range when the column already has a between filter.
  const range = current?.operator === 'between' ? current.value : { min: null, max: null }

  // Keep input values as strings until the user applies the filter.
  const [minText, setMinText] = useState(range.min === null ? '' : String(range.min))
  const [maxText, setMaxText] = useState(range.max === null ? '' : String(range.max))

  // Store validation errors locally so the editor remains open on failure.
  const [error, setError] = useState<string | null>(null)

  // Convert the input values and validate them before applying the range.
  const onApply = () => {
    const min = parseOptionalNumber(minText)
    const max = parseOptionalNumber(maxText)

    // Reject invalid numeric input without modifying the existing filter.
    if (min === undefined || max === undefined) {
      setError('The minimum and maximum must be numbers.')
      return
    }

    // Submit the validated range through the shared filter callback.
    setError(apply({ columnKey: column.key, operator: 'between', value: { min, max } }))
  }

  return (
    <EditorShell error={error} onApply={onApply}>
      {/* Provide separate inputs for the lower and upper range boundaries. */}
      <NumberField label="Minimum" value={minText} onChange={setMinText} />
      <NumberField label="Maximum" value={maxText} onChange={setMaxText} />
    </EditorShell>
  )
}

/**
 * Editor for category-based inclusion filters.
 * Users can select individual values or restore the complete selection.
 * An absent filter initially represents all available options.
 */
function CategoryEditor({
  column,
  datasetInfo,
  current,
  apply,
}: {
  column: Column
  datasetInfo: DatasetInfo | null
  current: Filter | undefined
  apply: Apply
}) {
  // Retrieve the available category values from the dataset metadata.
  const options = datasetInfo === null ? [] : getCategoryOptions(column, datasetInfo)

  // Null represents all options selected, which is the default without a filter.
  const [selected, setSelected] = useState<string[] | null>(current?.operator === 'in' ? [...current.value] : null)

  // Keep category validation errors separate from the selected values.
  const [error, setError] = useState<string | null>(null)

  // Normalize the selection and submit the resulting inclusion filter.
  const onApply = () => {
    const value = [...(selected ?? options)].sort()

    // Require at least one category value to remain selected.
    if (value.length === 0) {
      setError('Select at least a value')
      return
    }

    // Remove the filter when every available category is selected.
    setError(apply(value.length === options.length ? null : { columnKey: column.key, operator: 'in', value }))
  }

  return (
    <EditorShell error={error} onApply={onApply}>
      {/* Indicate that category values are not yet available. */}
      {datasetInfo === null && <p className="text-sm opacity-70">Loading values…</p>}

      {/* Keep long category lists within a vertically scrollable area. */}
      <div className="max-h-48 overflow-y-auto mb-1">
        {options.map((option) => (
          <label key={option} className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              // Treat null as the complete selection of available options.
              checked={selected === null || selected.includes(option)}
              // Toggle the selected category while preserving the other selections.
              onChange={() => {
                const base = selected ?? options
                setSelected(base.includes(option) ? base.filter((v) => v !== option) : [...base, option])
              }}
            />
            {option}
          </label>
        ))}
      </div>
    </EditorShell>
  )
}

/**
 * Editor for text prefix filters.
 * Matches values that begin with the supplied text.
 * Supports applying the filter through either the button or Enter key.
 */
function TextEditor({ column, current, apply }: { column: Column; current: Filter | undefined; apply: Apply }) {
  // Initialize the input with the existing prefix when available.
  const [text, setText] = useState(current?.operator === 'startsWith' ? current.value : '')

  // Store errors returned when the filter is applied.
  const [error, setError] = useState<string | null>(null)

  // Submit the current text as a startsWith filter.
  const onApply = () => setError(apply({ columnKey: column.key, operator: 'startsWith', value: text }))

  return (
    <EditorShell error={error} onApply={onApply}>
      <label className="block mb-1 text-sm">
        Starts with
        <input
          type="text"
          className="block w-full px-2 py-1 mt-1"
          value={text}
          // Keep the controlled input synchronized with user edits.
          onChange={(event) => setText(event.target.value)}
          // Allow Enter to submit the filter without clicking Apply.
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              onApply()
            }
          }}
        />
      </label>
    </EditorShell>
  )
}

/**
 * Reusable controlled numeric input for range boundaries.
 * Passes the raw input string to the parent editor for validation.
 */
function NumberField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="block mb-1 text-sm">
      {label}
      <input
        type="number"
        className="block w-full px-2 py-1 mt-1 rounded bg-dashboard-surface"
        value={value}
        // Forward changes without converting the input to a number.
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  )
}

/**
 * Parses an optional numeric input.
 * Returns null for an empty value, a finite number for valid input,
 * or undefined when the supplied text is not a valid finite number.
 */
function parseOptionalNumber(text: string): number | null | undefined {
  // Treat whitespace-only input as an unspecified boundary.
  if (text.trim() === '') {
    return null
  }

  // Convert the input string and reject non-finite numeric values.
  const value = Number(text)
  return Number.isFinite(value) ? value : undefined
}
