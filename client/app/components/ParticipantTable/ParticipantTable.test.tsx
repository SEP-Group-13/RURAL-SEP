// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { dataHandler } from '~/data'
import type { DatasetInfo } from '~/data'
import type { RowSource } from '~/data/rowSources/RowSource'
import { View } from '~/data/views/View'
import { createDefaultViewSettings } from '~/data/views/viewSettings'
import ParticipantTable from './ParticipantTable'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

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
    expect(screen.getByTitle('Options for Chest X-ray')).toBeTruthy()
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

    await user.click(screen.getByTitle('Options for Total'))
    await user.click(screen.getByRole('button', { name: 'Low → High' }))

    expect(screen.queryByRole('status')).toBeNull()
  })
})

describe('ParticipantTable column dropdown', () => {
  // Define a reusable age filter covering participants aged 18 through 65.
  const ageFilter = { columnKey: 'age', operator: 'between', value: { min: 18, max: 65 } } as const

  it('sorts from the dropdown and resets the filter and sort of a column', async () => {
    // Render the table and apply an initial age filter.
    const { view, user } = renderTable()
    view.setFilter(ageFilter)

    // Open the Age column options and select descending sort order.
    await user.click(screen.getByTitle('Options for Age'))
    await user.click(screen.getByRole('button', { name: 'High → Low' }))
    expect(view.getSort()).toEqual({ columnKey: 'age', direction: 'desc' })

    // Resetting the column must remove both its sort and filter.
    await user.click(screen.getByRole('button', { name: 'Reset column' }))
    expect(view.getSort()).toBeNull()
    expect(view.getFilters()).toEqual([])
  })

  it('shows a chip per filter that removes it', async () => {
    // Apply a filter and verify that its corresponding chip is displayed.
    const { view, user } = renderTable()
    view.setFilter(ageFilter)
    expect(await screen.findByText('Age: 18 – 65')).toBeTruthy()

    // Removing the chip must also remove the underlying view filter.
    await user.click(screen.getByTitle('Remove filter on Age'))
    expect(view.getFilters()).toEqual([])
  })

  it('offers to clear the filters when no participant matches them', async () => {
    // Apply an age filter that exercises the empty-results recovery action.
    const { view, user } = renderTable()
    view.setFilter(ageFilter)

    // Verify that the clear-filters action removes all active filters.
    await user.click(await screen.findByRole('button', { name: 'Clear filters' }))
    expect(view.getFilters()).toEqual([])
  })

  it('changes the bands of a burden and marks them as edited', async () => {
    // Open the radiation burden column's band configuration.
    const { view, user } = renderTable()
    await user.click(screen.getByTitle('Options for Radiation burden (mSv)'))

    // Change the first band's upper boundary and apply the configuration.
    await user.clear(screen.getByLabelText('Band 1 below'))
    await user.type(screen.getByLabelText('Band 1 below'), '5')
    await user.click(screen.getByRole('button', { name: 'Apply bands' }))

    // Verify that the underlying band definition contains the new boundary.
    const band = view.getColumn('radiationBand')
    expect(band?.source.kind === 'band' && band.source.bands[0]?.below).toBe(5)

    // Confirm that the interface marks the modified band configuration as edited.
    expect(screen.getByText('edited')).toBeTruthy()

    // Reopen the editor and restore the original preset configuration.
    await user.click(screen.getByTitle('Options for Radiation burden (mSv)'))
    await user.click(screen.getByRole('button', { name: 'Reset to preset' }))

    // Verify that the preset restores the original first boundary.
    expect((screen.getByLabelText('Band 1 below') as HTMLInputElement).value).toBe('3')
  })

  it('adds bands to a numeric column without bands, after an error for missing bounds', async () => {
    // Open the Age column editor, which initially has empty band boundaries.
    const { view, user } = renderTable()
    await user.click(screen.getByTitle('Options for Age'))

    // Applying incomplete bands must display the missing-bound validation error.
    await user.click(screen.getByRole('button', { name: 'Apply bands' }))
    expect(screen.getByText('Band "A" needs an upper bound. Only the last band has none.')).toBeTruthy()

    // Supply valid upper boundaries for the first two bands.
    await user.type(screen.getByLabelText('Band 1 below'), '40')
    await user.type(screen.getByLabelText('Band 2 below'), '65')

    // Apply the configuration and verify that the Age band column is created.
    await user.click(screen.getByRole('button', { name: 'Apply bands' }))
    expect(hasColumn(view, 'Age band')).toBe(true)
  })

  it('moves a column dropped on another header to its place', () => {
    // Render the table and locate the Sex column header as the drop target.
    const { view } = renderTable()
    const sexHeader = screen.getByTitle('Options for Sex').parentElement as HTMLElement

    // Simulate dropping the State column onto the Sex header.
    fireEvent.drop(sexHeader, { dataTransfer: { getData: () => 'state' } })

    // Verify that State is moved immediately before Sex in the visible column order.
    expect(view.getVisibleColumns().map((c) => c.key).slice(0, 4)).toEqual(['participantId', 'age', 'state', 'sex'])
  })

  it('counts only the years ticked in the time frame menu', async () => {
    // Provide dataset metadata containing two available years.
    const info: DatasetInfo = { refreshedAt: '', dataSourceMode: 'internal', years: [2022, 2023], contactFields: [], categoryValues: {} }

    // Mock the dataset metadata request to return the controlled test fixture.
    vi.spyOn(dataHandler, 'getDatasetInfo').mockResolvedValue(info)

    // Render the table and open the year-selection menu.
    const { view, user } = renderTable()
    await user.click(screen.getByRole('button', { name: 'Years: All years' }))

    // Deselect 2023 and verify that only 2022 remains selected.
    await user.click(await screen.findByLabelText('2023'))
    expect(view.getSelectedYears()).toEqual([2022])

    // The remaining selected year must be disabled to prevent deselecting all years.
    expect((screen.getByLabelText('2022') as HTMLInputElement).disabled).toBe(true)

    // Restore the all-years selection and verify its special state representation.
    await user.click(screen.getByLabelText('All years'))
    expect(view.getSelectedYears()).toBe('all')
  })
})
