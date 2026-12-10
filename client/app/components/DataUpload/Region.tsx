import { ChevronRight } from 'lucide-react'
import type { ReactNode } from 'react'

// A titled box of the import page. The title doubles as its accessible name,
// so every panel can be found by what it shows.
// Collapsible regions start closed unless `open` is set, to keep the page short.
export function Region({ title, collapsible, open, children }: {
  title: string
  collapsible?: boolean
  open?: boolean
  children?: ReactNode
}) {
  const heading = <h2 className="text-m opacity-100">{title}</h2>
  return (
    <section aria-label={title} className="grid content-start gap-2 rounded border bg-sidebar-surface p-3">
      {/* Native <details> gives collapsing and keyboard support without any state. */}
      {collapsible ? (
        <details open={open} className="group/region">
          {/* The browser marker is hidden so the chevron can sit next to the title. */}
          <summary className="flex items-center gap-1 cursor-pointer list-none [&::-webkit-details-marker]:hidden">
            <ChevronRight className="size-4 group-open/region:rotate-90" aria-hidden />
            {heading}
          </summary>
          <div className="mt-2 grid gap-2">{children}</div>
        </details>
      ) : (
        <>
          {heading}
          {children}
        </>
      )}
    </section>
  )
}

// Column headers plus one row of placeholders, until there is data to list.
// `action` fills an extra last cell, for per-row buttons.
export function PlaceholderTable({ columns, action }: { columns: string[]; action?: ReactNode }) {
  return (
    // A wide schema scrolls inside its region instead of stretching the page.
    <div className="overflow-x-auto">
      <table className="w-full text-left">
        <thead>
          <tr>
            {columns.map((column) => <th key={column} scope="col" className="pr-4">{column}</th>)}
            {action && <th scope="col"></th>}
          </tr>
        </thead>
        <tbody>
          {/* Replaced by one row per record once the data can be fetched. */}
          <tr>
            {columns.map((column) => <td key={column} className="pr-4">-</td>)}
            {action && <td>{action}</td>}
          </tr>
        </tbody>
      </table>
    </div>
  )
}
