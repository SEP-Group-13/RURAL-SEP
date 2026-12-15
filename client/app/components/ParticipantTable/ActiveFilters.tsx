
import { X } from 'lucide-react'
import { useViewSettings } from '~/data'
import type { Filter, View } from '~/data'

/**
 * Renders one removable chip for every active filter in the current view.
 * Each chip displays the column label and a human-readable filter description.
 * Removing a chip delegates filter removal to the view.
 */
export default function ActiveFilters({ view }: { view: View }) {
  // Retrieve the active filters associated with the supplied view.
  const { filters } = useViewSettings(view)

  // Avoid rendering the filter container when no filters are active.
  if (filters.length === 0) {
    return null
  }

  return (
    <div className="flex flex-wrap items-center gap-2 mb-3">
      {/* Generate one filter chip for each active filter. */}
      {filters.map((filter) => {
        // Prefer the configured column label; fall back to its key.
        const label = view.getColumn(filter.columnKey)?.label ?? filter.columnKey
        return (
          <span key={filter.columnKey} className="flex items-center gap-1 px-2 py-1 text-sm rounded bg-sidebar-surface">
            {/* Display the column label and its formatted filter value. */}
            {label}: {describeFilter(filter)}
            <button
              type="button"
              // Provide an accessible description of the removal action.
              title={`Remove filter on ${label}`}
              className="cursor-pointer"
              // Remove only the filter associated with this column.
              onClick={() => view.removeFilter(filter.columnKey)}
            >
              <X className="size-[1em]" />
            </button>
          </span>
        )
      })}
    </div>
  )
}

/**
 * Converts a filter configuration into a concise, human-readable string.
 * Supports inclusion lists, prefix matching, and numeric ranges.
 * Examples include "18 – 65" and "Female, Male".
 */
export function describeFilter(filter: Filter): string {
  // Select the appropriate formatting strategy based on the operator.
  switch (filter.operator) {
    case 'in':
      // Summarize longer lists by their item count.
      return filter.value.length > 3 ? `${filter.value.length} values` : filter.value.join(', ')
    case 'startsWith':
      // Identify values that match the specified prefix.
      return `starts with ${filter.value}`
    case 'between': {
      // Extract the lower and upper boundaries of the range.
      const { min, max } = filter.value

      // Handle ranges with an unspecified lower boundary.
      if (min === null) return `≤ ${max}`

      // Handle ranges with an unspecified upper boundary.
      if (max === null) return `≥ ${min}`

      // Display both boundaries when the range is fully specified.
      return `${min} – ${max}`
    }
  }
}
