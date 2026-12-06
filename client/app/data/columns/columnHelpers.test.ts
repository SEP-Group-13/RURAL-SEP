import { describe, expect, it } from 'vitest'
import type { Column, ColumnSource } from '../types/column'
import { createDefaultColumns } from './defaultColumns'
import { createUniqueKey, getLabelProblem } from './columnHelpers'

function column(key: string, source: ColumnSource): Column {
  return { key, label: key, dataType: 'number', group: 'Simulations', visible: true, removable: true, source }
}

describe('createUniqueKey', () => {
  it('starts at 1', () => {
    expect(createUniqueKey('simulation', [])).toBe('simulation1')
  })

  it('skips keys of existing columns', () => {
    const columns = [column('simulation1', { kind: 'simulation', value: 5 })]

    expect(createUniqueKey('simulation', columns)).toBe('simulation2')
  })

  it('skips keys a formula refers to, also when that column was removed', () => {
    const columns = [column('formula1', { kind: 'formula', expression: '[simulation1] + [simulation2]' })]

    expect(createUniqueKey('simulation', columns)).toBe('simulation3')
  })

  it('reuses the key of a removed column that nothing refers to', () => {
    const columns = [column('simulation2', { kind: 'simulation', value: 5 })]

    expect(createUniqueKey('simulation', columns)).toBe('simulation1')
  })
})

describe('getLabelProblem', () => {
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

  it('lets a new band column take the band name of its own source column', () => {
    expect(getLabelProblem('Age band', columns, 'age')).toBeNull()
  })
})
