import { CircleCheck, ChevronRight } from 'lucide-react'
import { GROUP_ORDER, MANUAL_SECTIONS } from './content'
import { useManual } from './ManualContext'
import type { ManualSection } from './types'

/** The manual sections list (URD A.4.2 step 2): every feature, grouped by where it is. */
export default function SectionList() {
  return (
    <div className="p-4">
      <p className="text-sm mb-4 opacity-80">
        Pick a topic. The manual highlights each control in turn and moves on as you use it. Click a step to jump to it.
      </p>
      {GROUP_ORDER.map((group) => {
        const sections = MANUAL_SECTIONS.filter((section) => section.group === group)
        return (
          <section key={group} className="mb-4">
            <h3 className="mb-1 text-xs font-semibold tracking-wide uppercase opacity-70">{group}</h3>
            <ul className="grid gap-1">
              {sections.map((section) => (
                <li key={section.id}>
                  <SectionButton section={section} />
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </div>
  )
}

function SectionButton({ section }: { section: ManualSection }) {
  const { state, openSection } = useManual()
  const done = state.completed[section.id]?.length ?? 0
  const total = section.steps.length
  const finished = total > 0 && done >= total

  return (
    <button
      type="button"
      onClick={() => openSection(section.id)}
      className="flex items-center w-full gap-2 p-2 text-left rounded cursor-pointer hover:bg-sidebar-surface"
    >
      <span className="flex-1 min-w-0">
        <span className="block font-semibold">{section.title}</span>
        <span className="block text-sm opacity-80">{section.summary}</span>
      </span>
      {finished ? (
        <CircleCheck className="size-[1.1em] shrink-0 text-manual-accent" aria-label="Done" />
      ) : (
        total > 0 && (
          <span className="text-xs shrink-0 opacity-70" aria-label={`${done} of ${total} steps done`}>
            {done}/{total}
          </span>
        )
      )}
      <ChevronRight className="size-[1em] shrink-0 opacity-60" aria-hidden />
    </button>
  )
}
