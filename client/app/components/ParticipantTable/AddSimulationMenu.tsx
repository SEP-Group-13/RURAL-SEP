import { useState } from 'react'
import Button from '~/components/Button/Button'
import type { View } from '~/data'

/**
 * Form for adding a simulation column: a named column with the same value for every participant,
 * such as the dose of a planned scan, which formulas can then build on (URF 8.9).
 *
 * The checks on the name and value are done by `View.addSimulationColumn`; this form only turns the
 * typed text into a number and shows the error it returns.
 */
export default function AddSimulationMenu({ view, onClose }: { view: View; onClose: () => void }) {
  const [name, setName] = useState('')
  const [valueText, setValueText] = useState('')
  const [error, setError] = useState<string | null>(null)

  const add = () => {
    // Number('') is 0, so an empty field is turned into NaN here, which View refuses.
    const value = valueText.trim() === '' ? Number.NaN : Number(valueText)
    const result = view.addSimulationColumn(name, value)
    if (!result.ok) {
      setError(result.error)
      return
    }
    onClose()
  }

  // Any edit clears the error, as it may no longer apply.
  const edit = (setText: (text: string) => void) => (text: string) => {
    setText(text)
    setError(null)
  }

  return (
    <div>
      <Field label="Name" type="text" value={name} onChange={edit(setName)} />
      {/* step="any" allows decimals, which are normal for doses. The browser reports text that is
          not a number as an empty value, so it is caught by the check above. */}
      <Field label="Value" type="number" step="any" value={valueText} onChange={edit(setValueText)} />

      {error !== null && <p className="text-sm text-red-400 mt-1">{error}</p>}
      <Button className="w-full mt-2" onClick={add}>
        Add simulation column
      </Button>
    </div>
  )
}

/** A labelled input, styled like the fields of the other column menus. */
function Field({
  label,
  type,
  step,
  value,
  onChange,
}: {
  label: string
  type: 'text' | 'number'
  step?: string
  value: string
  onChange: (value: string) => void
}) {
  return (
    <label className="block mb-2 text-sm">
      {label}
      <input
        type={type}
        step={step}
        className="block w-full px-2 py-1 mt-1 rounded bg-dashboard-surface"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  )
}
