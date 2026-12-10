import { useState } from 'react'
import { Link } from 'react-router'
import Button from '../Button/Button'
import ImportedFiles from './ImportedFiles'
import { PlaceholderTable, Region } from './Region'

export default function UploadTab() {
  return (
    <div role="tabpanel" className="grid gap-4">
      {/* The steps follow the order of an import, top to bottom. */}
      <section aria-label="Import stepper" className="grid gap-4">
        <ChooseFileStep />
        <CheckStep />
        <SummaryStep />
      </section>
      {/* Below the steps: files can be removed without starting an import. */}
      <ImportedFiles />
    </div>
  )
}

// Step 1: a schema is required before a file can be uploaded.
function ChooseFileStep() {
  const [file, setFile] = useState<File>()
  const [schema, setSchema] = useState('')

  return (
    <Region title="Step 1: choose file and upload" collapsible open>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        {/* Options come from the schemas that the maintainers create. */}
        <label className="flex flex-wrap items-center gap-2">
          <select className="rounded border px-2 py-1" value={schema}
            onChange={(event) => setSchema(event.target.value)}>
            <option value="" disabled>Select a schema</option>
            {/* placeholder option, replace with the real schemas. */}
            <option value="placeholder">Schema name</option>
          </select>
        </label>
        {/* Only CSV is supported. */}
        <label className="flex flex-wrap items-center gap-2">
          <input type="file" accept=".csv"
            className="cursor-pointer file:mr-2 file:cursor-pointer file:rounded file:border file:bg-sidebar-surface file:px-2 file:py-1"
            onChange={(event) => setFile(event.target.files?.[0])} />
        </label>
        {/* Show the size.*/}
        {file && <span>Size: {formatSize(file.size)}</span>}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {/* Stays disabled until both a schema and a file are selected. */}
        <Button className="border" disabled={!file || !schema}>Upload</Button>
        {/* Large files take some time, so show the progress. */}
        <progress value={0} max={100} aria-label="Upload progress" />
      </div>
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
function CheckStep() {
  return (
    <Region title="Step 2: validation and preview" collapsible>
      {/* Whether the columns of the file match the selected schema. */}
      <FileProblems />
      
      <RowNotices />
      {/* Failed rows are listed above the preview. */}
      <Region title="Validation results list">
        <PlaceholderTable columns={['Row', 'Field', 'Broken rule']} />
      </Region>
      <Region title="Preview table">
        <PlaceholderTable columns={['Columns of the selected schema']} />
      </Region>
      <div className="flex flex-wrap gap-2">
        {/* The count is the number of accepted rows. */}
        <Button className="border">Confirm import (0 rows)</Button>
        {/* Cancelling discards the file without storing anything. */}
        <Button className="border">Cancel import</Button>
      </div>
    </Region>
  )
}

// Problems that reject the whole file: bad CSV structure or wrong columns.
function FileProblems() {
  return (
    <>
      {/* E.g., no header row, or values not separated by commas. */}
      <Region title="Format issues">
        <p>Reason: -</p>
        <Button className="justify-self-start border">Choose another file</Button>
      </Region>

      <Region title="Schema mismatch">
        <p>Columns missing from the file: -</p>
        <p>Columns not in the schema: -</p>
        <div className="flex flex-wrap gap-2">
          <Button className="border">Try again</Button>
          <Button className="border">Cancel import</Button>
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
      <Region title="Duplicate entries notice">
        <p>Number of duplicates: -</p>
        <p>Row numbers: -</p>
      </Region>
      {/* Unknown IDs become new participants unless switched off. */}
      <Region title="Unlinked rows notice">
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
function SummaryStep() {
  return (
    <Region title="Step 3: summary" collapsible>
      <p>File: -</p>
      <p>Imported records: -</p>
      {/* A link, not a button, because it navigates away. */}
      <Link to="/" className="justify-self-start rounded border px-2 py-1">View participants</Link>
    </Region>
  )
}
