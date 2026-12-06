import { describe, expect, it } from 'vitest'
import type { Column, ColumnSource } from '../types/column'
import { createUniqueKey } from './columnHelpers'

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
