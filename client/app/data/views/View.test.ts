import { describe, expect, it } from 'vitest'
import type { RowSource } from '../rowSources/RowSource'
import { View } from './View'
import { createDefaultViewSettings } from './viewSettings'

const unusedRowSource: RowSource = { getPage: () => Promise.reject(new Error('not used in these tests')) }

/** A view with the simulation "Scan", "Total" built on it (with bands), and "Double" built on "Total". */
function viewWithFormulas(): View {
  const view = new View(createDefaultViewSettings('Test view'), unusedRowSource)
  view.addSimulationColumn('Scan', 5)
  view.addFormulaColumn('Total', '[radiationBurden] + [simulation1]', 'radiation')
  view.addFormulaColumn('Double', '[formula1] * 2')
  return view
}

describe('View.removeColumn', () => {
  it('keeps the formulas that used the column, and names them, also nested ones', () => {
    const view = viewWithFormulas()

    const result = view.removeColumn('simulation1')

    expect(view.getColumn('simulation1')).toBeUndefined()
    expect(view.getColumn('formula1')).toBeDefined()
    expect(result).toEqual({ ok: true, message: '"Total", "Double" used "Scan" and now show – until you edit them.' })
  })

  it('clears filters on dependent formulas and their bands, keeps the others, and says so', () => {
    const view = viewWithFormulas()
    view.setFilter({ columnKey: 'formula2', operator: 'between', value: { min: 1, max: null } })
    view.setFilter({ columnKey: 'formula1Band', operator: 'in', value: ['High'] })
    view.setFilter({ columnKey: 'age', operator: 'between', value: { min: 40, max: null } })

    const result = view.removeColumn('simulation1')

    expect(view.getFilters().map((filter) => filter.columnKey)).toEqual(['age'])
    expect(result).toMatchObject({ message: expect.stringContaining('Filters and sorting on them were removed.') })
  })

  it('clears a sort on a dependent formula', () => {
    const view = viewWithFormulas()
    view.setSort('formula2', 'desc')

    view.removeColumn('simulation1')

    expect(view.getSort()).toBeNull()
  })

  it('keeps a sort on another column', () => {
    const view = viewWithFormulas()
    view.setSort('age', 'asc')

    view.removeColumn('simulation1')

    expect(view.getSort()).toEqual({ columnKey: 'age', direction: 'asc' })
  })

  it('gives no message when no formula used the column', () => {
    const view = viewWithFormulas()

    expect(view.removeColumn('formula2')).toEqual({ ok: true })
  })

  it('names only formulas that stopped working because of this removal', () => {
    const view = viewWithFormulas()
    view.addSimulationColumn('Unused', 1)
    view.removeColumn('simulation1')

    expect(view.removeColumn('simulation2')).toEqual({ ok: true })
  })
})

describe('View.setFilter', () => {
  it('refuses a filter on a formula that uses a removed column', () => {
    const view = viewWithFormulas()
    view.removeColumn('simulation1')

    const result = view.setFilter({ columnKey: 'formula1', operator: 'between', value: { min: 1, max: null } })

    expect(result).toEqual({
      ok: false,
      error: '"Total" uses a column that was removed, so it cannot be filtered.',
    })
    expect(view.getFilters()).toEqual([])
  })
})
