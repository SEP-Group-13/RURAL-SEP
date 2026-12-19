import type {
  PostChartsHistogramBodyOutput,
  PostChartsHistogramResponseOutput,
} from '@shared/api/generated/api.zod.js'
import { getViewTables } from '@/services/participantQuery.service.js'
import type { ViewTable } from '@/services/participantQuery.service.js'
import { ValidationError } from '@/types/error.types.js'

type Bin = PostChartsHistogramResponseOutput['series'][number]['bins'][number]

/**
 * The main function returning Histogram of a numeric column.
 * 
 * Acsepts only colums with numerical values. Groups them together in bins. The range of the bins is binWidth. 
 * If the numerical value is empty it is ignored and not counted.
 * 
 * @param PostChartsHistogramBodyOutput ((which contains view, column name and a bin width)
 * @returns PostChartsHistogramResponseOutput (which is an array of series)
*/
export const histogramChart = async (request: PostChartsHistogramBodyOutput): Promise<PostChartsHistogramResponseOutput> => {
  const { views, column, binWidth } = request
  const tables: ViewTable[] = await getViewTables(views)
  const series: PostChartsHistogramResponseOutput['series'] = []

  for (const [viewIndex, table] of tables.entries()) {
    series.push({ view: viewIndex, bins: binsOfView(table, column, binWidth) })
  }

  return { series }
}
// ========= Helpers ==============

/** The bins of one view, from its lowest to its highest value, empty bins included. */
const binsOfView = (table: ViewTable, columnName: string, binWidth: number): Bin[] => {
  const column = table.columns.find((c) => c.name === columnName)
  if (column?.type !== 'numeric') {
    throw new ValidationError(`"${columnName}" is not a numeric column`)
  }

  const values = numericValues(table, columnName)
  const countPerBin = countValuesPerBin(values, binWidth)
  return listBins(countPerBin, binWidth)
}

/** The value of the column for every participant that has one. */
const numericValues = (table: ViewTable, columnName: string): number[] => {
  const values: number[] = []
  for (const row of table.rows) {
    const value = row.values[columnName]
    if (typeof value === 'number' && Number.isFinite(value)) values.push(value)
  }
  return values
}

/** How many values fall in each bin, as bin number -> count. Bin 3 with a width of 10 covers 30 up to 40. */
const countValuesPerBin = (values: number[], binWidth: number): Map<number, number> => {
  const countPerBin = new Map<number, number>()
  for (const value of values) {
    const bin = binNumber(value, binWidth)
    countPerBin.set(bin, (countPerBin.get(bin) ?? 0) + 1)
  }
  return countPerBin
}

/** Every bin from the lowest to the highest, with a count of 0 for the bins nobody falls in. */
const listBins = (countPerBin: Map<number, number>, binWidth: number): Bin[] => {
  const binNumbers = [...countPerBin.keys()]
  if (binNumbers.length === 0) return []

  const first = Math.min(...binNumbers)
  const last = Math.max(...binNumbers)

  const bins: Bin[] = []
  for (let bin = first; bin <= last; bin++) {
    bins.push({ lowerBound: lowerBoundOf(bin, binWidth), count: countPerBin.get(bin) ?? 0 })
  }
  return bins
}

// The rounding in the two functions below removes floating point noise:
// 0.3 / 0.1 is 2.9999999999999996 and 3 * 0.1 is 0.30000000000000004

/** The bin a value belongs to: 34 with a width of 10 is bin 3. */
const binNumber = (value: number, binWidth: number): number => Math.floor(Number((value / binWidth).toFixed(9)))

/** The lowest value of a bin: bin 3 with a width of 10 starts at 30. Always a multiple of binWidth. */
const lowerBoundOf = (bin: number, binWidth: number): number => Number((bin * binWidth).toFixed(9))
