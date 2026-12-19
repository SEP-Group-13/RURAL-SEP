import { Bookmark, Save, Trash } from 'lucide-react'
import { useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import Button from '~/components/Button/Button'
import { useViewHandlerState, viewHandler } from '~/data'

// Only one of the two panels is open at a time.
type Panel = 'save' | 'list'

/**
 * The 'Save view' and 'Saved views' buttons of the view bar.
 * The view handler does the storing and the checks.
 * Saved views stay in this browser; they are not shared between users or devices.
 */
export default function SavedViews() {
  const { savedViewNames } = useViewHandlerState(viewHandler)
  const [panel, setPanel] = useState<Panel | null>(null)

  const close = () => setPanel(null)
  const toggle = (next: Panel) => setPanel(panel === next ? null : next)

  // Opening and deleting are one-click actions, so the panel closes after them.
  const run = (action: () => void) => {
    action()
    close()
  }

  return (
    <div className="relative ml-auto flex shrink-0 items-center gap-1 pl-2">
      <Button className="flex items-center gap-1 rounded-b-none" aria-expanded={panel === 'save'} onClick={() => toggle('save')}>
        <Save className="size-[1em]" />
        Save view
      </Button>
      <Button className="flex items-center gap-1 rounded-b-none" aria-expanded={panel === 'list'} onClick={() => toggle('list')}>
        <Bookmark className="size-[1em]" />
        Saved views
      </Button>

      {panel === 'save' && (
        <Dropdown onClose={close}>
          <SaveViewForm onSaved={close} />
        </Dropdown>
      )}

      {panel === 'list' && (
        <Dropdown onClose={close}>
          {savedViewNames.length === 0 && <p className="px-2 py-1">No saved views</p>}
          <ul className="max-h-64 overflow-y-auto">
            {savedViewNames.map((name) => (
              <li key={name} className="flex items-center gap-1">
                {/* With ten views open the view handler refuses, and the panel just closes. */}
                <button
                  type="button"
                  className="min-w-0 flex-1 cursor-pointer truncate px-2 py-1 text-left hover:bg-route-button-hover-bg"
                  onClick={() => run(() => viewHandler.openSavedView(name))}
                >
                  {name}
                </button>
                <button
                  type="button"
                  className="shrink-0 cursor-pointer p-2 hover:bg-route-button-hover-bg"
                  aria-label={`Delete saved view ${name}`}
                  onClick={() => run(() => viewHandler.deleteSavedView(name))}
                >
                  <Trash className="size-[1em]" />
                </button>
              </li>
            ))}
          </ul>
        </Dropdown>
      )}
    </div>
  )
}

/**
 * A panel under the buttons. The invisible backdrop closes it on a click anywhere else.
 * A backdrop instead of focus tracking, because some browsers do not focus a clicked button.
 * It is aligned to the right, so it stays on screen when the tabs fill the bar.
 */
function Dropdown({ children, onClose }: { children: ReactNode; onClose: () => void }) {
  return (
    <>
      <div className="fixed inset-0 z-40" aria-hidden="true" onClick={onClose} />
      <div className="absolute top-full right-0 z-50 w-64 rounded bg-sidebar-surface p-2 shadow-lg">{children}</div>
    </>
  )
}

/**
 * Asks for the name. It stays open with the reason when saving fails, so the user can retype.
 * A form, so that Enter saves as well as the button.
 * The name is validated by the view handler, not here.
 */
function SaveViewForm({ onSaved }: { onSaved: () => void }) {
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)

  const submit = (event: FormEvent) => {
    // Keep the page from reloading on submit.
    event.preventDefault()
    const result = viewHandler.saveActiveView(name)
    if (result.ok) {
      onSaved()
    } else {
      setError(result.error)
    }
  }

  return (
    <form className="flex flex-col gap-2" onSubmit={submit}>
      <label className="flex flex-col gap-1">
        View name
        <input
          autoFocus
          className="rounded border border-route-button-hover-bg bg-dashboard-surface px-2 py-1"
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </label>
      {error && <p role="alert">{error}</p>}
      <Button type="submit" className="border border-route-button-hover-bg">
        Save
      </Button>
    </form>
  )
}
