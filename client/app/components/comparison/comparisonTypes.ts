// The chart types a comparison can use
export type ComparisonType = 'bar' | 'line' | 'pie' | 'histogram'

export const CHART_TYPES: { value: ComparisonType; label: string }[] = [
  { value: 'bar', label: 'Bar' },
  { value: 'line', label: 'Line' },
  { value: 'pie', label: 'Pie' },
  { value: 'histogram', label: 'Histogram' },
]

export function isComparisonType(value: string): value is ComparisonType {
  return CHART_TYPES.some((entry) => entry.value === value)
}

// What the user currently picked in the card
export interface ComparisonSelection {
  viewIds: string[]
  type: ComparisonType
  xColumnKey: string
  /** The bin width input's text; parsed when the user clicks Compare. */
  binWidth: string
}

// What the Compare button commits
export interface ComparisonConfig {
  viewIds: string[]
  type: ComparisonType
  xColumnKey: string
  binWidth: number
}

// The selection a new comparison starts with, like createDefaultViewSettings does for views.
export function defaultComparisonSelection(): ComparisonSelection {
  return { viewIds: [], type: 'bar', xColumnKey: '', binWidth: '1' }
}

export function looksLikeComparisonSelection(value: unknown): value is ComparisonSelection {
  if (typeof value !== 'object' || value === null) {
    return false
  }
  const stored = value as Record<string, unknown>
  return (
    Array.isArray(stored.viewIds) &&
    stored.viewIds.every((id) => typeof id === 'string') &&
    typeof stored.type === 'string' &&
    isComparisonType(stored.type) &&
    typeof stored.xColumnKey === 'string' &&
    typeof stored.binWidth === 'string'
  )
}

export function looksLikeComparisonConfig(value: unknown): value is ComparisonConfig {
  if (typeof value !== 'object' || value === null) {
    return false
  }
  const stored = value as Record<string, unknown>
  return (
    Array.isArray(stored.viewIds) &&
    stored.viewIds.every((id) => typeof id === 'string') &&
    typeof stored.type === 'string' &&
    isComparisonType(stored.type) &&
    typeof stored.xColumnKey === 'string' &&
    typeof stored.binWidth === 'number'
  )
}
