import { useLocation, useNavigate } from 'react-router'
import { PAGES } from './targets'
import type { Advance, ManualStep, PageId } from './types'

function waitingFor(advance: Advance): string {
  switch (advance.on) {
    case 'click':
    case 'appear':
      return 'click the highlighted control'
    case 'edit':
      return 'type or choose in the highlighted area'
    case 'page':
      return `go to the ${PAGES[advance.page].label} page`
    default:
      return 'use the highlighted control'
  }
}

/**
 * What the active step is waiting for, or why its control is not highlighted: it is on another page,
 * it opens from an earlier step, or it is not in this version of the dashboard.
 */
export default function StepStatus({
  step,
  page,
  targetOnScreen,
}: {
  step: ManualStep
  page: PageId | undefined
  targetOnScreen: boolean
}) {
  const { pathname } = useLocation()
  const navigate = useNavigate()

  if (step.target === undefined || targetOnScreen) {
    if (step.advance === undefined) {
      return null
    }
    return (
      <p className="flex items-center gap-2 mt-2 text-sm" role="status">
        <span className="rounded-full size-2 bg-manual-accent animate-pulse" aria-hidden />
        Waiting for you to {waitingFor(step.advance)}.
      </p>
    )
  }

  const info = page === undefined ? undefined : PAGES[page]
  if (info !== undefined && !info.match(pathname)) {
    return (
      <div className="mt-2 text-sm" role="status">
        <p className="mb-1">This step is on the {info.label} page.</p>
        {info.path !== undefined ? (
          <button
            type="button"
            onClick={() => navigate(info.path!)}
            className="px-2 py-1 rounded cursor-pointer bg-sidebar-surface"
          >
            Go to {info.label}
          </button>
        ) : (
          <p className="opacity-80">Open a participant first, from the table or the search bar.</p>
        )}
      </div>
    )
  }

  return (
    <p className="mt-2 text-sm opacity-80" role="status">
      The control for this step is not on screen. It may open from the previous step, or not be part of this version yet.
    </p>
  )
}
