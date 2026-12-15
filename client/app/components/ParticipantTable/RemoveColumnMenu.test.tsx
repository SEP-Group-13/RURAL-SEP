// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { RowSource } from '~/data/rowSources/RowSource'
import { View } from '~/data/views/View'
import { createDefaultViewSettings } from '~/data/views/viewSettings'
import RemoveColumnMenu from './RemoveColumnMenu'

afterEach(cleanup)

// The menu never loads rows, so the view does not need a working row source.
const unusedRowSource: RowSource = { getPage: () => Promise.reject(new Error('not used in these tests')) }

/** Renders the menu for the simulation "Scan", in a view where it is used by the formula "Total". */
function renderMenu() {
  const view = new View(createDefaultViewSettings('Test view'), unusedRowSource)
  view.addSimulationColumn('Scan', 5)
  view.addFormulaColumn('Total', '[radiationBurden] + [simulation1]')
  const scan = view.getSettings().columns.find((column) => column.key === 'simulation1')!
  const onResult = vi.fn()
  const onClose = vi.fn()
  render(<RemoveColumnMenu view={view} column={scan} onResult={onResult} onClose={onClose} />)
  return { view, onResult, onClose }
}

describe('RemoveColumnMenu', () => {
  it('names the column it will remove', () => {
    renderMenu()

    expect(screen.getByText(/Remove "Scan" from this view/)).toBeTruthy()
  })

  it('removes the column, reports the message naming the dependent formula, and closes', async () => {
    const { view, onResult, onClose } = renderMenu()

    await userEvent.setup().click(screen.getByRole('button', { name: 'Remove simulation column' }))

    expect(view.getSettings().columns.some((column) => column.key === 'simulation1')).toBe(false)
    expect(onResult).toHaveBeenCalledWith({
      ok: true,
      message: '"Total" used "Scan" and now show – until you edit them.',
    })
    expect(onClose).toHaveBeenCalledOnce()
  })
})
