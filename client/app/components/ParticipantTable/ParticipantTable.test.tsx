// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it } from 'vitest'
import type { RowSource } from '~/data/rowSources/RowSource'
import { View } from '~/data/views/View'
import { createDefaultViewSettings } from '~/data/views/viewSettings'
import ParticipantTable from './ParticipantTable'

afterEach(cleanup)

// These tests are about the toolbar and column menus, so every page is empty.
const emptyRowSource: RowSource = {
  getPage: (pageSize, pageNumber) =>
    Promise.resolve({ rows: [], pageNumber, pageSize, totalRows: 0, totalPages: 1, bandYears: {} }),
}

/** Renders the table for a view with the simulation "Scan" and the formula "Total" that uses it. */
function renderTable() {
  const view = new View(createDefaultViewSettings('Test view'), emptyRowSource)
  view.addSimulationColumn('Scan', 5)
  view.addFormulaColumn('Total', '[radiationBurden] + [simulation1]')
  render(
    <MemoryRouter>
      <ParticipantTable view={view} />
    </MemoryRouter>,
  )
  return { view, user: userEvent.setup() }
}

const hasColumn = (view: View, label: string) => view.getSettings().columns.some((column) => column.label === label)

describe('ParticipantTable simulation columns', () => {
  it('adds a simulation column from the toolbar', async () => {
    const { view, user } = renderTable()

    await user.click(screen.getByRole('button', { name: 'Add simulation' }))
    await user.type(screen.getByLabelText('Name'), 'Chest X-ray')
    await user.type(screen.getByLabelText('Value'), '0.02')
    await user.click(screen.getByRole('button', { name: 'Add simulation column' }))

    expect(hasColumn(view, 'Chest X-ray')).toBe(true)
    expect(screen.getByTitle('Sort by Chest X-ray')).toBeTruthy()
  })

  it('offers Remove only in the menu of a simulation column', async () => {
    const { user } = renderTable()

    await user.click(screen.getByTitle('Options for Total'))
    expect(screen.queryByRole('tab', { name: 'Remove' })).toBeNull()
    await user.keyboard('{Escape}')

    await user.click(screen.getByTitle('Options for Scan'))
    expect(screen.getByRole('tab', { name: 'Remove' })).toBeTruthy()
  })

  it('removes a simulation and says which formulas were left empty', async () => {
    const { view, user } = renderTable()

    await user.click(screen.getByTitle('Options for Scan'))
    await user.click(screen.getByRole('tab', { name: 'Remove' }))
    await user.click(screen.getByRole('button', { name: 'Remove simulation column' }))

    expect(hasColumn(view, 'Scan')).toBe(false)
    expect(screen.getByRole('status').textContent).toBe('"Total" used "Scan" and now show – until you edit them.')
  })

  it('hides the message at the next change to the view', async () => {
    const { user } = renderTable()
    await user.click(screen.getByTitle('Options for Scan'))
    await user.click(screen.getByRole('tab', { name: 'Remove' }))
    await user.click(screen.getByRole('button', { name: 'Remove simulation column' }))

    await user.click(screen.getByTitle('Sort by Total'))

    expect(screen.queryByRole('status')).toBeNull()
  })
})
