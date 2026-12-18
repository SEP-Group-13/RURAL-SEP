import { BookOpen, X } from 'lucide-react'
import { useState } from 'react'
import { useManual } from './ManualContext'
import SectionList from './SectionList'
import SectionView from './SectionView'
import Spotlight from './Spotlight'
import { drawerSide } from './targets'
import { useStepRuntime } from './useStepRuntime'

const DRAWER_WIDTH = 360

/**
 * The user manual drawer (URD A.4.2). It opens at the list of sections; picking one slides to its
 * steps, which highlight the control to use and move on as the user uses it.
 */
export default function ManualDrawer() {
  const { state, section, close, completeStep } = useManual()
  const stepIndex = state.stepIndex
  const step = state.open && section !== null ? (section.steps[stepIndex] ?? null) : null
  const { rect } = useStepRuntime(step, `${state.open}:${section?.id}:${stepIndex}`, () => completeStep(stepIndex))

  // Keep the last section on its pane while the drawer slides back to the list.
  const [shownSection, setShownSection] = useState(section)
  if (section !== null && section !== shownSection) {
    setShownSection(section)
  }

  if (!state.open) {
    return null
  }

  const side = drawerSide(step?.target === undefined ? null : rect, DRAWER_WIDTH, window.innerWidth)
  const showingSection = section !== null

  return (
    <>
      {step?.target !== undefined && rect !== null && <Spotlight rect={rect} />}
      <aside
        data-manual-ui
        role="dialog"
        aria-modal="false"
        aria-label="User manual"
        className={`fixed top-0 bottom-0 z-[1000] flex flex-col max-w-[90vw] bg-dashboard-surface text-text-main shadow-2xl border-sidebar-surface ${
          side === 'right' ? 'right-0 border-l-2' : 'left-0 border-r-2'
        }`}
        style={{ width: DRAWER_WIDTH }}
      >
        <header className="flex items-center gap-2 px-4 py-3 border-b-2 border-sidebar-surface">
          <BookOpen className="size-[1.1em] text-manual-accent" aria-hidden />
          <h2 className="flex-1 font-semibold">User manual</h2>
          <button
            type="button"
            onClick={close}
            aria-label="Close manual"
            title="Close manual"
            className="p-1 rounded cursor-pointer hover:bg-sidebar-surface"
          >
            <X className="size-[1.1em]" />
          </button>
        </header>

        {/* Moving focus into a pane can scroll this container sideways; only the transform may move it. */}
        <div className="relative flex-1 overflow-hidden" onScroll={(event) => (event.currentTarget.scrollLeft = 0)}>
          <div
            className="flex h-full w-[200%] transition-transform duration-300 ease-out motion-reduce:transition-none"
            style={{ transform: showingSection ? 'translateX(-50%)' : 'translateX(0)' }}
          >
            <div data-manual-pane className="w-1/2 h-full overflow-y-auto" inert={showingSection}>
              <SectionList />
            </div>
            <div data-manual-pane className="w-1/2 h-full overflow-y-auto" inert={!showingSection}>
              {shownSection !== null && (
                <SectionView key={shownSection.id} section={shownSection} targetOnScreen={rect !== null} />
              )}
            </div>
          </div>
        </div>
      </aside>
    </>
  )
}
