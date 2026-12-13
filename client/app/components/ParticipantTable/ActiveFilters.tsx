import { X } from 'lucide-react'
import { useViewSettings } from '~/data'
import type { Filter, View } from '~/data'

/** One chip per active filter of the view, each with × to remove it (URF 3.16, A.1.2 flow 7d). */
export default function ActiveFilters({ view }: { view: View }) {
  const { filters } = useViewSettings(view)
  if (filters.length === 0) {
    return null
  }
  return (
    <div className="flex flex-wrap items-center gap-2 mb-3">
      {filters.map((filter) => {
        const label = view.getColumn(filter.columnKey)?.label ?? filter.columnKey
        return (
          <span key={filter.columnKey} className="flex items-center gap-1 px-2 py-1 text-sm rounded bg-sidebar-surface">
            {label}: {describeFilter(filter)}
            <button
              type="button"
              title={`Remove filter on ${label}`}
              className="cursor-pointer"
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

/** The filter in a few words, such as "18 – 65" or "Female, Male". */
export function describeFilter(filter: Filter): string {
  switch (filter.operator) {
    case 'in':
      return filter.value.length > 3 ? `${filter.value.length} values` : filter.value.join(', ')
    case 'startsWith':
      return `starts with ${filter.value}`
    case 'between': {
      const { min, max } = filter.value
      if (min === null) return `≤ ${max}`
      if (max === null) return `≥ ${min}`
      return `${min} – ${max}`
    }
  }
}
