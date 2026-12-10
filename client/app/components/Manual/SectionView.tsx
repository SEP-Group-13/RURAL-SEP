import { ArrowLeft, Check, CircleCheck } from 'lucide-react'
import { useEffect, useRef } from 'react'
import Glossary from './Glossary'
import { MANUAL_SECTIONS } from './content'
import { findSection, useManual } from './ManualContext'
import StepStatus from './StepStatus'
import type { ManualSection, ManualStep, PageId } from './types'

/** Styles for the text of a step, which content files write as plain HTML elements. */
const BODY =
  'text-sm [&_p]:mb-2 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:mb-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:mb-2 [&_li]:mb-1 [&_code]:font-mono [&_code]:text-xs [&_code]:px-1 [&_code]:rounded [&_code]:bg-sidebar-surface'

/** One section of the manual: its steps, each a panel the user can click to jump to. */
export default function SectionView({ section, targetOnScreen }: { section: ManualSection; targetOnScreen: boolean }) {
  const { state, backToList } = useManual()
  const finished = section.steps.length > 0 && state.stepIndex >= section.steps.length

  return (
    <div className="p-4">
      <button
        type="button"
        onClick={backToList}
        className="flex items-center gap-1 mb-3 text-sm rounded cursor-pointer opacity-80 hover:opacity-100"
      >
        <ArrowLeft className="size-[1em]" aria-hidden /> All sections
      </button>
      <h3 className="text-lg font-semibold">{section.title}</h3>
      <p className="mb-2 text-sm opacity-80">{section.summary}</p>
      {/*<p className="flex flex-wrap gap-1 mb-4" aria-label="Requirements covered">
        {section.urd.map((ref) => (
          <span key={ref} className="px-1.5 py-0.5 text-xs rounded bg-sidebar-surface opacity-80">
            URD {ref}
          </span>
        ))}
      </p>*/}

      {section.kind === 'glossary' ? (
        <Glossary />
      ) : (
        <ol className="grid gap-2">
          {section.steps.map((step, index) => (
            <StepPanel
              key={index}
              step={step}
              index={index}
              isLast={index === section.steps.length - 1}
              targetOnScreen={targetOnScreen}
              page={step.page ?? section.page}
            />
          ))}
        </ol>
      )}
      {finished && <Finished section={section} />}
    </div>
  )
}

function StepPanel({
  step,
  index,
  isLast,
  targetOnScreen,
  page,
}: {
  step: ManualStep
  index: number
  isLast: boolean
  targetOnScreen: boolean
  page: PageId | undefined
}) {
  const { state, section, goToStep, completeStep } = useManual()
  const active = state.stepIndex === index
  const done = section !== null && (state.completed[section.id] ?? []).includes(index)
  const ref = useRef<HTMLLIElement>(null)

  useEffect(() => {
    if (active && ref.current !== null) {
      revealInPane(ref.current)
    }
  }, [active])

  return (
    <li
      ref={ref}
      aria-current={active ? 'step' : undefined}
      className={`rounded border-2 ${active ? 'border-manual-accent bg-manual-accent-soft' : 'border-sidebar-surface'}`}
    >
      <button
        type="button"
        onClick={() => goToStep(index)}
        className="flex items-center w-full gap-2 p-2 text-left cursor-pointer"
      >
        <StepBadge index={index} active={active} done={done} />
        <span className={`flex-1 ${active ? 'font-semibold' : ''}`}>{step.title}</span>
        {step.optional === true && <span className="text-xs opacity-70">Optional</span>}
      </button>
      {active && (
        <div className="px-3 pb-3">
          <div className={BODY}>{step.body}</div>
          <StepStatus step={step} page={page} targetOnScreen={targetOnScreen} />
          <Related ids={step.related} />
          <div className="flex justify-between gap-2 mt-3">
            <button
              type="button"
              disabled={index === 0}
              onClick={() => goToStep(index - 1)}
              className="px-2 py-1 text-sm rounded cursor-pointer bg-sidebar-surface disabled:opacity-40 disabled:cursor-default"
            >
              Previous
            </button>
            <button
              type="button"
              onClick={() => completeStep(index)}
              className="px-3 py-1 text-sm font-semibold rounded cursor-pointer bg-manual-accent text-manual-accent-contrast"
            >
              {isLast ? 'Finish' : step.optional === true ? 'Skip' : 'Next'}
            </button>
          </div>
        </div>
      )}
    </li>
  )
}

/**
 * Scrolls the drawer pane so the element is in view. Not scrollIntoView: that would also scroll the
 * sliding container of the drawer sideways, which is overflow-hidden but still scrollable.
 */
function revealInPane(element: HTMLElement) {
  const pane = element.closest<HTMLElement>('[data-manual-pane]')
  if (pane === null) {
    return
  }
  const box = element.getBoundingClientRect()
  const view = pane.getBoundingClientRect()
  if (box.top < view.top) {
    pane.scrollBy({ top: box.top - view.top - 8, behavior: 'smooth' })
  } else if (box.bottom > view.bottom) {
    pane.scrollBy({ top: Math.min(box.bottom - view.bottom + 8, box.top - view.top - 8), behavior: 'smooth' })
  }
}

function StepBadge({ index, active, done }: { index: number; active: boolean; done: boolean }) {
  const base = 'flex items-center justify-center shrink-0 size-6 text-xs font-semibold rounded-full'
  if (active) {
    return <span className={`${base} bg-manual-accent text-manual-accent-contrast`}>{index + 1}</span>
  }
  if (done) {
    return (
      <span className={`${base} border-2 border-manual-accent text-manual-accent`} aria-label={`Step ${index + 1}, done`}>
        <Check className="size-3.5" />
      </span>
    )
  }
  return <span className={`${base} border-2 border-sidebar-surface`}>{index + 1}</span>
}

function Related({ ids }: { ids: string[] | undefined }) {
  const { openSection } = useManual()
  const sections = (ids ?? []).map(findSection).filter((section) => section !== null)
  if (sections.length === 0) {
    return null
  }
  return (
    <p className="flex flex-wrap items-center gap-1 mt-2 text-sm">
      <span className="opacity-70">See also:</span>
      {sections.map((section) => (
        <button
          key={section.id}
          type="button"
          onClick={() => openSection(section.id)}
          className="underline cursor-pointer text-manual-accent underline-offset-2"
        >
          {section.title}
        </button>
      ))}
    </p>
  )
}

function Finished({ section }: { section: ManualSection }) {
  const { backToList, openSection } = useManual()
  const position = MANUAL_SECTIONS.indexOf(section)
  const next = MANUAL_SECTIONS[position + 1]

  return (
    <div className="p-3 mt-4 rounded bg-sidebar-surface" role="status">
      <p className="flex items-center gap-2 mb-3 font-semibold">
        <CircleCheck className="size-[1.1em] text-manual-accent" aria-hidden /> Section done
      </p>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={backToList} className="px-2 py-1 text-sm rounded cursor-pointer bg-dashboard-surface">
          All sections
        </button>
        {next !== undefined && (
          <button
            type="button"
            onClick={() => openSection(next.id)}
            className="px-2 py-1 text-sm font-semibold rounded cursor-pointer bg-manual-accent text-manual-accent-contrast"
          >
            Next: {next.title}
          </button>
        )}
      </div>
    </div>
  )
}
