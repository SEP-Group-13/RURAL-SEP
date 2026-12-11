import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import Button from '../Button/Button'
import ImportedFiles from './ImportedFiles'
import { PlaceholderTable, Region } from './Region'

const STEPS = ['Choose file', 'Check', 'Summary']

// The one filled button of a step. `!` beats the default background of Button.
const PRIMARY = 'bg-text-main! text-dashboard-surface'

export default function UploadTab() {
  const [step, setStep] = useState(0)
  const current = useRef<HTMLDivElement>(null)
  const moved = useRef(false)

  function goTo(next: number) {
    moved.current = true
    setStep(next)
  }

  // The clicked button disappears with its step, so move focus to the new one.
  useEffect(() => {
    if (moved.current) current.current?.focus()
  }, [step])

  return (
    <div role="tabpanel" className="grid gap-4">
      <section aria-label="Import stepper" className="grid gap-3">
        <ol className="flex flex-wrap gap-2">
          {STEPS.map((name, index) => (
            <li key={name} aria-current={index === step ? 'step' : undefined}
              className={`rounded px-2 py-1 ${index === step ? 'bg-sidebar-surface font-semibold' : 'opacity-70'}`}>
              {index + 1}. {name}
            </li>
          ))}
        </ol>
        {/* Only the current step is shown; each one replaces the one before. */}
        <div ref={current} tabIndex={-1} className="grid">
          {step === 0 && <ChooseFileStep onUpload={() => goTo(1)} />}
          {step === 1 && <CheckStep onConfirm={() => goTo(2)} onRestart={() => goTo(0)} />}
          {step === 2 && <SummaryStep onRestart={() => goTo(0)} />}
        </div>
      </section>
      {/* Below the steps: files can be removed without starting an import. */}
      <ImportedFiles />
    </div>
  )
}

// Step 1: a schema is required before a file can be uploaded.
function ChooseFileStep({ onUpload }: { onUpload: () => void }) {
  const [file, setFile] = useState<File>()
  const [schema, setSchema] = useState('')

  return (
    <Region title="Step 1: choose file and upload">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        {/* Options come from the schemas that the maintainers create. */}
        <label className="flex flex-wrap items-center gap-2">
          Schema
          <select className="rounded bg-sidebar-surface px-2 py-1 cursor-pointer" value={schema}
            onChange={(event) => setSchema(event.target.value)}>
            <option value="" disabled>Select a schema</option>
            {/* placeholder option, replace with the real schemas. */}
            <option value="placeholder">Schema name</option>
          </select>
        </label>
        {/* Only CSV is supported. */}
        <label className="flex flex-wrap items-center gap-2">
          CSV file
          <input type="file" accept=".csv"
            className="cursor-pointer file:mr-2 file:cursor-pointer file:rounded file:border-0 file:bg-sidebar-surface file:text-text-main file:px-2 file:py-1"
            onChange={(event) => setFile(event.target.files?.[0])} />
        </label>
        {/* Show the size.*/}
        {file && <span>Size: {formatSize(file.size)}</span>}
      </div>
      {/* Stays disabled until both a schema and a file are selected. */}
      {/* shortcut: only advances, upload here (with a progress bar) once there is an API. */}
      <Button className={`justify-self-start ${PRIMARY}`} disabled={!file || !schema} onClick={onUpload}>Upload</Button>
    </Region>
  )
}

// Bytes are hard to read for large files, so switch to KB or MB.
function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

// Step 2: results of the checks, then the preview to confirm.
function CheckStep({ onConfirm, onRestart }: { onConfirm: () => void; onRestart: () => void }) {
  return (
    <Region title="Step 2: validation and preview">
      {/* Whether the columns of the file match the selected schema. */}
      <FileProblems onRestart={onRestart} />

      <RowNotices />
      {/* Failed rows are listed above the preview. */}
      <Region title="Validation results list" nested>
        <PlaceholderTable columns={['Row', 'Field', 'Broken rule']} empty="No rows with errors" />
      </Region>
      <Region title="Preview table" nested>
        <PlaceholderTable columns={['Columns of the selected schema']} empty="Preview appears here" />
      </Region>
      <div className="flex flex-wrap gap-2">
        {/* The count is the number of accepted rows. */}
        <Button className={PRIMARY} onClick={onConfirm}>Confirm import (0 rows)</Button>
        {/* Cancelling discards the file without storing anything. */}
        <Button onClick={onRestart}>Cancel import</Button>
      </div>
    </Region>
  )
}

// Problems that reject the whole file: bad CSV structure or wrong columns.
function FileProblems({ onRestart }: { onRestart: () => void }) {
  return (
    <>
      {/* E.g., no header row, or values not separated by commas. */}
      <Region title="Format issues" nested>
        <p>Reason: -</p>
        <Button className="justify-self-start" onClick={onRestart}>Choose another file</Button>
      </Region>

      <Region title="Schema mismatch" nested>
        <p>Columns missing from the file: -</p>
        <p>Columns not in the schema: -</p>
        <div className="flex flex-wrap gap-2">
          <Button onClick={onRestart}>Try again</Button>
          <Button onClick={onRestart}>Cancel import</Button>
        </div>
      </Region>
    </>
  )
}

// Rows that need attention while the rest of the file can still be imported.
function RowNotices() {
  return (
    <>
      {/* Duplicates are skipped when storing. */}
      <Region title="Duplicate entries notice" nested>
        <p>Number of duplicates: -</p>
        <p>Row numbers: -</p>
      </Region>
      {/* Unknown IDs become new participants unless switched off. */}
      <Region title="Unlinked rows notice" nested>
        <p>Rows with an unknown participant ID: -</p>
        <label className="flex items-center gap-2 cursor-pointer">
          <input type="checkbox" role="switch" defaultChecked />
          Import unknown IDs as new participants
        </label>
      </Region>
    </>
  )
}

// Step 3: shown after a successful import.
function SummaryStep({ onRestart }: { onRestart: () => void }) {
  return (
    <Region title="Step 3: summary">
      <p>File: -</p>
      <p>Imported records: -</p>
      {/* A link, not a button, because it navigates away. */}
      <div className="flex flex-wrap gap-2">
        <Link to="/" className={`rounded px-2 py-1 ${PRIMARY}`}>View participants</Link>
        <Button onClick={onRestart}>Import another file</Button>
      </div>
    </Region>
  )
}
