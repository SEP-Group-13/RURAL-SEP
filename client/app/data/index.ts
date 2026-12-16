import type { ApiConsumer } from './api/ApiConsumer'
import { httpApi } from './api/HttpApi'
import { ChartHandler } from './charts/ChartHandler'
import { DataHandler } from './participants/DataHandler'
import type { RowSource } from './rowSources/RowSource'
import { ServerRowSource } from './rowSources/ServerRowSource'
import { addDemoViews } from './views/demoViews'
import { ViewHandler } from './views/ViewHandler'
import { createBrowserViewStorage } from './views/viewStorage'

/**
 * All data comes from /api/v1: the server computes rows and charts, the browser only sends view
 * settings and shows the results. In development the API mock answers (VITE_MOCK_API, app/mocks).
 */
export const api: ApiConsumer = httpApi

/** Fetches the rows of a view, one page at a time. */
export const rowSource: RowSource = new ServerRowSource(api)

/** Dataset info, participant details and participant search. */
export const dataHandler = new DataHandler(api)

/** Chart counts and histograms. */
export const chartHandler = new ChartHandler(api)

// Only view settings are stored in the browser, never participant data.
const viewStorage = createBrowserViewStorage()
// Checked before the ViewHandler is created, as it may save views of its own.
const isFirstVisit = viewStorage.loadOpenViews() === null

/** The open views and which one is active. */
export const viewHandler = new ViewHandler(rowSource, viewStorage)

// A first visit starts with example views instead of an empty screen.
if (isFirstVisit) {
  addDemoViews(viewHandler)
}

// Errors, helpers and constants that components use.
export { ApiError, getErrorMessage, isAbortError } from './api/ApiError'
// Column helpers, including the conversion between simulation names and keys in the formula form.
export {
  fromFormulaDisplay,
  getCategoryOptions,
  getFormulaReference,
  isBandColumnEdited,
  resolveFormulaReference,
  toFormulaDisplay,
} from './columns/columnHelpers'
export { PREDEFINED_FORMULAS } from './columns/predefinedFormulas'
export { getPresetBands } from './columns/presetBands'
export { MAX_OPEN_VIEWS, PAGE_SIZE } from './config'
export { getFilterOperatorFor } from './pipeline/filters'
export { validateFormula } from './pipeline/formula'
export { buildRequest, failedRequest, getLatestData, requestKey, useDataRequest } from './react/useDataRequest'
export { MAX_CHART_VIEWS } from './api/mappers/charts'
export { bandCellKey } from './api/mappers/rows'
export { ChartHandler } from './charts/ChartHandler'
// React hooks that load data and re-render when it changes.
export {
  useChartCounts,
  useDatasetInfo,
  useHistogram,
  useParticipantDetails,
  useViewHandlerState,
  useViewPage,
  useViewSettings,
  useViewsSettings,
} from './react/useView'
export { View } from './views/View'
export { ViewHandler } from './views/ViewHandler'
export { useParticipantSearch } from './react/useParticipantSearch'

// The data layer's types (plus the DataHandler class).
export type { ApiErrorKind } from './api/ApiError'
export type { ApiConsumer, RequestOptions } from './api/ApiConsumer'
export type { PredefinedFormulaName } from './columns/predefinedFormulas'
export { DataHandler } from './participants/DataHandler'
export type { SearchResult, SearchResults } from './participants/DataHandler'
export type { DataRequest, LoadErrorKind, LoadResult, LoadState } from './react/useDataRequest'
export type { RowSource } from './rowSources/RowSource'
export type { Band, PresetBandName } from './types/band'
export type { BurdenPreset } from './types/burden'
export type { ChartBucket, ChartCounts, CountSeries, Histogram, HistogramBin, HistogramSeries } from './types/charts'
export type { Column, ColumnDataType, ColumnGroup, ColumnSource } from './types/column'
export type { DatasetInfo, DataSourceMode } from './types/dataset'
export type { CategoryFilter, Filter, FilterOperator, NumberRange, RangeFilter, TextFilter } from './types/filter'
export type {
  Activity,
  ContactField,
  ExamElementTime,
  Participant,
  ParticipantDetails,
  YearlyTotals,
} from './types/participant'
export type { ActionResult } from './types/result'
export type { CellValue, RowPage, ViewRow } from './types/rows'
export type { SortDirection, SortRule, ViewChart, ViewChartMetric, ViewChartType, ViewQuery, ViewSettings, YearSelection } from './types/view'
export type { ViewHandlerState } from './views/ViewHandler'
export type { SearchState } from './react/useParticipantSearch'
