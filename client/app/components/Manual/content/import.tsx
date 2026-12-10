import type { ManualSection } from '../types'
import { anchor, sidebarLink } from './anchors'

/** URD A.5.1. */
const importData: ManualSection = {
  id: 'import',
  group: 'Data',
  title: 'Importing data (internal mode)',
  summary: 'Upload a CSV file into the internal database, check it and confirm the import.',
  urd: ['A.5.1', 'URF 5.5 – 5.19'],
  page: 'upload',
  steps: [
    {
      title: 'Open the Data Upload screen',
      target: sidebarLink('/upload'),
      advance: { on: 'page', page: 'upload' },
      body: (
        <p>
          Click <b>Data Upload</b> in the sidebar. It is there only when the dashboard runs in the internal data source mode. Upload
          synthetic or public data only: real RURAL data never leaves the RURAL environment.
        </p>
      ),
      related: ['data-source'],
    },
    {
      title: 'Pick the schema of the file',
      target: anchor('schema-dropdown'),
      advance: { on: 'edit' },
      body: (
        <p>
          The schema says which columns and data types the file must have. The Schemas tab lists every schema with its columns. Ask
          the maintainer for a new schema when a new study is added.
        </p>
      ),
    },
    {
      title: 'Choose the file',
      target: anchor('choose-file-button'),
      advance: { on: 'appear', target: anchor('selected-file-card') },
      body: <p>Click <b>Choose file</b> and select a CSV file. Its name and size are shown.</p>,
    },
    {
      title: 'Upload it',
      target: anchor('upload-button'),
      advance: { on: 'click' },
      body: <p>Click <b>Upload</b>. A progress bar shows how far the upload is.</p>,
    },
    {
      title: 'Check the preview',
      target: anchor('preview-table'),
      body: (
        <ul>
          <li>The schema check says whether the columns of the file match the schema; if not, it lists the differences.</li>
          <li>Rows that fail validation are listed with their row number, field and the rule they break.</li>
          <li>Rows already in the database are listed as duplicates and skipped.</li>
          <li>Rows with an unknown participant ID become new participants, unless you switch that off.</li>
        </ul>
      ),
    },
    {
      title: 'Confirm the import',
      target: anchor('confirm-import-button'),
      advance: { on: 'click' },
      body: (
        <p>
          Click <b>Confirm import</b>; it states how many rows will be stored. <b>Cancel import</b> discards the file without storing
          anything. The import is logged with its date, time, file name and IP address.
        </p>
      ),
    },
  ],
}

/** URD A.5.2. */
const removeFile: ManualSection = {
  id: 'remove-file',
  group: 'Data',
  title: 'Removing an imported file',
  summary: 'Undo an import: delete every record that came from one file.',
  urd: ['A.5.2', 'URF 5.17', 'URF 5.19', 'URF 5.20'],
  page: 'upload',
  steps: [
    {
      title: 'Find the file',
      target: anchor('imported-files-table'),
      body: <p>The imported files table lists every file with its import date and time, schema, number of records and IP address.</p>,
    },
    {
      title: 'Remove it',
      target: anchor('remove-file-button'),
      advance: { on: 'appear', target: anchor('remove-file-confirmation') },
      body: <p>Click <b>Remove</b> next to the file. The confirmation shows how many records will be deleted.</p>,
    },
    {
      title: 'Confirm',
      target: anchor('remove-file-confirmation'),
      advance: { on: 'disappear', target: anchor('remove-file-confirmation') },
      body: (
        <p>
          Click <b>Confirm removal</b>. Every record of that file is deleted, including participants it added; the records of other
          files stay. <b>Cancel</b> keeps the file.
        </p>
      ),
    },
  ],
}

export const IMPORT_SECTIONS = [importData, removeFile]
