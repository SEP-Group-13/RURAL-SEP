import { describe, expect, it } from 'vitest'
import { MAX_OPEN_VIEWS } from '../config'
import type { RowSource } from '../rowSources/RowSource'
import { failure } from '../types/result'
import { ViewHandler } from './ViewHandler'
import { createMemoryViewStorage } from './viewStorage'

// Saving never fetches rows.
const rowSource = {} as RowSource

const makeHandler = (storage = createMemoryViewStorage()) => new ViewHandler(rowSource, storage)

describe('saved views', () => {
  it('opens a saved view as a new view with every saved setting', () => {
    const storage = createMemoryViewStorage()
    const handler = makeHandler(storage)
    const view = handler.getActiveView()
    const defaultOrder = view.getColumns().map((column) => column.key)
    const changes = [
      view.setFilter({ columnKey: 'sex', operator: 'in', value: ['Female'] }),
      view.addSimulationColumn('Scan', 5),
      view.addFormulaColumn('Total', '[radiationBurden] + [simulation1]', 'radiation'),
      view.setBands('formula1Band', [
        { label: 'Low', below: 7 },
        { label: 'High', below: null },
      ]),
      view.moveColumn('state', 1),
    ]
    // A rejected change would leave nothing to round-trip.
    expect(changes.every((change) => change.ok)).toBe(true)
    view.excludeParticipants(['P1'])
    expect(view.getColumns().map((column) => column.key).slice(0, 3)).not.toEqual(defaultOrder.slice(0, 3))
    const { id, ...saved } = view.getSettings()

    expect(handler.saveActiveView('Study').ok).toBe(true)
    expect(view.getName()).toBe('Study')

    // A second handler on the same storage stands for a later session.
    const later = makeHandler(storage)
    later.deleteView(later.getActiveView().getId())
    expect(later.openSavedView('Study').ok).toBe(true)

    const opened = later.getActiveView().getSettings()
    expect(opened).toMatchObject({ ...saved, name: 'Study' })
    expect(opened.id).not.toBe(id)
  })

  it('rejects a name that another saved view uses, ignoring case', () => {
    const handler = makeHandler()
    handler.saveActiveView('Study')
    expect(handler.saveActiveView('study').ok).toBe(false)
    expect(handler.getSavedViewNames()).toEqual(['Study'])
  })

  it('opens no eleventh view', () => {
    const handler = makeHandler()
    handler.saveActiveView('Study')
    while (handler.getViews().length < MAX_OPEN_VIEWS) {
      handler.createView()
    }
    expect(handler.openSavedView('Study').ok).toBe(false)
    expect(handler.getViews()).toHaveLength(MAX_OPEN_VIEWS)
  })

  it('leaves open views unchanged when deleting a saved view', () => {
    const handler = makeHandler()
    handler.saveActiveView('Study')
    const before = handler.getActiveView().getSettings()

    expect(handler.deleteSavedView('Study').ok).toBe(true)
    expect(handler.getState().savedViewNames).toEqual([])
    expect(handler.getViews()).toHaveLength(1)
    expect(handler.getActiveView().getSettings()).toBe(before)
  })

  it('keeps the list when the browser cannot store it', () => {
    const storage = { ...createMemoryViewStorage(), saveSavedViews: () => failure('full') }
    const handler = makeHandler(storage)
    expect(handler.saveActiveView('Study')).toEqual(failure('full'))
    expect(handler.getSavedViewNames()).toEqual([])
    expect(handler.getActiveView().getName()).toBe('Default view')
  })

  it('does not erase views saved from another browser tab', () => {
    const storage = createMemoryViewStorage()
    const first = makeHandler(storage)
    const second = makeHandler(storage)
    first.saveActiveView('First')
    second.saveActiveView('Second')
    expect(storage.loadSavedViews().map((view) => view.name)).toEqual(['First', 'Second'])
  })
})
