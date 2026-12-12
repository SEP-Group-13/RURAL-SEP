// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Column } from '~/data'
import type { RowSource } from '~/data/rowSources/RowSource'
import { View } from '~/data/views/View'
import { createDefaultViewSettings } from '~/data/views/viewSettings'
import BurdenFormulaMenu from './BurdenFormulaMenu'

afterEach(cleanup)

// The form never loads rows, so the view does not need a working row source.
const unusedRowSource: RowSource = { getPage: () => Promise.reject(new Error('not used in these tests')) }

/** A new view with one simulation column, "Bone scan (mSv)" (key simulation1). */
function createView() {
  const view = new View(createDefaultViewSettings('Test view'), unusedRowSource)
  view.addSimulationColumn('Bone scan (mSv)', 5)
  return view
}

/** Renders the form for `view`; with `column` it edits that formula. Returns the onClose spy. */
function renderMenu(view: View, column?: Column) {
  const onClose = vi.fn()
  render(<BurdenFormulaMenu view={view} column={column} onClose={onClose} />)
  return onClose
}

/** The column with the given label, to check what the form stored. */
const formulaOf = (view: View, label: string) => view.getSettings().columns.find((column) => column.label === label)

describe('BurdenFormulaMenu', () => {
  it('inserts a simulation column by name and stores its key', async () => {
    const view = createView()
    const onClose = renderMenu(view)
    const user = userEvent.setup()

    await user.type(screen.getByLabelText('Name'), 'Total')
    await user.click(screen.getByRole('button', { name: 'Radiation burden (mSv)' }))
    await user.type(screen.getByLabelText('Formula'), ' + ')
    await user.click(screen.getByRole('button', { name: 'Bone scan (mSv)' }))

    // the user sees the simulation's name in the formula field
    expect(screen.getByLabelText<HTMLTextAreaElement>('Formula').value).toBe('[radiationBurden] + [Bone scan (mSv)]')

    await user.click(screen.getByRole('button', { name: 'Add formula' }))

    // ...but the view stores the key, so renaming the simulation later keeps the formula working
    expect(formulaOf(view, 'Total')?.source).toEqual({
      kind: 'formula',
      expression: '[radiationBurden] + [simulation1]',
    })
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('accepts a simulation name typed in other capitals', async () => {
    const view = createView()
    renderMenu(view)
    const user = userEvent.setup()

    await user.type(screen.getByLabelText('Name'), 'Double scan')
    // user-event reads [ as the start of a key name; [[ types a literal [
    await user.type(screen.getByLabelText('Formula'), '[[bone SCAN (msv)] * 2')
    await user.click(screen.getByRole('button', { name: 'Add formula' }))

    expect(formulaOf(view, 'Double scan')?.source).toEqual({ kind: 'formula', expression: '[simulation1] * 2' })
  })

  it('shows the simulation name when editing a formula, and keeps the key when saving', async () => {
    const view = createView()
    view.addFormulaColumn('Total', '[radiationBurden] + [simulation1]')
    // the formula is stored with the key, as a saved view would have it
    renderMenu(view, formulaOf(view, 'Total'))

    expect(screen.getByLabelText<HTMLTextAreaElement>('Formula').value).toBe('[radiationBurden] + [Bone scan (mSv)]')

    await userEvent.setup().click(screen.getByRole('button', { name: 'Save formula' }))

    expect(formulaOf(view, 'Total')?.source).toEqual({
      kind: 'formula',
      expression: '[radiationBurden] + [simulation1]',
    })
  })
})
