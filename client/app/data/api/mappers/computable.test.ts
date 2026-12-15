import { describe, expect, it } from 'vitest'
import { createDefaultColumns } from '../../columns/defaultColumns'
import { getPresetBands } from '../../columns/presetBands'
import type { Column, ColumnSource } from '../../types/column'
import type { ViewQuery } from '../../types/view'
import { toHistogramRequest } from './charts'
import { withoutBrokenColumns } from './computable'
import { MappingError } from './MappingError'
import { toQueryParticipantsRequest } from './view'

function column(key: string, source: ColumnSource): Column {
  return {
    key,
    label: `Label of ${key}`,
    dataType: source.kind === 'band' ? 'category' : 'number',
    group: 'Burden formulas',
    visible: true,
    removable: true,
    source,
  }
}

function formula(key: string, expression: string): Column {
  return column(key, { kind: 'formula', expression })
}

function query(added: Column[], changes: Partial<ViewQuery> = {}): ViewQuery {
  return {
    columns: [...createDefaultColumns(), ...added],
    filters: [],
    sort: null,
    selectedYears: 'all',
    excludedIds: [],
    ...changes,
  }
}

// simulation1 is not in the view: it was removed.
const BROKEN = formula('formula1', '[radiationBurden] + [simulation1]')

describe('withoutBrokenColumns', () => {
  it('returns the same query when every column can be computed', () => {
    const working = query([formula('formula1', '[radiationBurden] * 2')])

    expect(withoutBrokenColumns(working)).toBe(working)
  })

  it('drops a formula that references a removed column', () => {
    expect(withoutBrokenColumns(query([BROKEN])).columns).toEqual(createDefaultColumns())
  })

  it('drops formulas and bands built on a broken formula, in any column order', () => {
    const nested = formula('formula2', '[formula1] * 2')
    const band = column('formula2Band', {
      kind: 'band',
      sourceColumnKey: 'formula2',
      bands: getPresetBands('radiation'),
      presetName: 'radiation',
    })

    expect(withoutBrokenColumns(query([band, nested, BROKEN])).columns).toEqual(createDefaultColumns())
  })

  it('drops a sort on a broken formula and keeps any other sort', () => {
    const onBroken = query([BROKEN], { sort: { columnKey: 'formula1', direction: 'asc' } })
    const onAge = query([BROKEN], { sort: { columnKey: 'age', direction: 'asc' } })

    expect(withoutBrokenColumns(onBroken).sort).toBeNull()
    expect(withoutBrokenColumns(onAge).sort).toEqual({ columnKey: 'age', direction: 'asc' })
  })

  it('rejects a filter on a broken formula instead of dropping it', () => {
    const filtered = query([BROKEN], {
      filters: [{ columnKey: 'formula1', operator: 'between', value: { min: 1, max: null } }],
    })

    expect(() => withoutBrokenColumns(filtered)).toThrow(MappingError)
    expect(() => withoutBrokenColumns(filtered)).toThrow('"Label of formula1" uses a column that was removed')
  })
})

describe('requests for a view with a broken formula', () => {
  it('leaves the formula out of the table request', () => {
    const { body } = toQueryParticipantsRequest(query([BROKEN]), 1, 25)

    expect(body.view.formulas).toBeUndefined()
    expect(body.columns).not.toContain('Label of formula1')
  })

  it('still builds a chart of another column', () => {
    expect(toHistogramRequest([query([BROKEN])], 'age', 10).column).toBe('Age')
  })

  it('names the problem when the chart shows the broken formula itself', () => {
    expect(() => toHistogramRequest([query([BROKEN])], 'formula1', 10)).toThrow(
      '"Label of formula1" uses a column that was removed, so it cannot be shown in a chart.',
    )
  })
})
