import type { RequestOptions } from '../api/ApiConsumer'
import { getBrokenColumnKeys } from '../columns/brokenColumns'
import { createUniqueKey, getLabelProblem } from '../columns/columnHelpers'
import { PREDEFINED_FORMULAS } from '../columns/predefinedFormulas'
import type { PredefinedFormulaName } from '../columns/predefinedFormulas'
import { getPresetBands } from '../columns/presetBands'
import { PAGE_SIZE } from '../config'
import { validateBands } from '../pipeline/bands'
import { validateFilter } from '../pipeline/filters'
import { validateFormula } from '../pipeline/formula'
import type { RowSource } from '../rowSources/RowSource'
import type { Band, PresetBandName } from '../types/band'
import type { BandSource, Column } from '../types/column'
import type { Filter } from '../types/filter'
import { failure, success } from '../types/result'
import type { ActionResult } from '../types/result'
import type { RowPage } from '../types/rows'
import type { SortDirection, SortRule, ViewChart, ViewQuery, ViewSettings, YearSelection } from '../types/view'
import { getQueryFromSettings } from './viewSettings'

// The participant ID column is always shown and always comes first.
const ID_COLUMN_KEY = 'participantId'

/** Called whenever the view's settings change. */
export type ViewListener = () => void

/**
 * One open view: its columns, filters, sort, years and excluded participants.
 * Every change goes through a method here, which checks the input and tells the listeners.
 * Methods that can fail return an ActionResult with a message for the user.
 */
export class View {
  private settings: ViewSettings
  private rowSource: RowSource
  private listeners = new Set<ViewListener>()

  /** Starts from saved or default settings; rows are fetched through the row source. */
  constructor(settings: ViewSettings, rowSource: RowSource) {
    this.settings = settings
    this.rowSource = rowSource
  }

  /** The view's unique id. */
  getId(): string {
    return this.settings.id
  }

  /** The name shown on the view's tab. */
  getName(): string {
    return this.settings.name
  }

  /** All settings at once, e.g. to save or copy the view. */
  getSettings(): ViewSettings {
    return this.settings
  }

  /** All columns, shown and hidden, in their current order. */
  getColumns(): Column[] {
    return this.settings.columns
  }

  /** Only the columns that are shown in the table. */
  getVisibleColumns(): Column[] {
    return this.settings.columns.filter((column) => column.visible)
  }

  /** The column with this key, or undefined if the view has none. */
  getColumn(columnKey: string): Column | undefined {
    return this.settings.columns.find((column) => column.key === columnKey)
  }

  /** All filters of this view. */
  getFilters(): Filter[] {
    return this.settings.filters
  }

  /** The filter on this column, if there is one. */
  getFilter(columnKey: string): Filter | undefined {
    return this.settings.filters.find((filter) => filter.columnKey === columnKey)
  }

  /** The current sort, or null when the table is not sorted. */
  getSort(): SortRule | null {
    return this.settings.sort
  }

  /** The years included in the burden values, or 'all'. */
  getSelectedYears(): YearSelection {
    return this.settings.selectedYears
  }

  /** Participants left out of this view by hand. */
  getExcludedIds(): string[] {
    return this.settings.excludedIds
  }

  /** The charts shown on the visualization page, part of this view's settings. */
  getCharts(): ViewChart[] {
    return this.settings.charts
  }

  setCharts(charts: ViewChart[]): void {
    this.update({ charts })
  }

  toQuery(): ViewQuery {
    return getQueryFromSettings(this.settings)
  }

  /** Fetches one page of rows for the current settings. */
  getPage(pageNumber: number, options?: RequestOptions): Promise<RowPage> {
    return this.rowSource.getPage(PAGE_SIZE, pageNumber, this.toQuery(), options)
  }

  /** Shows a column; a newly shown column is moved to the end. */
  showColumn(columnKey: string): ActionResult {
    const column = this.getColumn(columnKey)
    if (column === undefined) {
      return failure(`Column [${columnKey}] does not exist in this view.`)
    }
    const others = this.settings.columns.filter((c) => c.key !== columnKey)
    this.update({ columns: [...others, { ...column, visible: true }] })
    return success()
  }

  /** Hides a column without removing it, so it can be shown again later. */
  hideColumn(columnKey: string): ActionResult {
    if (columnKey === ID_COLUMN_KEY) {
      return failure('The participant ID is always shown.')
    }
    const column = this.getColumn(columnKey)
    if (column === undefined) {
      return failure(`Column [${columnKey}] does not exist in this view.`)
    }
    this.replaceColumn({ ...column, visible: false })
    return success()
  }

  /** Moves a shown column to a new position; position 0 stays reserved for the participant ID. */
  moveColumn(columnKey: string, newIndex: number): ActionResult {
    if (columnKey === ID_COLUMN_KEY) {
      return failure('The participant ID is always the first column.')
    }
    const visible = this.getVisibleColumns()
    const column = visible.find((c) => c.key === columnKey)
    if (column === undefined) {
      return failure(`Column [${columnKey}] is not shown, so it cannot be moved.`)
    }

    const reordered = visible.filter((c) => c.key !== columnKey)
    // Keep the index between 1 (right after the ID) and the end of the list.
    const safeIndex = Math.min(Math.max(1, Math.floor(newIndex)), reordered.length)
    reordered.splice(safeIndex, 0, column)

    // Hidden columns keep their place after the shown ones.
    const hidden = this.settings.columns.filter((c) => !c.visible)
    this.update({ columns: [...reordered, ...hidden] })
    return success()
  }

  /**
   * Removes a column and its band columns. Formulas that used it stay in the view but show
   * as empty; the returned message names them so the user knows what happened.
   */
  removeColumn(columnKey: string): ActionResult {
    const column = this.getColumn(columnKey)
    if (column === undefined) {
      return failure(`Column [${columnKey}] does not exist in this view.`)
    }
    if (!column.removable) {
      return failure(`"${column.label}" is part of every view. You can hide it instead.`)
    }

    // A band column cannot exist without its source column, so it is removed as well.
    const removedKeys = new Set([columnKey])
    for (const other of this.settings.columns) {
      if (other.source.kind === 'band' && other.source.sourceColumnKey === columnKey) {
        removedKeys.add(other.key)
      }
    }

    const remaining = this.settings.columns.filter((c) => !removedKeys.has(c.key))
    // Compare before and after, so the message only names formulas broken by this removal.
    const brokenBefore = getBrokenColumnKeys(this.settings.columns)
    const broken = getBrokenColumnKeys(remaining)
    const affectedFormulas = remaining.filter(
      (c) => c.source.kind === 'formula' && broken.has(c.key) && !brokenBefore.has(c.key),
    )

    // A filter or sort on a column without values cannot be sent to the server, so it goes too.
    const { filters, sort } = this.settings
    const clearsBroken = filters.some((f) => broken.has(f.columnKey)) || (sort !== null && broken.has(sort.columnKey))
    const isGone = (key: string) => removedKeys.has(key) || broken.has(key)
    this.update({
      columns: remaining,
      filters: filters.filter((f) => !isGone(f.columnKey)),
      sort: sort !== null && isGone(sort.columnKey) ? null : sort,
    })

    // Tell the user which formulas stopped working, and whether filters or sorting were cleared.
    if (affectedFormulas.length > 0) {
      const names = affectedFormulas.map((c) => `"${c.label}"`).join(', ')
      const cleared = clearsBroken ? ' Filters and sorting on them were removed.' : ''
      return success(`${names} used "${column.label}" and now show – until you edit them.${cleared}`)
    }
    return success()
  }

  /** Adds a formula written by the user, optionally with preset bands next to it. */
  addFormulaColumn(label: string, expression: string, presetBands: PresetBandName | null = null): ActionResult {
    const key = createUniqueKey('formula', this.settings.columns)
    return this.addFormula(key, label, expression, presetBands)
  }

  /** Adds one of the predefined formulas (e.g. contact frequency) with its preset bands. */
  addPredefinedFormula(name: PredefinedFormulaName): ActionResult {
    const predefined = PREDEFINED_FORMULAS[name]
    // Predefined formulas have fixed keys, so each can be in a view only once.
    if (this.getColumn(predefined.key) !== undefined) {
      return failure(`"${predefined.label}" is already in this view.`)
    }
    return this.addFormula(predefined.key, predefined.label, predefined.expression, predefined.presetBands)
  }

  /** Changes the name and expression of an existing formula. */
  updateFormulaColumn(columnKey: string, label: string, expression: string): ActionResult {
    const column = this.getColumn(columnKey)
    if (column === undefined || column.source.kind !== 'formula') {
      return failure(`Column [${columnKey}] is not a formula in this view.`)
    }
    const labelError = this.checkNewLabel(label, columnKey)
    if (labelError !== null) {
      return failure(labelError)
    }
    const formulaError = validateFormula(expression, this.settings.columns, columnKey)
    if (formulaError !== null) {
      return failure(formulaError)
    }
    this.replaceColumn({
      ...column,
      label: label.trim(),
      source: { kind: 'formula', expression },
    })
    return success()
  }

  /** Adds a simulation column: one number that every participant gets, e.g. the dose of a planned study. */
  addSimulationColumn(label: string, value: number): ActionResult {
    const labelError = this.checkNewLabel(label, null)
    if (labelError !== null) {
      return failure(labelError)
    }
    // NaN and Infinity cannot be sent to the server or used in formulas.
    if (!Number.isFinite(value)) {
      return failure('The simulation value must be a number.')
    }
    const column: Column = {
      key: createUniqueKey('simulation', this.settings.columns),
      label: label.trim(),
      dataType: 'number',
      group: 'Simulations',
      visible: true,
      removable: true,
      source: { kind: 'simulation', value },
    }
    this.update({ columns: [...this.settings.columns, column] })
    return success()
  }

  /** Changes the value of an existing simulation column. */
  setSimulationValue(columnKey: string, value: number): ActionResult {
    const column = this.getColumn(columnKey)
    if (column === undefined || column.source.kind !== 'simulation') {
      return failure(`Column [${columnKey}] is not a simulation in this view.`)
    }
    if (!Number.isFinite(value)) {
      return failure('The simulation value must be a number.')
    }
    this.replaceColumn({ ...column, source: { kind: 'simulation', value } })
    return success()
  }

  /** Adds a band column that puts the values of a numeric column into labelled ranges. */
  addBandColumn(sourceColumnKey: string, bands: Band[]): ActionResult {
    const sourceColumn = this.getColumn(sourceColumnKey)
    if (sourceColumn === undefined || sourceColumn.dataType !== 'number') {
      return failure('Bands can only be added to a numeric column.')
    }
    const label = `${sourceColumn.label} band`
    // The source column is passed so the band may use the "<source> band" name reserved for it.
    const labelError = this.checkNewLabel(label, sourceColumnKey)
    if (labelError !== null) {
      return failure(labelError)
    }
    const bandError = validateBands(bands)
    if (bandError !== null) {
      return failure(bandError)
    }
    const column = createBandColumn(createUniqueKey(`${sourceColumnKey}Band`, this.settings.columns), label, {
      sourceColumnKey,
      bands: cleanBands(bands),
      presetName: null,
    })
    this.update({ columns: [...this.settings.columns, column] })
    return success()
  }

  /** Replaces the ranges of a band column. */
  setBands(bandColumnKey: string, bands: Band[]): ActionResult {
    const column = this.getColumn(bandColumnKey)
    if (column === undefined || column.source.kind !== 'band') {
      return failure(`Column [${bandColumnKey}] is not a band column in this view.`)
    }
    const bandError = validateBands(bands)
    if (bandError !== null) {
      return failure(bandError)
    }
    this.replaceColumn({ ...column, source: { ...column.source, bands: cleanBands(bands) } })
    this.removeFilterOnChangedBands(bandColumnKey)
    return success()
  }

  /** Puts a band column back to its preset ranges, e.g. after the user edited them. */
  resetBandsToPreset(bandColumnKey: string): ActionResult {
    const column = this.getColumn(bandColumnKey)
    if (column === undefined || column.source.kind !== 'band') {
      return failure(`Column [${bandColumnKey}] is not a band column in this view.`)
    }
    if (column.source.presetName === null) {
      return failure(`"${column.label}" has no preset bands.`)
    }
    const bands = getPresetBands(column.source.presetName)
    this.replaceColumn({ ...column, source: { ...column.source, bands } })
    this.removeFilterOnChangedBands(bandColumnKey)
    return success()
  }

  /** Adds a filter, or replaces the one already on that column. */
  setFilter(filter: Filter): ActionResult {
    const column = this.getColumn(filter.columnKey)
    const error = validateFilter(filter, column)
    if (error !== null) {
      return failure(error)
    }
    // A formula that uses a removed column has no values, so there is nothing to filter on.
    if (column !== undefined && getBrokenColumnKeys(this.settings.columns).has(column.key)) {
      return failure(`"${column.label}" uses a column that was removed, so it cannot be filtered.`)
    }
    const others = this.settings.filters.filter((f) => f.columnKey !== filter.columnKey)
    this.update({ filters: [...others, filter] })
    return success()
  }

  /** Removes the filter on one column. */
  removeFilter(columnKey: string): void {
    this.update({ filters: this.settings.filters.filter((f) => f.columnKey !== columnKey) })
  }

  /** Removes all filters of this view. */
  clearFilters(): void {
    this.update({ filters: [] })
  }

  /** Sorts the table on one column. */
  setSort(columnKey: string, direction: SortDirection): ActionResult {
    if (this.getColumn(columnKey) === undefined) {
      return failure(`Column [${columnKey}] does not exist in this view.`)
    }
    this.update({ sort: { columnKey, direction } })
    return success()
  }

  /** Goes back to the unsorted order. */
  clearSort(): void {
    this.update({ sort: null })
  }

  /** Removes the filter and the sort on one column. */
  resetColumn(columnKey: string): void {
    const sort = this.settings.sort
    this.update({
      filters: this.settings.filters.filter((f) => f.columnKey !== columnKey),
      sort: sort !== null && sort.columnKey === columnKey ? null : sort,
    })
  }

  /** Chooses which years count towards the burden values. */
  setSelectedYears(years: YearSelection): void {
    if (years === 'all') {
      this.update({ selectedYears: 'all' })
      return
    }
    // Store each year once and in order, so equal selections look the same.
    const uniqueSorted = [...new Set(years)].sort((a, b) => a - b)
    this.update({ selectedYears: uniqueSorted })
  }

  /** Leaves these participants out of this view. */
  excludeParticipants(participantIds: string[]): void {
    const excluded = new Set([...this.settings.excludedIds, ...participantIds])
    this.update({ excludedIds: [...excluded] })
  }

  /** Brings one excluded participant back into the view. */
  restoreParticipant(participantId: string): void {
    this.update({ excludedIds: this.settings.excludedIds.filter((id) => id !== participantId) })
  }

  /** Brings all excluded participants back into the view. */
  restoreAllParticipants(): void {
    this.update({ excludedIds: [] })
  }

  /** Calls the listener on every change; returns a function that stops it. */
  subscribe(listener: ViewListener): () => void {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  /** Renames the view. */
  setName(name: string): void {
    this.update({ name })
  }

  /** Applies a change and tells every listener, so the table and charts update. */
  private update(changes: Partial<ViewSettings>): void {
    // A new object each time, so React can see that the settings changed.
    this.settings = { ...this.settings, ...changes }
    for (const listener of this.listeners) {
      listener()
    }
  }

  /** Swaps in a changed column, keeping its place in the order. */
  private replaceColumn(changed: Column): void {
    const columns = this.settings.columns.map((c) => (c.key === changed.key ? changed : c))
    this.update({ columns })
  }

  /** The problem with a column name, or null if it can be used (see getLabelProblem). */
  private checkNewLabel(label: string, ownKey: string | null): string | null {
    return getLabelProblem(label, this.settings.columns, ownKey)
  }

  /** Checks and adds a formula column, plus its preset band column if one is given. */
  private addFormula(key: string, label: string, expression: string, presetBands: PresetBandName | null): ActionResult {
    const labelError = this.checkNewLabel(label, null)
    if (labelError !== null) {
      return failure(labelError)
    }
    const formulaError = validateFormula(expression, this.settings.columns, null)
    if (formulaError !== null) {
      return failure(formulaError)
    }

    const newColumns: Column[] = [
      {
        key,
        label: label.trim(),
        dataType: 'number',
        group: 'Burden formulas',
        visible: true,
        removable: true,
        source: { kind: 'formula', expression },
      },
    ]
    // The band column goes right after the formula it belongs to.
    if (presetBands !== null) {
      newColumns.push(
        createBandColumn(`${key}Band`, `${label.trim()} band`, {
          sourceColumnKey: key,
          bands: getPresetBands(presetBands),
          presetName: presetBands,
        }),
      )
    }
    this.update({ columns: [...this.settings.columns, ...newColumns] })
    return success()
  }

  /** A filter on old band labels may no longer match, so it is removed when the bands change. */
  private removeFilterOnChangedBands(bandColumnKey: string): void {
    if (this.getFilter(bandColumnKey) !== undefined) {
      this.removeFilter(bandColumnKey)
    }
  }
}

/** Builds a band column for the given source column and ranges. */
function createBandColumn(key: string, label: string, band: Omit<BandSource, 'kind'>): Column {
  return {
    key,
    label,
    dataType: 'category',
    group: 'Bands',
    visible: true,
    removable: true,
    source: { kind: 'band', ...band },
  }
}

/** Trims the labels of the bands the user entered. */
function cleanBands(bands: Band[]): Band[] {
  return bands.map((band) => ({ label: band.label.trim(), below: band.below }))
}
