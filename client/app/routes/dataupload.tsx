import { useState } from 'react'
import type { ReactNode } from 'react'
import SchemasTab from '../components/DataUpload/SchemasTab'
import UploadTab from '../components/DataUpload/UploadTab'

// The import page of the internal data source mode.
const TABS = ['Upload CSV', 'Schemas']

// Holds only the tab shell; the content of each tab lives in components/DataUpload.
export default function DataUpload() {
  // Uploading is the main task, so its tab is open on arrival.
  const [activeTab, setActiveTab] = useState(TABS[0])

  // The tab buttons expose their state to screen readers through aria-selected.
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

  // content-start keeps the regions at their natural height on tall screens.
  return (
    <div className="p-4 grid content-start gap-4">
      <div role="tablist" className="flex gap-1 border-b-2 border-sidebar-surface">{tabs}</div>
      {activeTab === 'Schemas' ? <SchemasTab /> : <UploadTab />}
    </div>
  )
}
