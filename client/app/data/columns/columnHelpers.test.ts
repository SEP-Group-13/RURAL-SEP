import { describe, expect, it } from 'vitest'
import type { Column, ColumnSource } from '../types/column'
import { createDefaultColumns } from './defaultColumns'
import {
  createUniqueKey,
  fromFormulaDisplay,
  getFormulaReference,
  getLabelProblem,
  resolveFormulaReference,
  toFormulaDisplay,
} from './columnHelpers'

/**
 * A numeric column with the given key and source. The label defaults to the key, which is enough
 * for tests that only look at keys.
 */
function column(key: string, source: ColumnSource, label = key): Column {
  return { key, label, dataType: 'number', group: 'Simulations', visible: true, removable: true, source }
}

// New simulation, formula and band columns get keys such as simulation1, simulation2, ...
describe('createUniqueKey', () => {
  it('starts at 1', () => {
    expect(createUniqueKey('simulation', [])).toBe('simulation1')
  })

  it('skips keys of existing columns', () => {
    const columns = [column('simulation1', { kind: 'simulation', value: 5 })]

    expect(createUniqueKey('simulation', columns)).toBe('simulation2')
  })

  it('skips keys a formula refers to, also when that column was removed', () => {
    // simulation1 and simulation2 are gone, but the formula still names them
    const columns = [column('formula1', { kind: 'formula', expression: '[simulation1] + [simulation2]' })]

    expect(createUniqueKey('simulation', columns)).toBe('simulation3')
  })

  it('reuses the key of a removed column that nothing refers to', () => {
    // simulation1 was removed and no formula uses it, so it is free again
    const columns = [column('simulation2', { kind: 'simulation', value: 5 })]

    expect(createUniqueKey('simulation', columns)).toBe('simulation1')
  })
})

/*
 * The formula form shows simulation columns by name and every other column by key, while the view
 * stores keys only. These tests cover both directions of that conversion.
 */
describe('formula references', () => {
  const radiation = column('radiationBurden', { kind: 'yearly', metric: 'radiationMsv' }, 'Radiation burden (mSv)')
  const boneScan = column('simulation1', { kind: 'simulation', value: 5 }, 'Bone scan (mSv)')
  const columns = [radiation, boneScan]

  it('shows a simulation column by name and other columns by key', () => {
    expect(getFormulaReference(boneScan, columns)).toBe('Bone scan (mSv)')
    expect(getFormulaReference(radiation, columns)).toBe('radiationBurden')
  })

  it('keeps the key of a simulation whose name is another column key', () => {
    // showing [radiationBurden] for this simulation would read as the radiation burden column
    const clash = column('simulation2', { kind: 'simulation', value: 1 }, 'radiationBurden')

    expect(getFormulaReference(clash, [...columns, clash])).toBe('simulation2')
  })

  it('resolves a key, a simulation name ignoring capitals, and leaves unknown references', () => {
    expect(resolveFormulaReference('radiationBurden', columns)).toBe('radiationBurden')
    expect(resolveFormulaReference('simulation1', columns)).toBe('simulation1')
    expect(resolveFormulaReference('bone SCAN (msv)', columns)).toBe('simulation1')
    // only simulation names are resolved; other columns are referred to by key
    expect(resolveFormulaReference('Radiation burden (mSv)', columns)).toBe('Radiation burden (mSv)')
    expect(resolveFormulaReference('missing', columns)).toBe('missing')
  })

  it('converts a stored formula to the form and back', () => {
    const stored = '[radiationBurden] + [simulation1] * 2'
    const shown = '[radiationBurden] + [Bone scan (mSv)] * 2'

    expect(toFormulaDisplay(stored, columns)).toBe(shown)
    expect(fromFormulaDisplay(shown, columns)).toBe(stored)
  })

  it('leaves the rest of an unfinished formula as typed', () => {
    // the user may still be typing: spacing and the unclosed [ stay for the validation to report
    expect(fromFormulaDisplay('( [ Bone scan (mSv) ] +  [', columns)).toBe('( [simulation1] +  [')
    // empty and unknown references are left alone, so the error message names what the user typed
    expect(fromFormulaDisplay('[] + [missing]', columns)).toBe('[] + [missing]')
  })
})

// Checks the names users give to new or renamed columns.
describe('getLabelProblem', () => {
  // the default view's columns, e.g. Age and Radiation burden (mSv)
  const columns = createDefaultColumns()

  it('accepts a new name', () => {
    expect(getLabelProblem('Bone scan (mSv)', columns, null)).toBeNull()
  })

  it('rejects an empty name', () => {
    expect(getLabelProblem('  ', columns, null)).toBe('Enter a name for the column.')
  })

  it('rejects a name used by another column, ignoring capitals and spaces', () => {
    expect(getLabelProblem(' age ', columns, null)).toBe('A column named "age" already exists in this view.')
  })

  it('accepts the current name of the column being renamed', () => {
    expect(getLabelProblem('Age', columns, 'age')).toBeNull()
  })

  it('rejects [ and ], which formulas use to mark column names', () => {
    expect(getLabelProblem('Scan [mSv]', columns, null)).toBe(
      'A column name cannot contain [ or ], because formulas use them to mark column names.',
    )
    expect(getLabelProblem('Scan ]', columns, null)).not.toBeNull()
  })

  it('rejects the band column name of a numeric column, with or without a year', () => {
    expect(getLabelProblem('Radiation burden (mSv) band', columns, null)).toBe(
      '"Radiation burden (mSv) band" is the name of the band column of "Radiation burden (mSv)". Choose another name.',
    )
    expect(getLabelProblem('age BAND', columns, null)).not.toBeNull()
    expect(getLabelProblem('Age band 2025', columns, null)).not.toBeNull()
  })

  it('accepts names that only look like a band column name', () => {
    expect(getLabelProblem('Age band notes', columns, null)).toBeNull()
    expect(getLabelProblem('Sex band', columns, null)).toBeNull() // Sex is not numeric, so it never gets bands
  })

  // 'age' is passed as ownKey: the band column being added belongs to Age.
  it('lets a new band column take the band name of its own source column', () => {
    expect(getLabelProblem('Age band', columns, 'age')).toBeNull()
  })
})
