
import { dataHandler, getLatestData, useDatasetInfo, useViewSettings } from '~/data'
import type { View, YearSelection } from '~/data'

/**
 * Formats the selected time frame as a readable label.
 * Returns "All years" when the complete dataset is selected.
 * Otherwise, returns the selected years as a comma-separated string.
 */
export function describeYears(years: YearSelection): string {
  return years === 'all' ? 'All years' : years.join(', ')
}

/**
 * Renders the time frame selection dropdown.
 * Only selected years contribute to the burden values displayed by the view.
 * At least one year must remain selected at all times.
 */
export default function TimeFrameMenu({ view }: { view: View }) {
  // Retrieve the currently selected years from the view settings.
  const { selectedYears } = useViewSettings(view)

  // Obtain the available years from the latest dataset information.
  // Use an empty array while the dataset information is unavailable.
  const years = getLatestData(useDatasetInfo(dataHandler).state)?.years ?? []

  // Determine whether a particular year is included in the current selection.
  const isTicked = (year: number) => selectedYears === 'all' || selectedYears.includes(year)

  // Build a list containing only the years currently selected.
  const ticked = years.filter(isTicked)

  // Toggle a year while ensuring that the resulting selection remains valid.
  const toggle = (year: number) => {
    // Remove an already selected year or add a previously unselected year.
    const next = isTicked(year) ? ticked.filter((y) => y !== year) : [...ticked, year]

    // Represent a complete selection using the special 'all' value.
    view.setSelectedYears(next.length === years.length ? 'all' : next)
  }

  return (
    <div>
      {/* Indicate that available years are still being retrieved. */}
      {years.length === 0 && <p className="text-sm opacity-70">Loading years…</p>}

      {/* Provide a shortcut for selecting the entire available time frame. */}
      <label className="flex items-center gap-2 cursor-pointer">
        <input type="checkbox" checked={selectedYears === 'all'} onChange={() => view.setSelectedYears('all')} />
        All years
      </label>

      {/* Render an individual selection control for every available year. */}
      {years.map((year) => (
        <label key={year} className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            // Reflect the current selection state of this year.
            checked={isTicked(year)}
            // Prevent deselecting the final remaining selected year.
            disabled={isTicked(year) && ticked.length === 1}
            // Update the selection when the user toggles this year.
            onChange={() => toggle(year)}
          />
          {year}
        </label>
      ))}
    </div>
  )
}
