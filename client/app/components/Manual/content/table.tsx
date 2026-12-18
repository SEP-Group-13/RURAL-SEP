import type { ManualSection } from '../types'
import { MENU, anchor, onActiveView, sidebarLink, toolbarButton } from './anchors'

/** URD A.1.1. */
const reading: ManualSection = {
  id: 'reading',
  group: 'Participant table',
  title: 'Reading participant data',
  summary: 'Open the participant data table and page through the participants of the active view.',
  urd: ['A.1.1', 'URF 2.1 – 2.5', 'URF 1.6 – 1.8'],
  page: 'participants',
  steps: [
    {
      title: 'Open the Participants screen',
      target: sidebarLink('/'),
      advance: { on: 'click' },
      body: <p>Click <b>Participants</b> in the sidebar. While the data loads, the table shows a loading message.</p>,
    },
    {
      title: 'One row per participant',
      target: anchor('participant-table'),
      body: (
        <>
          <p>
            All records of a participant are joined into one row. By default the table shows the participant ID, age, sex, race,
            county, state, study status, time burden with its band, and radiation burden with its band.
          </p>
          <p>The participant ID is always the first column. If the data cannot be loaded, the error is shown with a Retry button.</p>
        </>
      ),
      related: ['burden', 'columns'],
    },
    {
      title: 'Go to the next page',
      target: { selector: `${anchor('table-pager')} button`, text: 'Next' },
      advance: { on: 'click' },
      body: <p>The table shows 25 participants per page. Click <b>Next</b> to see the next 25.</p>,
    },
    {
      title: 'Page number and participant count',
      target: anchor('table-pager'),
      body: <p>Here you see the page you are on and how many participants the active view contains.</p>,
    },
  ],
}

/** URD A.1.2 (main flow and alternative flows 3a, 5b, 7d). */
const filtering: ManualSection = {
  id: 'filtering',
  group: 'Participant table',
  title: 'Filtering participants',
  summary: 'Narrow the active view by category values, a numeric range or the start of a text.',
  urd: ['A.1.2', 'URF 3.12 – 3.17', 'URF 2.6'],
  page: 'participants',
  steps: [
    {
      title: 'Open the menu of a column',
      target: anchor('table-header'),
      advance: { on: 'appear', target: MENU },
      body: <p>Click the <b>☰</b> next to the name of the column to filter, for example Sex or Age.</p>,
    },
    {
      title: 'Choose what to keep',
      target: MENU,
      advance: { on: 'edit' },
      body: (
        <ul>
          <li>Category column (such as Sex or Race): untick the values to leave out.</li>
          <li>Number column (such as Age): type a minimum, a maximum, or both.</li>
          <li>Text column: type the start of the values to keep.</li>
        </ul>
      ),
    },
    {
      title: 'Apply the filter',
      // The whole menu, not only the button: after an error the user corrects a field in it.
      target: MENU,
      advance: onActiveView((settings) => settings.filters),
      body: (
        <p>
          Click <b>Apply filter</b>. If the minimum is larger than the maximum, the menu says so and does not apply the filter:
          correct the value and apply again.
        </p>
      ),
    },
    {
      title: 'Read the result',
      target: anchor('table-pager'),
      body: (
        <p>
          The table and the participant count show only the participants that match every filter. Filters belong to the active view:
          your other views keep their own.
        </p>
      ),
      related: ['views'],
    },
    {
      title: 'Remove a filter',
      optional: true,
      target: anchor('table-header'),
      body: <p>Open the <b>☰</b> of the filtered column again and click <b>Clear filter</b>.</p>,
    },
  ],
}

/** URD URF 3.16, 3.18, 3.19. */
const sorting: ManualSection = {
  id: 'sorting',
  group: 'Participant table',
  title: 'Sorting the table',
  summary: 'Sort participants by any column, ascending or descending.',
  urd: ['URF 3.16', 'URF 3.18', 'URF 3.19'],
  page: 'participants',
  steps: [
    {
      title: 'Click a column name',
      target: anchor('table-header'),
      advance: onActiveView((settings) => settings.sort),
      body: (
        <p>
          The table is sorted by that column in ascending order (↑). Text columns sort alphabetically, number columns by value.
        </p>
      ),
    },
    {
      title: 'Click it again to reverse',
      target: anchor('table-header'),
      advance: onActiveView((settings) => settings.sort),
      body: <p>A second click sorts in descending order (↓). A third click removes the sorting.</p>,
    },
  ],
}

/** URD A.1.3. */
const columns: ManualSection = {
  id: 'columns',
  group: 'Participant table',
  title: 'Choosing the columns',
  summary: 'Show or hide columns of the active view, such as time burden per exam element or contact details.',
  urd: ['A.1.3', 'URF 3.11', 'URF 2.3', 'URF 2.11'],
  page: 'participants',
  steps: [
    {
      title: 'Open the column list',
      target: [anchor('columns-button'), toolbarButton('Columns')],
      advance: { on: 'appear', target: anchor('column-picker') },
      body: <p>Click <b>Columns</b> in the table toolbar.</p>,
    },
    {
      title: 'Tick the columns to show',
      target: anchor('column-picker'),
      advance: { on: 'edit' },
      body: (
        <>
          <p>
            Columns are grouped: participant, burden, burden formulas, simulations, bands, activity counts and contact details. Tick a
            column to add it at the end of the table; untick it to hide it.
          </p>
          <p>The participant ID cannot be hidden. Contact details are offered only when the database holds them.</p>
        </>
      ),
    },
    {
      title: 'Close the column list',
      target: [anchor('columns-button'), toolbarButton('Hide columns')],
      advance: { on: 'disappear', target: anchor('column-picker') },
      body: <p>Click <b>Hide columns</b>. Only the active view changes.</p>,
    },
  ],
}

/** URD A.1.2 alternative flows 1e and 1f, URF 3.12. */
const timeFrame: ManualSection = {
  id: 'time-frame',
  group: 'Participant table',
  title: 'Choosing calendar years',
  summary: 'Limit the burden values of the active view to the calendar years you select.',
  urd: ['A.1.2 (1e, 1f)', 'URF 3.12'],
  page: 'participants',
  steps: [
    {
      title: 'Open the time frame selector',
      target: anchor('time-frame-selector'),
      advance: { on: 'appear', target: anchor('time-frame-dropdown') },
      body: <p>Click the <b>time frame selector</b>. It lists every calendar year in the data.</p>,
    },
    {
      title: 'Untick the years to leave out',
      target: anchor('time-frame-dropdown'),
      advance: { on: 'edit' },
      body: <p>The burden formulas and their bands are calculated again for the ticked years only.</p>,
    },
    {
      title: 'Back to all years',
      optional: true,
      target: anchor('time-frame-dropdown'),
      body: <p>Tick <b>All years</b> to include every calendar year again.</p>,
    },
  ],
}

export const TABLE_SECTIONS = [reading, filtering, sorting, columns, timeFrame]
