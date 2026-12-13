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
  const ageFilter = { columnKey: 'age', operator: 'between', value: { min: 18, max: 65 } } as const

  it('sorts from the dropdown and resets the filter and sort of a column', async () => {
    const { view, user } = renderTable()
    view.setFilter(ageFilter)
    await user.click(screen.getByTitle('Options for Age'))
    await user.click(screen.getByRole('button', { name: 'High → Low' }))
    expect(view.getSort()).toEqual({ columnKey: 'age', direction: 'desc' })

    await user.click(screen.getByRole('button', { name: 'Reset column' }))
    expect(view.getSort()).toBeNull()
    expect(view.getFilters()).toEqual([])
  })

  it('shows a chip per filter that removes it', async () => {
    const { view, user } = renderTable()
    view.setFilter(ageFilter)
    expect(await screen.findByText('Age: 18 – 65')).toBeTruthy()
    await user.click(screen.getByTitle('Remove filter on Age'))
    expect(view.getFilters()).toEqual([])
  })

  it('offers to clear the filters when no participant matches them', async () => {
    const { view, user } = renderTable()
    view.setFilter(ageFilter)
    await user.click(await screen.findByRole('button', { name: 'Clear filters' }))
    expect(view.getFilters()).toEqual([])
  })

  it('changes the bands of a burden and marks them as edited', async () => {
    const { view, user } = renderTable()
    await user.click(screen.getByTitle('Options for Radiation burden (mSv)'))
    await user.clear(screen.getByLabelText('Band 1 below'))
    await user.type(screen.getByLabelText('Band 1 below'), '5')
    await user.click(screen.getByRole('button', { name: 'Apply bands' }))

    const band = view.getColumn('radiationBand')
    expect(band?.source.kind === 'band' && band.source.bands[0]?.below).toBe(5)
    expect(screen.getByText('edited')).toBeTruthy()

    await user.click(screen.getByTitle('Options for Radiation burden (mSv)'))
    await user.click(screen.getByRole('button', { name: 'Reset to preset' }))
    expect((screen.getByLabelText('Band 1 below') as HTMLInputElement).value).toBe('3')
  })

  it('adds bands to a numeric column without bands, after an error for missing bounds', async () => {
    const { view, user } = renderTable()
    await user.click(screen.getByTitle('Options for Age'))
    await user.click(screen.getByRole('button', { name: 'Apply bands' }))
    expect(screen.getByText('Band "A" needs an upper bound. Only the last band has none.')).toBeTruthy()

    await user.type(screen.getByLabelText('Band 1 below'), '40')
    await user.type(screen.getByLabelText('Band 2 below'), '65')
    await user.click(screen.getByRole('button', { name: 'Apply bands' }))
    expect(hasColumn(view, 'Age band')).toBe(true)
  })

  it('moves a column dropped on another header to its place', () => {
    const { view } = renderTable()
    const sexHeader = screen.getByTitle('Options for Sex').parentElement as HTMLElement
    fireEvent.drop(sexHeader, { dataTransfer: { getData: () => 'state' } })
    expect(view.getVisibleColumns().map((c) => c.key).slice(0, 4)).toEqual(['participantId', 'age', 'state', 'sex'])
  })

  it('counts only the years ticked in the time frame menu', async () => {
    const info: DatasetInfo = { refreshedAt: '', dataSourceMode: 'internal', years: [2022, 2023], contactFields: [], categoryValues: {} }
    vi.spyOn(dataHandler, 'getDatasetInfo').mockResolvedValue(info)
    const { view, user } = renderTable()
    await user.click(screen.getByRole('button', { name: 'Years: All years' }))
    await user.click(await screen.findByLabelText('2023'))
    expect(view.getSelectedYears()).toEqual([2022])
    expect((screen.getByLabelText('2022') as HTMLInputElement).disabled).toBe(true)

    await user.click(screen.getByLabelText('All years'))
    expect(view.getSelectedYears()).toBe('all')
  })
})
