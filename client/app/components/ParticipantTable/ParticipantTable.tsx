import { ArrowDown, ArrowUp, ChevronDown } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import Button from '~/components/Button/Button'
import { bandCellKey, getLatestData, isBandColumnEdited, useViewPage, useViewSettings } from '~/data'
import type { ActionResult, Column, RowPage, SortRule, View, ViewRow, ViewSettings } from '~/data'
import BurgerMenu from './BurgerMenu'
import type { BurgerMenuTab, MenuPosition } from './BurgerMenu'
import ColumnPicker from './ColumnPicker'
import ColumnFilterMenu from './ColumnFilterMenu'
import BurdenFormulaMenu from './BurdenFormulaMenu'
import AddSimulationMenu from './AddSimulationMenu'
import RemoveColumnMenu from './RemoveColumnMenu'
import ActiveFilters from './ActiveFilters'
import TimeFrameMenu, { describeYears } from './TimeFrameMenu'
import { getColumnWidth } from './columnWidths'
import { formatCell } from './formatCell'

/** One column on screen. A band column is shown as one column per year (the server bands per year). */
interface DisplayColumn {
  key: string
  column: Column
  cellKey: string
  title: string
}

/**
 * The columns as shown on screen. `bandYears` comes with each page and says which years every band
 * column has; until the first page arrives, a band column is shown once.
 */
function toDisplayColumns(columns: Column[], bandYears: Record<string, number[]> | undefined): DisplayColumn[] {
  return columns.flatMap((column) => {
    const years = column.source.kind === 'band' ? bandYears?.[column.key] : undefined
    if (years === undefined || years.length === 0) {
      return [{ key: column.key, column, cellKey: column.key, title: column.label }]
    }
    return years.map((year) => {
      const cellKey = bandCellKey(column.key, year)
      return { key: cellKey, column, cellKey, title: `${column.label} ${year}` }
    })
  })
}

/**
 * The participants of a view, one page at a time, with the toolbar above and paging below.
 * Clicking a header opens the column's menu; dragging it onto another header moves the column.
 */
export default function ParticipantTable({ view }: { view: View }) {
  const [showColumnPicker, setShowColumnPicker] = useState(false)
  const settings = useViewSettings(view)
  const { message, showResult } = useResultMessage(view, settings)

  // Any change to the view starts again at page 1: a page number from before a filter change may be
  // past the last page now. Kept with the settings it belongs to, so no request for the old page is sent.
  const [paging, setPaging] = useState<{ settings: ViewSettings; pageNumber: number }>({ settings, pageNumber: 1 })
  const pageNumber = paging.settings === settings ? paging.pageNumber : 1
  const setPageNumber = (next: number) => setPaging({ settings, pageNumber: next })

  // Fetches again only when the query sent to the server or the page number changes.
  const { state, retry } = useViewPage(view, pageNumber)

  // While a new page loads, the previous one stays on screen (dimmed) instead of the table emptying.
  const page = getLatestData(state)
  const columns = toDisplayColumns(
    settings.columns.filter((column) => column.visible),
    page?.bandYears,
  )
  // The header and every row share one grid template, so the columns line up.
  const gridTemplateColumns = columns.map((c) => getColumnWidth(c.column)).join(' ')
  const loading = state.status === 'loading'

  // A failed load replaces the whole table, with a way to try again.
  if (state.status === 'error') {
    return (
      <div className="flex items-center gap-3">
        <p>Could not load participants: {state.error}</p>
        <Button onClick={retry}>Retry</Button>
      </div>
    )
  }

  return (
    <div className="p-3">
      <div data-manual="table-toolbar" className="flex items-center gap-2 mb-3">
        <Button onClick={() => setShowColumnPicker(!showColumnPicker)}>
          {showColumnPicker ? 'Hide columns' : 'Columns'}
        </Button>
        <MenuButton label="Add formula" tabs={tableMenuTabs(view)} />
        <MenuButton label="Add simulation" tabs={simulationMenuTabs(view)} />
        <MenuButton label={`Years: ${describeYears(settings.selectedYears)}`} tabs={timeFrameMenuTabs(view)} />
      </div>
      <ActiveFilters view={view} />
      {/* role="status" lets screen readers announce the message when it appears. */}
      {message !== null && (
        <p role="status" className="mb-3 text-sm">
          {message}
        </p>
      )}
      {showColumnPicker && <ColumnPicker view={view} />}

      <div data-manual="participant-table" className={`overflow-x-auto ${loading ? 'opacity-60' : ''}`}>
        <div className="min-w-fit">
          {/* Header row: one cell per display column, so a band column has one per year. */}
          <div
            data-manual="table-header"
            className="grid gap-2 px-3 py-2 font-semibold bg-sidebar-surface rounded-t"
            style={{ gridTemplateColumns }}>
            {columns.map((display) => (
              <HeaderCell
                key={display.key}
                view={view}
                column={display.column}
                title={display.title}
                sort={settings.sort}
                onResult={showResult}
              />
            ))}
          </div>
          {/* page is null only before the first page of this table has loaded. */}
          {page === null && <p className="px-3 py-2">Loading…</p>}
          {page?.rows.length === 0 && <EmptyTable view={view} filtered={settings.filters.length > 0} />}
          {page?.rows.map((row) => (
            <ParticipantRow
              key={row.participantId}
              row={row}
              columns={columns}
              gridTemplateColumns={gridTemplateColumns}
            />
          ))}
        </div>
      </div>

      <Pagination page={page} onPageChange={setPageNumber} />
    </div>
  )
}

/** The message of an empty page; with filters, a way to clear them (URF 3.19). */
function EmptyTable({ view, filtered }: { view: View; filtered: boolean }) {
  if (!filtered) {
    return <p className="px-3 py-2">No participants in this view.</p>
  }
  return (
    <div className="flex items-center gap-3 px-3 py-2">
      <p>No participants match the filters of this view.</p>
      <Button onClick={() => view.clearFilters()}>Clear filters</Button>
    </div>
  )
}

/**
 * Previous/Next buttons and the page count below the table. Both buttons are disabled until the
 * first page has loaded, and at the first and last page.
 */
function Pagination({ page, onPageChange }: { page: RowPage | null; onPageChange: (pageNumber: number) => void }) {
  return (
    <div data-manual="table-pager" className="flex items-center gap-3 mt-3">
      <Button disabled={!page || page.pageNumber <= 1} onClick={() => page && onPageChange(page.pageNumber - 1)}>
        Previous
      </Button>
      <span>
        Page {page?.pageNumber ?? 1} of {page?.totalPages ?? 1} · {page?.totalRows ?? 0} participants
      </span>
      <Button
        disabled={!page || page.pageNumber >= page.totalPages}
        onClick={() => page && onPageChange(page.pageNumber + 1)}>Next</Button>
    </div>
  )
}

/**
 * The message of the last column action, such as which formulas a removal left empty. It is kept with
 * the settings it was given for, so the next change to the view hides it.
 */
function useResultMessage(view: View, settings: ViewSettings) {
  const [message, setMessage] = useState<{ settings: ViewSettings; text: string } | null>(null)
  const showResult = (result: ActionResult) => {
    const text = result.ok ? result.message : result.error
    // view.getSettings() rather than `settings`, as the action has already changed them.
    setMessage(text === undefined ? null : { settings: view.getSettings(), text })
  }
  return { message: message?.settings === settings ? message.text : null, showResult }
}

/** A toolbar button that opens a burger menu just below itself. */
function MenuButton({ label, tabs }: { label: string; tabs: BurgerMenuTab[] }) {
  const [position, setPosition] = useState<MenuPosition | null>(null)
  return (
    <>
      <Button
        onClick={(event) => {
          const rect = event.currentTarget.getBoundingClientRect()
          // Slightly overlap the button's bottom edge, so the menu reads as belonging to it.
          setPosition({ x: rect.left, y: rect.bottom - 8 })
        }}
      >
        {label}
      </Button>
      {position !== null && <BurgerMenu position={position} onClose={() => setPosition(null)} tabs={tabs} />}
    </>
  )
}

// `onResult` shows the outcome of actions that close the menu, such as removing the column.
function columnMenuTabs(view: View, column: Column, onResult: (result: ActionResult) => void): BurgerMenuTab[] {
  const tabs: BurgerMenuTab[] = [
    {
      label: 'Column',
      content: (close) => <ColumnFilterMenu view={view} column={column} onClose={close} />,
    },
  ]
  if (column.source.kind === 'formula') {
    tabs.push({
      label: 'Edit formula',
      content: (close) => <BurdenFormulaMenu view={view} column={column} onClose={close} />,
    })
  }
  // Only simulation columns can be removed here for now (URF 8.9); other columns are hidden instead.
  if (column.source.kind === 'simulation') {
    tabs.push({
      label: 'Remove',
      content: (close) => <RemoveColumnMenu view={view} column={column} onResult={onResult} onClose={close} />,
    })
  }
  return tabs
}

// Menu configuration for the table-wide burger menu (the "Add formula" button above the table).
// Each entry is one tab: the label is the tab title, content is the component shown while that tab is selected.
function tableMenuTabs(view: View): BurgerMenuTab[] {
  return [
    {
      label: 'Burden formula',
      content: (close) => <BurdenFormulaMenu view={view} onClose={close} />,
    },
  ]
}

// The menu of the "Years" button: which years the burden values count.
function timeFrameMenuTabs(view: View): BurgerMenuTab[] {
  return [{ label: 'Time frame', content: () => <TimeFrameMenu view={view} /> }]
}

// The menu of the "Add simulation" button: a column with the same value for every participant.
function simulationMenuTabs(view: View): BurgerMenuTab[] {
  return [
    {
      label: 'Simulation',
      content: (close) => <AddSimulationMenu view={view} onClose={close} />,
    },
  ]
}

/**
 * One column header: the title with an f for formulas, an S for simulations or "edited" for changed
 * bands, and a sort arrow. Clicking it opens the column's menu (A.1.2 step 1); dragging it onto another
 * header moves the column there (A.1.3 flow 1e). The participant ID cannot be dragged.
 */
function HeaderCell({
  view,
  column,
  title,
  sort,
  onResult,
}: {
  view: View
  column: Column
  title: string
  sort: SortRule | null
  // Shows the outcome of this column's menu actions above the table.
  onResult: (result: ActionResult) => void
}) {
  // where the column menu is open, or null when it is closed
  const [burger, setBurger] = useState<MenuPosition | null>(null)
  // this column's sort direction, or null when the view is sorted by another column or not at all
  const direction = sort?.columnKey === column.key ? sort.direction : null

  // The dragged column takes this column's place; moveColumn shifts the others.
  const dropColumn = (draggedKey: string) => {
    const index = view.getVisibleColumns().findIndex((c) => c.key === column.key)
    view.moveColumn(draggedKey, index)
  }

  return (
    <>
      <div
        className="flex items-center gap-1 min-w-0"
        draggable={column.key !== 'participantId'}
        onDragStart={(event) => event.dataTransfer.setData('text/plain', column.key)}
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault()
          dropColumn(event.dataTransfer.getData('text/plain'))
        }}
      >
        <button
          type="button"
          title={`Options for ${column.label}`}
          onClick={(event) => {
            const rect = event.currentTarget.getBoundingClientRect()
            setBurger({ x: rect.left, y: rect.bottom })
          }}
          className="flex items-center gap-1 min-w-0 flex-1 text-left cursor-pointer"
        >
          <span className="truncate">{title}</span>
          {column.source.kind === 'formula' && <span className="italic font-normal">f</span>}
          {column.source.kind === 'simulation' && <span className="text-xs px-1 rounded bg-dashboard-surface">S</span>}
          {isBandColumnEdited(column) && <span className="text-xs px-1 rounded bg-dashboard-surface">edited</span>}
          {direction === 'asc' && <ArrowUp className="size-[1em] shrink-0" />}
          {direction === 'desc' && <ArrowDown className="size-[1em] shrink-0" />}
          <ChevronDown className="size-[1em] shrink-0" />
        </button>
      </div>
      {burger !== null && (
        <BurgerMenu position={burger} onClose={() => setBurger(null)} tabs={columnMenuTabs(view, column, onResult)} />
      )}
    </>
  )
}

/**
 * One participant's row. The participant ID links to their details page; every other cell is
 * formatted for display by formatCell.
 */
function ParticipantRow({
  row,
  columns,
  gridTemplateColumns,
}: {
  row: ViewRow
  columns: DisplayColumn[]
  gridTemplateColumns: string
}) {
  return (
    <div className="grid gap-2 px-3 py-2 border-b border-sidebar-surface" style={{ gridTemplateColumns }}>
      {columns.map((display) => (
        <span key={display.key} className="truncate">
          {/* The ID is encoded, as it ends up in the URL path. */}
          {display.key === 'participantId' ? (
            <Link to={`/participants/${encodeURIComponent(row.participantId)}`} className='hover:text-blue-500'>
            {formatCell(row.cells[display.cellKey])}
          </Link>
          ) : (
            formatCell(row.cells[display.cellKey])
          )}
        </span>
      ))}
    </div>
  )
}
