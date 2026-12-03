import { ChevronRight } from 'lucide-react'
import { useState } from 'react'
import type { ReactNode } from 'react'

const TABS = ['Upload CSV', 'Schemas']

export default function DataUpload() {
  const [activeTab, setActiveTab] = useState(TABS[0])

  const tabs: ReactNode[] = []
  for (const tab of TABS) {
    tabs.push(
      <button
        key={tab}
        type="button"
        role="tab"
        aria-selected={tab === activeTab}
        className={`py-1 px-2 rounded-t cursor-pointer hover:bg-sidebar-surface ${tab === activeTab ? 'bg-sidebar-surface' : ''}`}
        onClick={() => setActiveTab(tab)}
      >
        {tab}
      </button>,
    )
  }

  return (
    <div className="p-4 grid content-start gap-4">
      <div role="tablist" className="flex gap-1 border-b-2 border-sidebar-surface">{tabs}</div>
      {activeTab === 'Schemas' ? <SchemasTab /> : <UploadTab />}
    </div>
  )
}

function SchemasTab() {
  return (
    <div role="tabpanel">
      <Region title="Schema list" />
    </div>
  )
}

function UploadTab() {
  return (
    <div role="tabpanel" className="grid gap-4">

      <Region title="Step 1: choose file and upload" collapsible>
        <Region title="Schema dropdown" />
        <Region title="Select file" />
        <Region title="Progress bar" />
      </Region>

      <Region title="Step 2: check and preview" collapsible>
        <Region title="Checks" />
        <Region title="Preview table" />
      </Region>

      <Region title="Step 3: summary" collapsible>
        <Region title="Import summary" />
      </Region>

      <Region title="Imported files table"/>

    </div>
  )
}

function Region({ title, collapsible, children }: { title: string; collapsible?: boolean; children?: ReactNode }) {
  const heading = <h2 className="text-m opacity-100">{title}</h2>
  return (
    <section aria-label={title} className="grid content-start gap-2 rounded bg-sidebar-surface p-3">
      {collapsible ? (
        <details open className="group/region">
          <summary className="flex items-center gap-1 cursor-pointer list-none [&::-webkit-details-marker]:hidden">
            <ChevronRight className="size-4 group-open/region:rotate-90" aria-hidden />
            {heading}
          </summary>
          <div className="mt-2 grid gap-2">{children}</div>
        </details>
      ) : (
        <>
          {heading}
          {children}
        </>
      )}
    </section>
  )
}
