import { X } from 'lucide-react'
import { useState } from 'react'
import Button from '~/components/Button/Button'
import { getPresetBands, useViewSettings } from '~/data'
import type { Band, Column, View } from '~/data'

/** One row of the editor as typed: the bound stays text until Apply. */
interface BandRow {
  label: string
  below: string
}

// A numeric column without bands starts with three empty bands (A.1.5, flow 1e).
const EMPTY_ROWS: BandRow[] = [
  { label: 'A', below: '' },
  { label: 'B', below: '' },
  { label: 'C', below: '' },
]

/**
 * The band editor of the column dropdown (A.1.5, URF 8.5-8.8). On a band column it edits that column;
 * on a numeric column it edits the band column built on it, or adds one when there is none.
 * The checks are done by View.setBands / View.addBandColumn; their error is shown here.
 */
export default function BandEditor({ view, column, onClose }: { view: View; column: Column; onClose: () => void }) {
  const settings = useViewSettings(view)
  const bandColumn =
    column.source.kind === 'band'
      ? column
      : settings.columns.find((c) => c.source.kind === 'band' && c.source.sourceColumnKey === column.key)
  const source = bandColumn?.source.kind === 'band' ? bandColumn.source : null
  const presetName = source?.presetName ?? null
  const [rows, setRows] = useState<BandRow[]>(source === null ? EMPTY_ROWS : toRows(source.bands))
  const [error, setError] = useState<string | null>(null)

  const change = (index: number, changes: Partial<BandRow>) => {
    setRows(rows.map((row, i) => (i === index ? { ...row, ...changes } : row)))
    setError(null)
  }

  // A new band goes before the last one, which always takes everything that is left.
  const addBand = () => setRows([...rows.slice(0, -1), { label: `Band ${rows.length + 1}`, below: '' }, ...rows.slice(-1)])

  const apply = () => {
    const bands = toBands(rows)
    const result = bandColumn === undefined ? view.addBandColumn(column.key, bands) : view.setBands(bandColumn.key, bands)
    if (!result.ok) {
      setError(result.error)
      return
    }
    onClose()
  }

  return (
    <div className="mt-3 pt-2 border-t border-dashboard-surface">
      <p className="mb-1 text-sm font-semibold">Bands</p>
      {rows.map((row, index) => (
        <div key={index} className="flex items-center gap-1 mb-1 text-sm">
          <input
            type="text"
            aria-label={`Band ${index + 1} label`}
            className="w-24 px-2 py-1 rounded bg-dashboard-surface"
            value={row.label}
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
              onChange={(event) => change(index, { below: event.target.value })}
            />
          ) : (
            <span className="w-20 px-2">and above</span>
          )}
          {rows.length > 1 && (
            <button
              type="button"
              title={`Remove band ${row.label}`}
              className="cursor-pointer"
              onClick={() => setRows(rows.filter((_, i) => i !== index))}
            >
              <X className="size-[1em]" />
            </button>
          )}
        </div>
      ))}
      <div className="flex gap-2 text-sm">
        <button type="button" className="underline cursor-pointer" onClick={addBand}>
          Add band
        </button>
        {presetName !== null && (
          <button type="button" className="underline cursor-pointer" onClick={() => setRows(toRows(getPresetBands(presetName)))}>
            Reset to preset
          </button>
        )}
      </div>
      {error !== null && <p className="text-sm text-red-400 mt-1">{error}</p>}
      <Button className="w-full mt-2" onClick={apply}>
        Apply bands
      </Button>
    </div>
  )
}

function toRows(bands: Band[]): BandRow[] {
  return bands.map((band) => ({ label: band.label, below: band.below === null ? '' : String(band.below) }))
}

// An empty bound becomes null and text becomes NaN, so View reports either; the last band has no bound.
function toBands(rows: BandRow[]): Band[] {
  return rows.map((row, index) => ({
    label: row.label,
    below: index === rows.length - 1 || row.below.trim() === '' ? null : Number(row.below),
  }))
}
