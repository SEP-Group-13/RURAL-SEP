import type {
  PostChartsCountsBodyOutput,
  PostChartsCountsResponseOutput,
} from '@shared/api/generated/api.zod.js'
import { getViewTables } from '@/services/participantQuery.service.js'
import type { ViewTable } from '@/services/participantQuery.service.js'
import { ValidationError } from '@/types/error.types.js'

type ColumnToCount = { year: number | null; name: string }
type Series = PostChartsCountsResponseOutput['series'][number]



/*
/main function returning the count
* works only with categorial and band colums
*/
export const countChart = async (request: PostChartsCountsBodyOutput): Promise<PostChartsCountsResponseOutput> => {
  const { views, column } = request
  const tables: ViewTable[] = await getViewTables(views)
  const series: PostChartsCountsResponseOutput['series'] = []

  for (const [viewIndex, table] of tables.entries()) {
    series.push(...seriesOfView(table, viewIndex, column))
  }

  return { series }
}




/** The series of one view: one for a normal column, one per year for a band column. */
const seriesOfView = (table: ViewTable, viewIndex: number, columnName: string): Series[] => {
  const column = table.columns.find((c) => c.name === columnName)
  if (column?.type !== 'categorical') {
    throw new ValidationError(`"${columnName}" is not a categorical or band column`)
  }

  return columnsToCount(table, columnName).map(({ year, name }) => ({
    view: viewIndex,
    year,
    buckets: countBuckets(table, name),
  }))
}

/**
 * Which column(s) of the table to count.
 * - A band column is counted once per selected year, using the "<column> <year>" columns
 * - Any other column is counted once, with year null
 */
const columnsToCount = (table: ViewTable, columnName: string): ColumnToCount[] => {
  const perYear = table.years.map((year) => ({ year, name: `${columnName} ${year}` }))
  const hasYearColumns = perYear.every(({ name }) => table.columns.some((c) => c.name === name))
  const isBandColumn = perYear.length > 0 && hasYearColumns

  return isBandColumn ? perYear : [{ year: null, name: columnName }]
}

/** Participants per value of one column. Every value is listed, with 0 when nobody has it. */
const countBuckets = (table: ViewTable, columnName: string): Series['buckets'] => {
  const allLabels = table.columns.find((c) => c.name === columnName)?.values ?? []

  const countPerLabel = new Map<string, number>()
  for (const row of table.rows) {
    const value = row.values[columnName]
    if (value === null) continue // participant has no value, so they are in no bucket

    const label = String(value)
    countPerLabel.set(label, (countPerLabel.get(label) ?? 0) + 1)
  }

  return allLabels.map((label) => ({ label, count: countPerLabel.get(label) ?? 0 }))
}