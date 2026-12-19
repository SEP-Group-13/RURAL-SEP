import { ChevronRight } from 'lucide-react'
import type { ReactNode } from 'react'

// A titled box of the import page
// Nested regions drop the box for a divider, so boxes never sit inside boxes.
export function Region({ title, nested, collapsible, children }: {
  title: string
  nested?: boolean
  collapsible?: boolean
  children?: ReactNode
}) {
  // The heading level follows the nesting, so screen readers get the same outline.
  const heading = nested
    ? <h3 className="font-semibold">{title}</h3>
    : <h2 className="text-lg font-semibold">{title}</h2>
  return (
    <section aria-label={title}
      className={`grid content-start gap-3 ${nested ? 'border-t border-sidebar-surface pt-3' : 'rounded border-2 border-sidebar-surface p-4'}`}>
      {/* Native <details> gives collapsing and keyboard support without any state. */}
      {collapsible ? (
        <details className="group/region">
          {/* The browser marker is hidden so the chevron can sit next to the title. */}
          <summary className="flex items-center gap-1 cursor-pointer list-none [&::-webkit-details-marker]:hidden">
            <ChevronRight className="size-4 group-open/region:rotate-90" aria-hidden />
            {heading}
          </summary>
          <div className="mt-3 grid gap-3">{children}</div>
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

// Column headers over an empty state, until there is data to list.
// Action: e.g., remove file
export function PlaceholderTable({ columns, empty, action }: { columns: string[]; empty?: string; action?: ReactNode }) {
  return (
    // A wide schema scrolls inside its region instead of stretching the page.
    <div className="overflow-x-auto rounded-t">
      <table className="w-full text-left whitespace-nowrap">
        {/* Same grey header as the participant table. */}
        <thead className="bg-sidebar-surface">
          <tr>
            {columns.map((column) => (
              <th key={column} scope="col" className="px-3 py-2 font-semibold">{column}</th>
            ))}
            {action && <th scope="col" className="w-px px-3 py-2"><span className="sr-only">Actions</span></th>}
          </tr>
        </thead>
        <tbody>
          {/* Replaced by one row per record once the data can be fetched. */}
          <tr className="border-b border-sidebar-surface">
            {action ? (
              <>
                {columns.map((column) => <td key={column} className="px-3 py-2 opacity-70">-</td>)}
                <td className="px-3 py-1">{action}</td>
              </>
            ) : (
              <td colSpan={columns.length} className="px-3 py-6 text-center opacity-70">{empty}</td>
            )}
          </tr>
        </tbody>
      </table>
    </div>
  )
}
