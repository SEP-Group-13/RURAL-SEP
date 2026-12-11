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

const PREDEFINED_NAMES = Object.keys(PREDEFINED_FORMULAS) as PredefinedFormulaName[]

function checkColumnReferences(expression: string, columns: Column[]): string | null {
  const names: string[] = []
  let openAt: number | null = null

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

function useCursorInsertion(expression: string, setExpression: (value: string) => void) {
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const hasCursor = useRef(false)
  const nextCursor = useRef<number | null>(null)

  useLayoutEffect(() => {
    const textarea = textareaRef.current
    if (textarea !== null && nextCursor.current !== null) {
      textarea.focus()
      textarea.setSelectionRange(nextCursor.current, nextCursor.current)
      nextCursor.current = null
    }
  }, [expression])

  const insertAtCursor = (text: string) => {
    const textarea = textareaRef.current
    const start = hasCursor.current && textarea !== null ? textarea.selectionStart : expression.length
    const end = hasCursor.current && textarea !== null ? textarea.selectionEnd : expression.length
    nextCursor.current = start + text.length
    setExpression(expression.slice(0, start) + text + expression.slice(end))
  }

  const trackCursor = () => {
    hasCursor.current = true
  }
  const resetCursor = () => {
    hasCursor.current = false
  }

  return { textareaRef, insertAtCursor, trackCursor, resetCursor }
}

interface EditedFormula {
  key: string
  label: string
  expression: string
}

function toEditedFormula(column: Column | undefined): EditedFormula | null {
  if (column === undefined || column.source.kind !== 'formula') {
    return null
  }
  return { key: column.key, label: column.label, expression: column.source.expression }
}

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
  const [edited] = useState(() => toEditedFormula(column))
  const [name, setName] = useState(edited?.label ?? '')
  // the form shows simulation columns by name; the view stores column keys
  const [expression, setExpression] = useState(() =>
    edited !== null ? toFormulaDisplay(edited.expression, settings.columns) : '',
  )
  const [predefined, setPredefined] = useState<PredefinedFormulaName | null>(null)
  const [error, setError] = useState<string | null>(null)
  const { textareaRef, insertAtCursor, trackCursor, resetCursor } = useCursorInsertion(expression, setExpression)

  // a formula cannot use itself, so don't offer the edited column in the picker
  const numberColumns = settings.columns.filter((c) => c.dataType === 'number' && c.key !== edited?.key)

  const insertColumn = (reference: string) => {
    insertAtCursor(`[${reference}]`)
    setError(null)
  }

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

  const submit = () => {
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
