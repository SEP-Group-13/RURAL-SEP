import Button from '~/components/Button/Button'
import type { ActionResult, Column, View } from '~/data'

/**
 * Content of the 'Remove' tab in a simulation column's menu. The result of `View.removeColumn`, whose
 * message names the formulas left empty, goes to `onResult` so the table can show it after closing.
 */
export default function RemoveColumnMenu({
  view,
  column,
  onResult,
  onClose,
}: {
  view: View
  column: Column
  onResult: (result: ActionResult) => void
  onClose: () => void
}) {
  const remove = () => {
    // Hand the result on first, as closing removes this menu and anything it would show.
    onResult(view.removeColumn(column.key))
    onClose()
  }

  return (
    <div>
      {/* Say up front what happens to formulas built on it, as removing cannot be undone. */}
      <p className="mb-2 text-sm">
        Remove &quot;{column.label}&quot; from this view. Formulas that use it will be left empty until you edit them.
      </p>
      <Button className="w-full" onClick={remove}>
        Remove simulation column
      </Button>
    </div>
  )
}
