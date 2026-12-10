import { Trash2 } from 'lucide-react'
import { useRef, useState } from 'react'
import Button from '../Button/Button'
import { PlaceholderTable, Region } from './Region'

// What is listed for every file in the internal database.
const COLUMNS = ['File name', 'Imported at', 'Schema', 'Records', 'IP address']

// What the removal dialog needs to know about a row.
type ImportedFile = { name: string; records: string }

// shortcut: stands in for the table's only row, use the fetched rows once there is an API.
const PLACEHOLDER_ROW: ImportedFile = { name: '-', records: '-' }

// Lets the user undo an import by removing its file.
export default function ImportedFiles() {
  const dialog = useRef<HTMLDialogElement>(null)
  // The row whose trash button was clicked.
  const [selected, setSelected] = useState(PLACEHOLDER_ROW)

  function askToRemove(file: ImportedFile) {
    setSelected(file)
    dialog.current?.showModal()
  }

  return (
    <Region title="Imported files table">
      {/* Removal is per file: records of other files stay untouched. */}
      <PlaceholderTable
        columns={COLUMNS}
        action={
          <Button title="Remove file" onClick={() => askToRemove(PLACEHOLDER_ROW)}>
            <Trash2 className="size-4" aria-hidden />
          </Button>
        }
      />
      {/* User confirms before deletion. A native dialog traps focus and closes on Escape. */}
      <dialog ref={dialog} aria-label="Remove file confirmation"
        className="m-auto rounded bg-dashboard-surface p-4 text-text-main shadow-lg backdrop:bg-black/50">
        <form method="dialog" className="grid gap-2">
          <h2 className="text-xl font-semibold">Remove {selected.name} ?</h2>
          <p>{selected.records} Records to be deleted</p>
          <div className="flex flex-wrap justify-evenly gap-2">
            <Button type="submit">Cancel</Button>
            {/* shortcut: only closes the dialog, delete the file here once there is an API. */}
            <Button type="submit" className="text-red-500">Confirm removal</Button>
          </div>
        </form>
      </dialog>
    </Region>
  )
}
