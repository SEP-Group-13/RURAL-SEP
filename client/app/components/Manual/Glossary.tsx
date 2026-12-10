import { useState } from 'react'
import { GLOSSARY } from './content/glossary'

/** The glossary of the manual (URF 12.5), with a filter on terms and definitions. */
export default function Glossary() {
  const [query, setQuery] = useState('')
  const needle = query.trim().toLowerCase()
  const entries = GLOSSARY.filter(
    (entry) => needle === '' || entry.term.toLowerCase().includes(needle) || entry.definition.toLowerCase().includes(needle),
  )

  return (
    <div>
      <input
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Find a term"
        aria-label="Find a term"
        className="w-full px-2 py-1 mb-3 text-sm rounded bg-sidebar-surface placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-manual-accent"
      />
      {entries.length === 0 && <p className="text-sm opacity-80">No term matches.</p>}
      <dl className="grid gap-3">
        {entries.map((entry) => (
          <div key={entry.term}>
            <dt className="font-semibold">{entry.term}</dt>
            <dd className="text-sm opacity-90">{entry.definition}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
