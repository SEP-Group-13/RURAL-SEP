import { getBrokenColumnKeys } from '../../columns/brokenColumns'
import type { ViewQuery } from '../../types/view'
import { MappingError } from './MappingError'

/**
 * The query without the columns that cannot be computed (see `getBrokenColumnKeys`), which the API
 * would reject. The table shows them as empty. A sort on such a column is dropped, as all its values
 * are empty; a filter on one is an error, as dropping it would silently add participants to the view.
 */
export function withoutBrokenColumns(query: ViewQuery): ViewQuery {
  const broken = getBrokenColumnKeys(query.columns)
  if (broken.size === 0) {
    return query
  }

  const filtered = query.columns.find(
    (column) => broken.has(column.key) && query.filters.some((filter) => filter.columnKey === column.key),
  )
  if (filtered !== undefined) {
    throw new MappingError(`"${filtered.label}" uses a column that was removed. Remove the filter on it.`)
  }

  return {
    ...query,
    columns: query.columns.filter((column) => !broken.has(column.key)),
    sort: query.sort !== null && broken.has(query.sort.columnKey) ? null : query.sort,
  }
}
