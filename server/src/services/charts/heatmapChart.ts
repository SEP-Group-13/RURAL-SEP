import type {
  PostChartsHeatmapBodyOutput,
  PostChartsHeatmapResponseOutput,
} from '@shared/api/generated/api.zod.js'
import { getViewTables } from '@/services/participantQuery.service.js'
import type { ViewTable } from '@/services/participantQuery.service.js'
import { ValidationError } from '@/types/error.types.js'

type Series = PostChartsHeatmapResponseOutput['series'][number]
type Cell = Series['cells'][number]
type ColumnPair = { year: number | null; x: string; y: string }



/**
 *  Main function returning the Count participants per value of tuples of two categorical columns.
 * 
 * It is for a heatmap which counts participants per combination of two categorical columns.
* column x is the horizontal axis 
* column y is the vertical axis
* 
 * @param PostChartsHeatmapBodyOutput (which contains view and column x and column y)
 * @returns PostChartsHeatmapResponseOutput (which is an array of series)
 */
export const heatmapChart = async (request: PostChartsHeatmapBodyOutput): Promise<PostChartsHeatmapResponseOutput> => {
  const { views, columnX, columnY } = request
  const tables: ViewTable[] = await getViewTables(views)
  const series: PostChartsHeatmapResponseOutput['series'] = []

  for (const [viewIndex, table] of tables.entries()) {
    series.push(...seriesOfView(table, viewIndex, columnX, columnY))
  }

  return { series }
}


// ========= Helpers ==============

/** The series of one view: one normally, one per selected year when a band column is involved. */
const seriesOfView = (table: ViewTable, viewIndex: number, columnX: string, columnY: string): Series[] => {
  checkCategorical(table, columnX)
  checkCategorical(table, columnY)

  return columnPairsToCount(table, columnX, columnY).map(({ year, x, y }) => ({
    view: viewIndex,
    year,
    cells: countCells(table, x, y),
  }))
}

/** Both columns must split the participants into values. */
const checkCategorical = (table: ViewTable, columnName: string): void => {
  const column = table.columns.find((c) => c.name === columnName)
  if (column?.type !== 'categorical') {
    throw new ValidationError(`"${columnName}" is not a categorical or band column`)
  }
}

/**
 * Which pair(s) of columns to count.
 * - Two normal columns are counted once, with year null
 * - If either is a band column, every selected year is counted: the band column then uses that
 *   year's "<column> <year>" column, and a normal column is used as it is
 */
const columnPairsToCount = (table: ViewTable, columnX: string, columnY: string): ColumnPair[] => {
  if (!isBandColumn(table, columnX) && !isBandColumn(table, columnY)) {
    return [{ year: null, x: columnX, y: columnY }]
  }

  return table.years.map((year) => ({
    year,
    x: columnOfYear(table, columnX, year),
    y: columnOfYear(table, columnY, year),
  }))
}

/** A band column has a "<column> <year>" column for every selected year. */
const isBandColumn = (table: ViewTable, columnName: string): boolean => {
  const hasYearColumns = table.years.every((year) => table.columns.some((c) => c.name === `${columnName} ${year}`))
  return table.years.length > 0 && hasYearColumns
}

/** The column to read for a year: the year's own column for a band column, otherwise the column itself. */
const columnOfYear = (table: ViewTable, columnName: string, year: number): string =>
  isBandColumn(table, columnName) ? `${columnName} ${year}` : columnName

/** Participants per combination of a value of x and a value of y. Every combination is listed, with 0 when nobody has it. */
const countCells = (table: ViewTable, columnX: string, columnY: string): Cell[] => {
  const xLabels = table.columns.find((c) => c.name === columnX)?.values ?? []
  const yLabels = table.columns.find((c) => c.name === columnY)?.values ?? []

  const countPerCell = new Map<string, number>()
  for (const row of table.rows) {
    const x = row.values[columnX]
    const y = row.values[columnY]
    if (x === null || y === null) continue // a participant needs a value in both columns

    const key = cellKey(String(x), String(y))
    countPerCell.set(key, (countPerCell.get(key) ?? 0) + 1)
  }

  return xLabels.flatMap((x) => yLabels.map((y) => ({ x, y, count: countPerCell.get(cellKey(x, y)) ?? 0 })))
}

/** One map key for a pair of labels. JSON keeps ("a b", "c") and ("a", "b c") apart. */
const cellKey = (x: string, y: string): string => JSON.stringify([x, y])