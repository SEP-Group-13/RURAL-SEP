import type { ParticipantTableRow, YearTotals } from '@/repositories/participant/participant.repository.js'
import { dbParticipantGetTableRows } from '@/repositories/participant/dbParticipantGetTableRows.js'
import { ValidationError } from '@/types/error.types.js'
import { FormulaSyntaxError, parseFormula } from '@/utils/formula.parser.js'
import type { BandSet } from '@shared/api/generated/schemas/bandSet.zod.js'
import type { Filter } from '@shared/api/generated/schemas/filter.zod.js'
import type { ParticipantPage } from '@shared/api/generated/schemas/participantPage.zod.js'
import type { QueryParticipantsRequestOutput } from '@shared/api/generated/schemas/queryParticipantsRequest.zod.js'
import type { Sort } from '@shared/api/generated/schemas/sort.zod.js'
import type { View } from '@shared/api/generated/schemas/view.zod.js'

/**
 * POST /participants/query: applies a view to the rows of dbParticipantGetTableRows.
 *
 * A server version of the client's mock backend (client/app/mocks/backend.ts, mockView.ts and
 * pipeline/), so the dashboard behaves the same against this server:
 * - columns are identified by their display name, e.g. "Time burden (min)"
 * - burden columns are summed over the selected years; all years with data when the view selects none
 * - a band column "<column> band" is returned once per selected year as "<column> band <year>", each
 *   from that year's value. Filtering and sorting on "<column> band" use the band of the selected
 *   years combined
 * - participants without a value never match a filter and are sorted last
 * - an invalid view (unknown column, wrong column type, min above max, bad formula or bands) is a 422
 */

type CellValue = ParticipantPage['rows'][number]['values'][string]
type Years = ReadonlySet<number>

interface Column {
  type: 'text' | 'categorical' | 'numeric'
  /** The participant's value over the given calendar years. */
  value: (row: ParticipantTableRow, years: Years) => CellValue
  /** Band columns without a year: requesting one returns one column per selected year. */
  perYear?: true
}

type Columns = Map<string, Column>

const DEFAULT_PAGE = { page: 1, pageSize: 25 }

const field = (type: Column['type'], key: Exclude<keyof ParticipantTableRow, 'perYear'>): Column => ({
  type,
  value: (row) => row[key] ?? null,
})

const yearly = (key: Exclude<keyof YearTotals, 'year'>): Column => ({
  type: 'numeric',
  value: (row, years) => {
    const total = row.perYear.reduce((sum, totals) => (years.has(totals.year) ? sum + totals[key] : sum), 0)
    return Number(total.toFixed(2)) // Removes floating point noise; the totals have at most 2 decimals
  },
})

/** The columns of every view. Names and types match client/app/data/columns/defaultColumns.ts. */
const BASE_COLUMNS: [string, Column][] = [
  ['Participant ID', field('text', 'participantId')],
  ['Age', field('numeric', 'age')],
  ['Sex', field('categorical', 'sex')],
  ['Race', field('categorical', 'race')],
  ['County', field('categorical', 'county')],
  ['State', field('categorical', 'state')],
  ['Study status', field('categorical', 'studyStatus')],
  ['Time burden (min)', yearly('timeMinutes')],
  ['Radiation burden (mSv)', yearly('radiationMsv')],
  ['Name', field('text', 'name')],
  ['Email', field('text', 'email')],
  ['Phone', field('text', 'phone')],
  ['Core exam completed', yearly('coreExamCompleted')],
  ['Additional studies', yearly('additionalStudies')],
  ['Emails sent', yearly('emailsSent')],
  ['SMS sent', yearly('smsSent')],
]

/**
 * Turns all participants into one page of the participant data table.
 *
 * @param allRows Every participant, ascending by ID, as dbParticipantGetTableRows returns them
 * @param request The validated request body
 * @returns The page in the spec's ParticipantPage shape; a page past the last one has no rows
 * @throws ValidationError when the view or a requested, filtered or sorted column is invalid
 */
export const applyView = (allRows: ParticipantTableRow[], request: QueryParticipantsRequestOutput): ParticipantPage => {
  const { matching, columns, years } = selectView(allRows, request.view)
  const { sort } = request
  const returned = request.columns.flatMap((name) =>
    getColumn(columns, name).perYear ? [...years].map((year) => `${name} ${year}`) : [name],
  )
  const cells = returned.map((name) => [name, getColumn(columns, name)] as const)
  const sorted = sort ? sortRows(matching, sort, columns, years) : matching

  const { page, pageSize } = request.page ?? DEFAULT_PAGE
  return {
    total: sorted.length,
    page,
    pageSize,
    columns: returned,
    rows: sorted.slice((page - 1) * pageSize, page * pageSize).map((row) => ({
      participantId: row.participantId,
      values: Object.fromEntries(cells.map(([name, column]) => [name, column.value(row, years)])),
    })),
  }
}

/** The view's years in ascending order, or every year with data when the view selects none. */
/** The full table of one view: every participant it selects, with every column filled in. */
export interface ViewTable {
  /** The selected years, ascending; every year with data when the view selects none. */
  years: number[]
  /**
   * Every column of the view, in order: the base columns, then simulations, formulas and band columns.
   * A categorical column also lists every value it can have, so a chart can show values without
   * participants: the band labels in order, or every value any participant has, sorted.
   */
  columns: { name: string; type: 'text' | 'categorical' | 'numeric'; values?: string[] }[]
  /** Every participant the view selects, ascending by ID, not paged; `values` has every column. */
  rows: { participantId: string; values: Record<string, string | number | null> }[]
}

/**
 * The full table of each view, for the charts. Like POST /participants/query, but with every
 * participant and every column instead of one page of the requested columns.
 *
 * @param views The views of a request, e.g. a chart request's `views`
 * @returns One table per view, in the same order
 * @throws ValidationError when a view is invalid, which the routes answer with 422
 */
export const getViewTables = async (views: readonly View[]): Promise<ViewTable[]> => {
  const allRows = await dbParticipantGetTableRows()
  return views.map((view) => {
    const { matching, columns, years } = selectView(allRows, view)
    const bandLabels = new Map((view.bands ?? []).flatMap(({ column, bands }) =>
      [`${column} band`, ...[...years].map((year) => `${column} band ${year}`)].map((name) => [name, bands.map((band) => band.label)])))
    const possibleValues = (name: string, column: Column) => bandLabels.get(name)
      ?? [...new Set(allRows.map((row) => column.value(row, years)).filter((value) => typeof value === 'string'))].sort(collator.compare)
    return {
      years: [...years],
      columns: [...columns].map(([name, column]) =>
        (column.type === 'categorical' ? { name, type: column.type, values: possibleValues(name, column) } : { name, type: column.type })),
      rows: matching.map((row) => ({
        participantId: row.participantId,
        values: Object.fromEntries([...columns].map(([name, column]) => [name, column.value(row, years)])),
      })),
    }
  })
}

/** The participants a view selects, with its columns and years; shared by applyView and getViewTables. */
const selectView = (allRows: ParticipantTableRow[], view: View) => {
  const years = selectedYears(allRows, view)
  const columns = buildColumns(view, years)
  const excluded = new Set(view.excludedParticipantIds)
  const filters = (view.filters ?? []).map((filter) => toPredicate(filter, columns, years))
  const matching = allRows.filter((row) => !excluded.has(row.participantId) && filters.every((matches) => matches(row)))
  return { matching, columns, years }
}

const selectedYears = (rows: ParticipantTableRow[], view: View): Years => {
  const years = view.years ?? rows.flatMap((row) => row.perYear.map(({ year }) => year))
  return new Set([...years].sort((a, b) => a - b))
}

/** The base columns plus the view's simulations, formulas and band columns, by name. */
const buildColumns = (view: View, years: Years): Columns => {
  const columns: Columns = new Map(BASE_COLUMNS)
  const add = (name: string, column: Column) => {
    const lowerCase = name.toLowerCase()
    if ([...columns.keys()].some((existing) => existing.toLowerCase() === lowerCase)) {
      throw new ValidationError(`A column named "${name}" already exists`)
    }
    columns.set(name, column)
  }

  for (const { name, value } of view.simulations ?? []) add(name, { type: 'numeric', value: () => value })
  for (const { name, expression } of view.formulas ?? []) add(name, formulaColumn(name, expression, columns))
  // Sources are looked up before any band column is added, so a band column can't be the source of another
  const bandSets = (view.bands ?? []).map((bandSet) => ({ bandSet, source: getColumn(columns, bandSet.column) }))
  for (const { bandSet, source } of bandSets) addBandColumns(bandSet, source, years, add)

  checkFormulas(view, columns)
  return columns
}

/** A numeric column calculated with the formula parser; null when a used value is missing. */
const formulaColumn = (name: string, expression: string, columns: Columns): Column => {
  try {
    const formula = parseFormula(expression)
    return {
      type: 'numeric',
      value: (row, years) => formula.evaluate(Object.fromEntries(
        formula.referencedColumns.map((used) => [used, columns.get(used)?.value(row, years) ?? null]),
      )),
    }
  } catch (error) {
    if (error instanceof FormulaSyntaxError) throw new ValidationError(`Formula "${name}": ${error.message}`)
    throw error
  }
}

/** Every column a formula uses must exist and be numeric, and no formula may use itself. */
const checkFormulas = (view: View, columns: Columns) => {
  const usedBy = new Map((view.formulas ?? []).map(({ name, expression }) => [name, parseFormula(expression).referencedColumns]))
  for (const [name, used] of usedBy) {
    for (const column of used) {
      if (getColumn(columns, column).type !== 'numeric') {
        throw new ValidationError(`Formula "${name}" uses "${column}", which is not numeric`)
      }
    }
  }
  const usesItself = (name: string, path: Set<string>): boolean =>
    path.has(name) || (usedBy.get(name) ?? []).some((used) => usesItself(used, new Set([...path, name])))
  for (const name of usedBy.keys()) {
    if (usesItself(name, new Set())) throw new ValidationError(`Formula "${name}" uses itself`)
  }
}

/** Adds "<column> band", and "<column> band <year>" for every selected year. */
const addBandColumns = (bandSet: BandSet, source: Column, years: Years, add: (name: string, column: Column) => void) => {
  if (source.type !== 'numeric') throw new ValidationError(`Column "${bandSet.column}" is not numeric`)
  checkBands(bandSet)

  const name = `${bandSet.column} band`
  const value: Column['value'] = (row, inYears) => findBand(source.value(row, inYears), bandSet)
  add(name, { type: 'categorical', value, perYear: true })
  for (const year of years) {
    const onlyYear = new Set([year])
    add(`${name} ${year}`, { type: 'categorical', value: (row) => value(row, onlyYear) })
  }
}

/** Labels are unique and not blank, bounds ascend, and only the last band has no upper bound. */
const checkBands = ({ column, bands }: BandSet) => {
  const labels = new Set(bands.map(({ label }) => label.trim().toLowerCase()))
  if (labels.size !== bands.length || labels.has('')) {
    throw new ValidationError(`The band labels of "${column}" must be unique and not blank`)
  }
  let previous = -Infinity
  bands.forEach(({ upperBound }, i) => {
    if ((i === bands.length - 1) !== (upperBound === undefined)) {
      throw new ValidationError(`Only the last band of "${column}" must have no upper bound`)
    }
    if (upperBound === undefined) return
    if (upperBound <= previous) throw new ValidationError(`The band bounds of "${column}" must go up`)
    previous = upperBound
  })
}

/** The first band whose exclusive upper bound is above the value; null for a missing value. */
const findBand = (value: CellValue, { bands }: BandSet): string | null => {
  if (typeof value !== 'number') return null
  return bands.find(({ upperBound }) => upperBound === undefined || value < upperBound)?.label ?? null
}

const getColumn = (columns: Columns, name: string): Column => {
  const column = columns.get(name)
  if (!column) throw new ValidationError(`"${name}" is not a column of this view`)
  return column
}

/** Value filters work on categorical columns, range filters on numeric ones. */
const toPredicate = (filter: Filter, columns: Columns, years: Years) => {
  const column = getColumn(columns, filter.column)

  if ('values' in filter) {
    if (column.type !== 'categorical') throw new ValidationError(`"${filter.column}" has no fixed set of values`)
    const allowed = new Set(filter.values)
    return (row: ParticipantTableRow) => {
      const value = column.value(row, years)
      return value !== null && allowed.has(String(value))
    }
  }

  if (column.type !== 'numeric') throw new ValidationError(`"${filter.column}" is not numeric`)
  const { min = -Infinity, max = Infinity } = filter
  if (min > max) throw new ValidationError(`The filter on "${filter.column}" has a minimum above its maximum`)
  return (row: ParticipantTableRow) => {
    const value = column.value(row, years)
    return typeof value === 'number' && value >= min && value <= max
  }
}

const collator = new Intl.Collator('en', { numeric: true, sensitivity: 'base' })

/** Missing values come last in both directions. Ties keep their order, by participant ID. */
const sortRows = (rows: ParticipantTableRow[], sort: Sort, columns: Columns, years: Years) => {
  const column = getColumn(columns, sort.column)
  const direction = sort.direction === 'asc' ? 1 : -1

  return rows
    .map((row) => ({ row, value: column.value(row, years) }))
    .sort(({ value: a }, { value: b }) => {
      if (a === null || b === null) return Number(a === null) - Number(b === null)
      const order = typeof a === 'number' && typeof b === 'number' ? a - b : collator.compare(String(a), String(b))
      return order * direction
    })
    .map(({ row }) => row)
}
