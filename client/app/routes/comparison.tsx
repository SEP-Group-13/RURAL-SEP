import { useState } from 'react'
import Button from '~/components/Button/Button'
import ComparisonCard from '~/components/comparison/ComparisonCard'
import ComparisonChart from '~/components/comparison/ComparisonChart'
import type { ComparisonConfig, ComparisonSelection } from '~/components/comparison/comparisonTypes'
import type { ComparisonSettings, ComparisonSettingsStorage } from '~/components/comparison/comparisonSettings'
import { createBrowserComparisonSettingsStorage } from '~/components/comparison/comparisonSettings'
import { useViewHandlerState, viewHandler } from '~/data'

// The comparison page: the selection card where the user picks the views to compare and the
// chart to compare them with. The selection and the committed comparison are kept by the
// comparison settings, so they survive navigating away and browser restarts. Drawing the
// comparison chart is a next step.
const comparisonStorage: ComparisonSettingsStorage = createBrowserComparisonSettingsStorage()

export default function ComparisonRoute() {
  useViewHandlerState(viewHandler)
  const views = viewHandler.getViews()
  const [createError, setCreateError] = useState<string | null>(null)
  const [settings, setSettings] = useState<ComparisonSettings>(comparisonStorage.loadSettings)

  function createView() {
    const result = viewHandler.createView()
    if (!result.ok) {
      setCreateError(result.error)
    }
  }

  function changeSelection(next: ComparisonSelection) {
    setSettings({ ...settings, selection: next })
    comparisonStorage.saveSettings({ ...settings, selection: next })
  }

  function compare(next: ComparisonConfig) {
    setSettings({ ...settings, config: next })
    comparisonStorage.saveSettings({ ...settings, config: next })
  }

  if (views.length < 2) {
    return (
      <div className="p-3">
        <div className="grid content-start gap-2 border-2 border-sidebar-surface p-3">
          <p className="text-sm opacity-70">Comparing views needs at least two views.</p>
          <div>
            <Button onClick={createView}>Create a new view</Button>
          </div>
          {createError !== null && <p className="text-sm text-red-500">{createError}</p>}
        </div>
      </div>
    )
  }

  return (
    <div className="p-3">
      <div className="grid grid-cols-3 items-start gap-3">
        <div className="grid content-start gap-2 border-2 border-sidebar-surface p-3">
          <ComparisonCard views={views} selection={settings.selection} onSelectionChange={changeSelection} onCompare={compare} />
        </div>
        {settings.config !== null && (
          <div className="col-span-2 border-2 border-sidebar-surface p-3">
            <ComparisonChart config={settings.config} views={views} />
          </div>
        )}
      </div>
    </div>
  )
}
