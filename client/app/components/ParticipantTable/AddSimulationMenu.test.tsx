// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { RowSource } from '~/data/rowSources/RowSource'
import { View } from '~/data/views/View'
import { createDefaultViewSettings } from '~/data/views/viewSettings'
import AddSimulationMenu from './AddSimulationMenu'

afterEach(cleanup)

// The form never loads rows, so the view does not need a working row source.
const unusedRowSource: RowSource = { getPage: () => Promise.reject(new Error('not used in these tests')) }

/** Renders the form on a new view, and returns the view and the onClose spy. */
function renderMenu() {
  const view = new View(createDefaultViewSettings('Test view'), unusedRowSource)
  const onClose = vi.fn()
  render(<AddSimulationMenu view={view} onClose={onClose} />)
  return { view, onClose }
}

/** Fills in the fields that are given (an empty string leaves a field empty), then presses Add. */
async function submit(name: string, value: string) {
  const user = userEvent.setup()
  if (name !== '') {
    await user.type(screen.getByLabelText('Name'), name)
  }
  if (value !== '') {
    await user.type(screen.getByLabelText('Value'), value)
  }
  await user.click(screen.getByRole('button', { name: 'Add simulation column' }))
}

const simulations = (view: View) => view.getSettings().columns.filter((column) => column.source.kind === 'simulation')

describe('AddSimulationMenu', () => {
  it('adds the column with the given name and value, and closes', async () => {
    const { view, onClose } = renderMenu()

    await submit('Bone scan (mSv)', '5')

    expect(simulations(view)).toMatchObject([{ label: 'Bone scan (mSv)', source: { kind: 'simulation', value: 5 } }])
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('shows an error for a name already in use, also with other capitals or spaces', async () => {
    const { view, onClose } = renderMenu()
    view.addSimulationColumn('Bone scan', 5)

    await submit('  bone SCAN ', '3')

    expect(screen.getByText('A column named "bone SCAN" already exists in this view.')).toBeTruthy()
    expect(simulations(view)).toHaveLength(1)
    expect(onClose).not.toHaveBeenCalled()
  })

  it('shows an error for an empty name', async () => {
    const { view, onClose } = renderMenu()

    await submit('', '5')

    expect(screen.getByText('Enter a name for the column.')).toBeTruthy()
    expect(simulations(view)).toHaveLength(0)
    expect(onClose).not.toHaveBeenCalled()
  })

  it('shows an error for an empty value, and adds nothing', async () => {
    const { view, onClose } = renderMenu()

    await submit('Bone scan', '')

    expect(screen.getByText('The simulation value must be a number.')).toBeTruthy()
    expect(simulations(view)).toHaveLength(0)
    expect(onClose).not.toHaveBeenCalled()
  })

  it('accepts a decimal value and 0', async () => {
    const { view } = renderMenu()
    await submit('Chest X-ray', '0.02')
    cleanup()
    render(<AddSimulationMenu view={view} onClose={() => {}} />)
    await submit('No scan', '0')

    expect(simulations(view).map((column) => column.source)).toEqual([
      { kind: 'simulation', value: 0.02 },
      { kind: 'simulation', value: 0 },
    ])
  })

  it('clears the error once a field is changed', async () => {
    renderMenu()
    await submit('', '5')

    await userEvent.setup().type(screen.getByLabelText('Name'), 'B')

    expect(screen.queryByText('Enter a name for the column.')).toBeNull()
  })
})
