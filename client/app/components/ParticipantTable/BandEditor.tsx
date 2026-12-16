
import { X } from 'lucide-react'
import { useState } from 'react'
import Button from '~/components/Button/Button'
import { getPresetBands, useViewSettings } from '~/data'
import type { Band, Column, View } from '~/data'

/**
 * Represents one editable row in the band editor.
 * Both fields remain strings while the user is editing.
 * Numeric conversion is deferred until the Apply action.
 */
interface BandRow {
  label: string
  below: string
}

// Default bands for numeric columns without an existing band configuration.
// The final band represents all values above the preceding boundaries.
const EMPTY_ROWS: BandRow[] = [
  { label: 'A', below: '' },
  { label: 'B', below: '' },
  { label: 'C', below: '' },
]

/**
 * Provides the band configuration editor within a column dropdown.
 * For an existing band column, it edits that column directly.
 * For a numeric column, it edits or creates its associated band column.
 * Validation is delegated to View methods, with errors displayed locally.
 */
export default function BandEditor({ view, column, onClose }: { view: View; column: Column; onClose: () => void }) {
  // Retrieve the current view configuration and its columns.
  const settings = useViewSettings(view)

  // Resolve the band column being edited, if one already exists.
  const bandColumn = column.source.kind === 'band' ? column : settings.columns.find((c) => c.source.kind === 'band' && c.source.sourceColumnKey === column.key)

  // Extract the band configuration only when the selected column is a band column.
  const source = bandColumn?.source.kind === 'band' ? bandColumn.source : null

  // Keep the preset name for the optional reset action.
  const presetName = source?.presetName ?? null

  // Initialize editable rows from existing bands or the default configuration.
  const [rows, setRows] = useState<BandRow[]>(source === null ? EMPTY_ROWS : toRows(source.bands))

  // Store validation or configuration errors returned during application.
  const [error, setError] = useState<string | null>(null)

  // Update a specific row while preserving its other field values.
  const change = (index: number, changes: Partial<BandRow>) => {
    setRows(rows.map((row, i) => (i === index ? { ...row, ...changes } : row)))
    // Clear previous errors whenever the user changes the configuration.
    setError(null)
  }

  // Insert a new band immediately before the final catch-all band.
  // The final band always represents all remaining values.
  const addBand = () => setRows([...rows.slice(0, -1), { label: `Band ${rows.length + 1}`, below: '' }, ...rows.slice(-1)])

  // Convert the editable rows into the Band data structure before applying.
  const apply = () => {
    const bands = toBands(rows)
    // Update an existing band column or create a new one when necessary.
    const result = bandColumn === undefined ? view.addBandColumn(column.key, bands) : view.setBands(bandColumn.key, bands)
    // Display validation errors without closing the editor.
    if (!result.ok) {
      setError(result.error)
      return
    }
    // Close the editor after a successful configuration update.
    onClose()
  }

  return (
    <div className="mt-3 pt-2 border-t border-dashboard-surface">
      <p className="mb-1 text-sm font-semibold">Bands</p>

      {/* Render each band as an editable row with its label and boundary. */}
      {rows.map((row, index) => (
        <div key={index} className="flex items-center gap-1 mb-1 text-sm">
          <input
            type="text"
            aria-label={`Band ${index + 1} label`}
            className="w-24 px-2 py-1 rounded bg-dashboard-surface"
            value={row.label}
            // Update the label while keeping the boundary unchanged.
            onChange={(event) => change(index, { label: event.target.value })}
          />
          {index < rows.length - 1 ? (
            <input
              type="number"
              step="any"
              aria-label={`Band ${index + 1} below`}
              placeholder="below"
              className="w-20 px-2 py-1 rounded bg-dashboard-surface"
              value={row.below}
              // Preserve the boundary as text until the configuration is applied.
              onChange={(event) => change(index, { below: event.target.value })}
            />
          ) : (
            // The final band has no upper boundary and includes all remaining values.
            <span className="w-20 px-2">and above</span>
          )}
          {rows.length > 1 && (
            <button
              type="button"
              title={`Remove band ${row.label}`}
              className="cursor-pointer"
              // Remove only the selected row from the editable configuration.
              onClick={() => setRows(rows.filter((_, i) => i !== index))}
            >
              <X className="size-[1em]" />
            </button>
          )}
        </div>
      ))}

      <div className="flex gap-2 text-sm">
        {/* Allow users to insert an additional band before the final band. */}
        <button type="button" className="underline cursor-pointer" onClick={addBand}>
          Add band
        </button>
        {/* Offer preset restoration only when the source has a preset name. */}
        {presetName !== null && (
          <button type="button" className="underline cursor-pointer" onClick={() => setRows(toRows(getPresetBands(presetName)))}>
            Reset to preset
          </button>
        )}
      </div>

      {/* Display configuration validation errors returned by the View methods. */}
      {error !== null && <p className="text-sm text-red-400 mt-1">{error}</p>}

      {/* Apply the current band configuration using the shared Button component. */}
      <Button className="w-full mt-2" onClick={apply}>
        Apply bands
      </Button>
    </div>
  )
}

/**
 * Converts Band objects into editable rows.
 * Numeric boundaries are represented as strings for controlled inputs.
 * Null boundaries are represented as empty strings.
 */
function toRows(bands: Band[]): BandRow[] {
  return bands.map((band) => ({ label: band.label, below: band.below === null ? '' : String(band.below) }))
}

// Convert editable rows back into Band objects.
// Empty boundaries become null, while non-empty text is converted to numbers.
// The final band always has a null boundary.
// Invalid numeric text becomes NaN for validation by the View.
function toBands(rows: BandRow[]): Band[] {
  return rows.map((row, index) => ({
    label: row.label,
    below: index === rows.length - 1 || row.below.trim() === '' ? null : Number(row.below),
  }))
}
