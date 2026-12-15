import { bandsAreEqual } from '../pipeline/bands'
import type { Column } from '../types/column'
import type { DatasetInfo } from '../types/dataset'
import { getNeededColumnKeys } from './brokenColumns'
import { getPresetBands } from './presetBands'

/**
 * A key no column has or refers to. A formula can still refer to a removed column; giving that key
 * to a new column would silently feed its values to the old formula.
 */
export function createUniqueKey(base: string, columns: Column[]): string {
  const taken = new Set(columns.flatMap((column) => [column.key, ...getNeededColumnKeys(column)]))
  let number = 1
  while (taken.has(`${base}${number}`)) {
    number += 1
  }
  return `${base}${number}`
}

/**
 * How the formula form shows a reference to `column`. Simulation columns have generated keys
 * (simulation1, …), so they are shown by name instead; every other column keeps its key. A name that
 * is also some column's key keeps showing the key, so a reference never means two columns.
 */
export function getFormulaReference(column: Column, columns: Column[]): string {
  const label = column.label.trim()
  const showLabel = column.source.kind === 'simulation' && !columns.some((other) => other.key === label)
  return showLabel ? label : column.key
}

/**
 * The column key a reference in the formula form stands for: a column key as it is, otherwise the
 * key of the simulation column with that name (ignoring capitals, as names are unique that way).
 * Unknown references are returned unchanged, so formula validation can report them.
 */
export function resolveFormulaReference(reference: string, columns: Column[]): string {
  if (columns.some((column) => column.key === reference)) {
    return reference
  }
  const wanted = reference.toLowerCase()
  const simulation = columns.find(
    (column) => column.source.kind === 'simulation' && column.label.trim().toLowerCase() === wanted,
  )
  return simulation?.key ?? reference
}

/** A stored formula as the formula form shows it: `[simulation1]` → `[Bone scan (mSv)]`. */
export function toFormulaDisplay(expression: string, columns: Column[]): string {
  return rewriteBracketedReferences(expression, (key) => {
    const column = columns.find((c) => c.key === key)
    return column === undefined ? key : getFormulaReference(column, columns)
  })
}

/** A formula from the formula form as it is stored: `[Bone scan (mSv)]` → `[simulation1]`. */
export function fromFormulaDisplay(expression: string, columns: Column[]): string {
  return rewriteBracketedReferences(expression, (reference) => resolveFormulaReference(reference, columns))
}

/*
 * Rewrites the text between [ and ], trimmed as the formula parser reads it, and leaves everything
 * else as typed. Works on unfinished formulas too; column names cannot contain [ or ].
 */
function rewriteBracketedReferences(expression: string, rewrite: (reference: string) => string): string {
  return expression.replace(/\[([^[\]]*)\]/g, (match, reference: string) =>
    reference.trim() === '' ? match : `[${rewrite(reference.trim())}]`,
  )
}

export function isLabelInUse(label: string, columns: Column[], exceptKey: string | null): boolean {
  const wanted = label.trim().toLowerCase()
  return columns.some((column) => column.key !== exceptKey && column.label.trim().toLowerCase() === wanted)
}

/**
 * Why a label cannot be used for a new or renamed column, or null when it can. `ownKey` is the column
 * being renamed, or for a new band column its source column, whose band name it may take.
 *
 * Besides empty and duplicate labels, it rejects labels the API would not accept:
 * - `[` or `]`, which mark column names in formulas
 * - the API name of a numeric column's band column, `<label> band` (optionally with a year),
 *   since any numeric column can get bands
 */
export function getLabelProblem(label: string, columns: Column[], ownKey: string | null): string | null {
  const trimmed = label.trim()
  if (trimmed === '') {
    return 'Enter a name for the column.'
  }
  if (trimmed.includes('[') || trimmed.includes(']')) {
    return 'A column name cannot contain [ or ], because formulas use them to mark column names.'
  }
  if (isLabelInUse(trimmed, columns, ownKey)) {
    return `A column named "${trimmed}" already exists in this view.`
  }
  const banded = columns.find(
    (column) => column.key !== ownKey && column.dataType === 'number' && isBandNameOf(trimmed, column.label),
  )
  if (banded !== undefined) {
    return `"${trimmed}" is the name of the band column of "${banded.label.trim()}". Choose another name.`
  }
  return null
}

function isBandNameOf(label: string, sourceLabel: string): boolean {
  const bandName = `${sourceLabel.trim()} band`.toLowerCase()
  const wanted = label.toLowerCase()
  return wanted === bandName || (wanted.startsWith(`${bandName} `) && /^\d{4}$/.test(wanted.slice(bandName.length + 1)))
}

export function getCategoryOptions(column: Column, datasetInfo: DatasetInfo): string[] {
  if (column.source.kind === 'band') {
    return column.source.bands.map((band) => band.label)
  }
  if (column.source.kind === 'field') {
    return datasetInfo.categoryValues[column.source.field] ?? []
  }
  return []
}

export function isBandColumnEdited(column: Column): boolean {
  if (column.source.kind !== 'band' || column.source.presetName === null) {
    return false
  }
  return !bandsAreEqual(column.source.bands, getPresetBands(column.source.presetName))
}
