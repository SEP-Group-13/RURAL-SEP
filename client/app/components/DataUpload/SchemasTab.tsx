import { PlaceholderTable, Region } from './Region'

// Every schema of the internal database with its columns and data
// types. Developers create the schemas, so this tab is read-only.
export default function SchemasTab() {
  return (
    <div role="tabpanel" className="grid gap-4">
      <Region title="Schema list">
        <Region title="Schema name" nested collapsible>
          <p>Participant ID column: -</p>
          <PlaceholderTable columns={['Column', 'Data type']} empty="No columns to show" />
        </Region>
      </Region>
    </div>
  )
}
