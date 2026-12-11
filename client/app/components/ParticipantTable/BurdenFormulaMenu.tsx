import { useLayoutEffect, useRef, useState } from 'react'
import Button from '~/components/Button/Button'
import {
  fromFormulaDisplay,
  getFormulaReference,
  PREDEFINED_FORMULAS,
  resolveFormulaReference,
  toFormulaDisplay,
  useViewSettings,
} from '~/data'
import type { ActionResult, Column, PredefinedFormulaName, View } from '~/data'

/** The predefined formulas offered in the dropdown, in the order they are defined. */
const PREDEFINED_NAMES = Object.keys(PREDEFINED_FORMULAS) as PredefinedFormulaName[]

/**
 * A quick check of the [ ] column references, run when the formula field loses focus, so the user
 * sees a mistake before pressing Add. Returns a message for the user, or null when all references
 * are fine. The full check of the formula still happens in the View when it is submitted.
 */
function checkColumnReferences(expression: string, columns: Column[]): string | null {
  const names: string[] = []
  // position of the [ that is still open, or null when outside a reference
  let openAt: number | null = null

  // First pass: find the bracket pairs and collect the names between them.
  for (let i = 0; i < expression.length; i++) {
    const char = expression[i]
    if (char === '[') {
      if (openAt !== null) {
        return `The [ at position ${openAt + 1} is not closed before the next [. Nested colum names are not supported.`
      }
      openAt = i
    } else if (char === ']') {
      if (openAt === null) {
        return `The ] at position ${i + 1} has no matching [.`
      }
      names.push(expression.slice(openAt + 1, i).trim())
      openAt = null
    }
  }
  if (openAt !== null) {
    return `The [ at position ${openAt + 1} is never closed.`
  }

  // Second pass: every name must be a column key or a simulation column's name.
  for (const name of names) {
    if (name === '') {
      return 'There is an empty [] in the formula.'
    }
    const key = resolveFormulaReference(name, columns)
    if (!columns.some((column) => column.key === key)) {
      return `Column [${name}] does not exist in this view.`
    }
  }
  return null
}

/**
 * Inserts text (a picked column) where the cursor is in the formula field. Until the user has
 * clicked into the field, text is added at the end instead. After an insert the cursor is put
 * right after the new text, so the user can keep typing.
 */
function useCursorInsertion(expression: string, setExpression: (value: string) => void) {
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  // whether the field has had focus, so its selection is a place the user chose
  const hasCursor = useRef(false)
  // where to put the cursor once the new expression has rendered
  const nextCursor = useRef<number | null>(null)

  // A layout effect, so the cursor moves before the browser paints the new text.
  useLayoutEffect(() => {
    const textarea = textareaRef.current
    if (textarea !== null && nextCursor.current !== null) {
      textarea.focus()
      textarea.setSelectionRange(nextCursor.current, nextCursor.current)
      nextCursor.current = null
    }
  }, [expression])

  // Replaces the selected text, if any, so picking a column can overwrite a selected reference.
  const insertAtCursor = (text: string) => {
    const textarea = textareaRef.current
    const start = hasCursor.current && textarea !== null ? textarea.selectionStart : expression.length
    const end = hasCursor.current && textarea !== null ? textarea.selectionEnd : expression.length
    nextCursor.current = start + text.length
    setExpression(expression.slice(0, start) + text + expression.slice(end))
  }

  // Called when the field gets focus.
  const trackCursor = () => {
    hasCursor.current = true
  }
  // Called when the whole expression is replaced (a predefined formula), as the old cursor no longer applies.
  const resetCursor = () => {
    hasCursor.current = false
  }

  return { textareaRef, insertAtCursor, trackCursor, resetCursor }
}

/** The formula column being edited, as it was when the form opened. */
interface EditedFormula {
  key: string
  label: string
  // as stored, with column keys
  expression: string
}

/** The formula being edited, or null when the form adds a new formula. */
function toEditedFormula(column: Column | undefined): EditedFormula | null {
  if (column === undefined || column.source.kind !== 'formula') {
    return null
  }
  return { key: column.key, label: column.label, expression: column.source.expression }
}

/**
 * Adds a new formula column. `expression` uses column keys. A predefined formula that the user left
 * unchanged is added as the predefined formula, so it also gets its preset band column.
 */
function addFormula(view: View, name: string, expression: string, predefined: PredefinedFormulaName | null): ActionResult {
  // inserting predefined preset bands if not modified
  const untouched =
    predefined !== null &&
    name.trim() === PREDEFINED_FORMULAS[predefined].label &&
    expression === PREDEFINED_FORMULAS[predefined].expression
  return untouched ? view.addPredefinedFormula(predefined) : view.addFormulaColumn(name, expression)
}

/**
 * Form for a burden formula column. Without `column` it adds a new formula;
 * with a formula `column` it edits that column in place (same key, so bands, filters,
 * sort and other formulas that use it keep working).
 */
interface BurdenFormulaMenuProps {
  view: View
  column?: Column
  onClose: () => void
}

export default function BurdenFormulaMenu({ view, column, onClose }: BurdenFormulaMenuProps) {
  const settings = useViewSettings(view)
  // Read once: the form keeps editing the same column even if the view changes meanwhile.
  const [edited] = useState(() => toEditedFormula(column))
  const [name, setName] = useState(edited?.label ?? '')
  // the form shows simulation columns by name; the view stores column keys
  const [expression, setExpression] = useState(() =>
    edited !== null ? toFormulaDisplay(edited.expression, settings.columns) : '',
  )
  // the predefined formula last chosen in the dropdown, or null for a custom formula
  const [predefined, setPredefined] = useState<PredefinedFormulaName | null>(null)
  // message shown under the form; cleared as soon as the user changes something
  const [error, setError] = useState<string | null>(null)
  const { textareaRef, insertAtCursor, trackCursor, resetCursor } = useCursorInsertion(expression, setExpression)

  // a formula cannot use itself, so don't offer the edited column in the picker
  const numberColumns = settings.columns.filter((c) => c.dataType === 'number' && c.key !== edited?.key)

  // `reference` is what the picker shows: a simulation's name or another column's key.
  const insertColumn = (reference: string) => {
    insertAtCursor(`[${reference}]`)
    setError(null)
  }

  // Choosing a predefined formula fills in its name and expression; the user may still change them.
  // Going back to "Custom formula" keeps what is in the fields.
  const choosePredefined = (formulaName: PredefinedFormulaName | null) => {
    setPredefined(formulaName)
    if (formulaName === null) {
      return
    }
    setName(PREDEFINED_FORMULAS[formulaName].label)
    setExpression(PREDEFINED_FORMULAS[formulaName].expression)
    resetCursor()
    setError(null)
  }

  // The View checks the name and formula; on failure its message is shown and the form stays open.
  const submit = () => {
    // turn simulation names back into keys, which is what the view stores
    const keyExpression = fromFormulaDisplay(expression, settings.columns)
    const result =
      edited !== null
        ? view.updateFormulaColumn(edited.key, name, keyExpression)
        : addFormula(view, name, keyExpression, predefined)
    if (!result.ok) {
      setError(result.error)
      return
    }
    onClose()
  }

  // An existing formula is edited as it is, so the predefined choice is only offered for a new one.
  return (
    <div>
      {edited === null && <PredefinedFormulaSelect value={predefined} onChange={choosePredefined} />}

      <label className="block mb-2 text-sm">
        Name
        <input
          type="text"
          className="block w-full px-2 py-1 mt-1 rounded bg-dashboard-surface"
          value={name}
          onChange={(event) => {
            setName(event.target.value)
            setError(null)
          }}
        />
      </label>

      <label className="block mb-2 text-sm">
        Formula
        <textarea
          ref={textareaRef}
          rows={3}
          className="block w-full px-2 py-1 mt-1 font-mono rounded resize-y bg-dashboard-surface"
          placeholder="[timeBurden] * 2 + [emailsSent]"
          value={expression}
          onFocus={trackCursor}
          onBlur={() => setError(checkColumnReferences(expression, settings.columns))}
          onChange={(event) => {
            setExpression(event.target.value)
            setError(null)
          }}
        />
      </label>

      <ColumnPicker
        columns={numberColumns}
        referenceFor={(c) => getFormulaReference(c, settings.columns)}
        onPick={insertColumn}
      />

      {error !== null && <p className="text-sm text-red-400 mt-1">{error}</p>}
      <Button className="w-full mt-2" onClick={submit}>
        {edited !== null ? 'Save formula' : 'Add formula'}
      </Button>
    </div>
  )
}

/** Dropdown of the predefined formulas, with "Custom formula" (null) as the first choice. */
function PredefinedFormulaSelect({
  value,
  onChange,
}: {
  value: PredefinedFormulaName | null
  onChange: (formulaName: PredefinedFormulaName | null) => void
}) {
  return (
    <label className="block mb-2 text-sm">
      Predefined formula
      <select
        className="block w-full px-2 py-1 mt-1 rounded bg-dashboard-surface"
        value={value ?? ''}
        onChange={(event) =>
          onChange(event.target.value === '' ? null : (event.target.value as PredefinedFormulaName))
        }
      >
        <option value="">Custom formula</option>
        {PREDEFINED_NAMES.map((formulaName) => (
          <option key={formulaName} value={formulaName}>
            {PREDEFINED_FORMULAS[formulaName].label}
          </option>
        ))}
      </select>
    </label>
  )
}

/**
 * The numeric columns a formula can use, listed by their label. Clicking one inserts its reference
 * (from `referenceFor`) into the formula; the tooltip shows exactly what will be inserted.
 */
function ColumnPicker({
  columns,
  referenceFor,
  onPick,
}: {
  columns: Column[]
  referenceFor: (column: Column) => string
  onPick: (reference: string) => void
}) {
  return (
    <>
      <p className="text-sm">Columns</p>
      <div className="max-h-40 overflow-y-auto mb-1">
        {columns.map((column) => (
          <button
            key={column.key}
            type="button"
            title={`Insert [${referenceFor(column)}]`}
            className="block w-full px-2 py-0.5 text-sm text-left truncate rounded cursor-pointer hover:bg-dashboard-surface"
            // keep focus (and the cursor) in the formula field while clicking
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => onPick(referenceFor(column))}
          >
            {column.label}
          </button>
        ))}
      </div>
    </>
  )
}
