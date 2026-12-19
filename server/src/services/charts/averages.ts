import type {
  PostChartsAveragesBodyOutput,
  PostChartsAveragesResponseOutput,
} from '@shared/api/generated/api.zod.js'
import type { View } from '@shared/api/generated/schemas/view.zod.js'
import { getViewTables } from '@/services/participantQuery.service.js'
import type { ViewTable } from '@/services/participantQuery.service.js'
import { ValidationError } from '@/types/error.types.js'

type Series = PostChartsAveragesResponseOutput['series'][number]
type Bucket = Series['buckets'][number]


/** 
/ Main function returning the Average a numeric column per value of another column.
* column x needs to be Categorical or band column whose values split the participants into buckets.
* column y is the Numeric column to average in each bucket. Participants without a columnY value are skipped.
*  
@param PostChartsAveragesBodyOutput (which contains view and column x and column y)
@return PostChartsAveragesResponseOutput (which is an array of series)
*/
export const averagesChart = async (request: PostChartsAveragesBodyOutput): Promise<PostChartsAveragesResponseOutput> => {
  const { views, columnX, columnY } = request
  const tables: ViewTable[] = await getViewTables(views)
  const series: PostChartsAveragesResponseOutput['series'] = []
 
  for (const [viewIndex, table] of tables.entries()) {
    series.push(...(await seriesOfView(table, views[viewIndex], viewIndex, columnX, columnY)))
  }

  return { series }
}

// ========= Helpers ==============

/** The series of one view: one for a normal columnX, one per selected year for a band column. */
const seriesOfView = async (
  table: ViewTable,
  view: View,
  viewIndex: number,
  columnX: string,
  columnY: string,
): Promise<Series[]> => {
  checkColumns(table, columnX, columnY)
 
  if (!isBandColumn(table, columnX)) {
    return [{ view: viewIndex, year: null, buckets: averageBuckets(table, columnX, columnY) }]
  }
 
  // A band column averages each year's own values, so every year gets a table of that one year
  return Promise.all(
    table.years.map(async (year) => {
      const [tableOfYear] = await getViewTables([{ ...view, years: [year] }])
      return { view: viewIndex, year, buckets: averageBuckets(tableOfYear, columnX, columnY) }
    }),
  )
}
 
/** columnX must split the participants into values, and columnY must be a number to average. */
const checkColumns = (table: ViewTable, columnX: string, columnY: string): void => {
  const x = table.columns.find((c) => c.name === columnX)
  if (x?.type !== 'categorical') {
    throw new ValidationError(`"${columnX}" is not a categorical or band column`)
  }
 
  const y = table.columns.find((c) => c.name === columnY)
  if (y?.type !== 'numeric') {
    throw new ValidationError(`"${columnY}" is not a numeric column`)
  }
}
 
/** A band column has a "<column> <year>" column for every selected year. */
const isBandColumn = (table: ViewTable, columnName: string): boolean => {
  const hasYearColumns = table.years.every((year) => table.columns.some((c) => c.name === `${columnName} ${year}`))
  return table.years.length > 0 && hasYearColumns
}
 
/**
 * The average of columnY per value of columnX. Every value of columnX is listed.
 * Participants without a value in columnY are not part of the average.
 */
const averageBuckets = (table: ViewTable, columnX: string, columnY: string): Bucket[] => {
  const allLabels = table.columns.find((c) => c.name === columnX)?.values ?? []
 
  const totals = new Map<string, { sum: number; participants: number }>()
  for (const row of table.rows) {
    const x = row.values[columnX]
    const y = row.values[columnY]
    if (x === null || typeof y !== 'number') continue // in no bucket, or nothing to average
 
    const label = String(x)
    const total = totals.get(label) ?? { sum: 0, participants: 0 }
    totals.set(label, { sum: total.sum + y, participants: total.participants + 1 })
  }
 
  return allLabels.map((label) => {
    const total = totals.get(label)
    return {
      label,
      average: total ? total.sum / total.participants : null,
      participants: total?.participants ?? 0,
    }
  })
}

