import { dataHandler, getLatestData, useDatasetInfo, useViewSettings } from '~/data'
import type { View, YearSelection } from '~/data'

/** The label of the time frame selector: the ticked years (A.1.2 flow 1e, step 4). */
export function describeYears(years: YearSelection): string {
  return years === 'all' ? 'All years' : years.join(', ')
}

/**
 * The time frame dropdown (URF 3.11, A.1.2 flows 1e and 1f): the burden values of the view count only
 * the ticked years. At least one year stays ticked.
 */
export default function TimeFrameMenu({ view }: { view: View }) {
  const { selectedYears } = useViewSettings(view)
  const years = getLatestData(useDatasetInfo(dataHandler).state)?.years ?? []
  const isTicked = (year: number) => selectedYears === 'all' || selectedYears.includes(year)
  const ticked = years.filter(isTicked)

  const toggle = (year: number) => {
    const next = isTicked(year) ? ticked.filter((y) => y !== year) : [...ticked, year]
    view.setSelectedYears(next.length === years.length ? 'all' : next)
  }

  return (
    <div>
      {years.length === 0 && <p className="text-sm opacity-70">Loading years…</p>}
      <label className="flex items-center gap-2 cursor-pointer">
        <input type="checkbox" checked={selectedYears === 'all'} onChange={() => view.setSelectedYears('all')} />
        All years
      </label>
      {years.map((year) => (
        <label key={year} className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={isTicked(year)}
            disabled={isTicked(year) && ticked.length === 1}
            onChange={() => toggle(year)}
          />
          {year}
        </label>
      ))}
    </div>
  )
}
