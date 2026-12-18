import type { ManualSection } from '../types'
import { anchor, sidebarLink } from './anchors'

const SEARCH = 'form[role="search"]'
const ROW_CHECKBOX = anchor('row-checkbox')

/** URD A.1.7. */
const exclude: ManualSection = {
  id: 'exclude',
  group: 'Participant table',
  title: 'Excluding participants',
  summary: 'Leave participants out of the table, burden values and charts of the active view.',
  urd: ['A.1.7', 'URF 2.9', 'URF 2.10'],
  page: 'participants',
  steps: [
    {
      title: 'Select participants',
      target: ROW_CHECKBOX,
      advance: { on: 'edit' },
      body: <p>Tick the checkbox at the start of a participant's row.</p>,
    },
    {
      title: 'Exclude them',
      target: anchor('exclude-button'),
      advance: { on: 'click' },
      body: (
        <p>
          Click <b>Exclude selected</b>. They disappear from the table and charts of the active view only; the database is not
          changed.
        </p>
      ),
    },
    {
      title: 'See and restore excluded participants',
      target: anchor('excluded-button'),
      body: (
        <p>
          <b>Excluded (n)</b> shows how many are excluded. Click it to list them; <b>Restore</b> brings one back, <b>Restore all</b>{' '}
          brings back every one.
        </p>
      ),
    },
  ],
}

/** URD A.1.8. */
const contacts: ManualSection = {
  id: 'contacts',
  group: 'Participant table',
  title: 'Copying contact details',
  summary: 'Copy the names, email addresses or phone numbers of chosen participants, for example to invite them.',
  urd: ['A.1.8', 'URF 2.7', 'URF 2.8', 'URF 2.27 – 2.29'],
  page: 'participants',
  steps: [
    {
      title: 'Choose the participants',
      optional: true,
      target: ROW_CHECKBOX,
      advance: { on: 'edit' },
      body: <p>Tick the rows of the participants to invite. Tick none to copy every participant of the active view.</p>,
    },
    {
      title: 'Open the copy options',
      target: anchor('copy-contacts-button'),
      advance: { on: 'appear', target: anchor('copy-contacts-popover') },
      body: (
        <p>
          Click <b>Copy contact details</b>. The button is greyed out when the database holds no contact details.
        </p>
      ),
    },
    {
      title: 'Pick the details to copy',
      target: anchor('copy-contacts-popover'),
      body: (
        <p>
          Email is ticked by default; tick Name and Phone too if you need them. Only the details the database holds are offered.
        </p>
      ),
    },
    {
      title: 'Copy to the clipboard',
      target: { selector: `${anchor('copy-contacts-popover')} button`, text: /copy to clipboard/i },
      advance: { on: 'click' },
      body: (
        <>
          <p>
            Email addresses alone are separated by semicolons, ready to paste into an email. With more details, each participant gets
            one line with the details separated by tabs.
          </p>
          <p>
            A notification says how many were copied and lists participants without the detail. If the browser blocks the clipboard,
            the text is shown selected: press Ctrl+C.
          </p>
        </>
      ),
    },
  ],
}

/** URD A.2.1. */
const search: ManualSection = {
  id: 'search',
  group: 'Individual participants',
  title: 'Searching for a participant',
  summary: 'Find a participant by ID, or by name, email address or phone number.',
  urd: ['A.2.1', 'URF 3.1 – 3.7'],
  steps: [
    {
      title: 'Click the search bar',
      target: SEARCH,
      advance: { on: 'click' },
      body: <p>The search bar is at the top of every page.</p>,
    },
    {
      title: 'Type what you know',
      target: SEARCH,
      advance: { on: 'edit' },
      body: (
        <p>
          Type a participant ID or its beginning, for example P0042. When the database holds contact details you can also type a
          name, email address or phone number.
        </p>
      ),
    },
    {
      title: 'Press Enter',
      target: SEARCH,
      advance: {
        on: 'state',
        read: () => `${window.location.pathname}|${document.querySelector(anchor('search-results')) !== null}`,
      },
      body: <p>The search runs when you press Enter.</p>,
    },
    {
      title: 'Open the participant',
      target: [anchor('search-results'), SEARCH],
      body: (
        <ul>
          <li>One match: their details page opens directly.</li>
          <li>Several matches: they are listed with ID and name. Click one.</li>
          <li>No match: "No participant found". Change the text and press Enter again.</li>
        </ul>
      ),
      related: ['details'],
    },
  ],
}

/** URD A.2.2. */
const details: ManualSection = {
  id: 'details',
  group: 'Individual participants',
  title: 'Viewing participant details',
  summary: "Read one participant's profile, burden per year and every activity.",
  urd: ['A.2.2', 'URF 3.10', 'URF 4.1 – 4.18'],
  page: 'participant-details',
  steps: [
    {
      title: 'Click a participant ID',
      page: 'participants',
      target: anchor('participant-table'),
      advance: { on: 'page', page: 'participant-details' },
      body: <p>Click the ID of a participant in the first column of the table, or open one from the search bar.</p>,
    },
    {
      title: 'Profile',
      target: anchor('profile-card'),
      body: <p>ID, name, email address, phone number, age, sex, race, county and study status.</p>,
    },
    {
      title: 'Burden per year',
      target: anchor('burden-summary'),
      body: (
        <p>
          Time burden per exam element, radiation burden, contact frequency (emails and SMS) and participation burden, for every
          calendar year and in total.
        </p>
      ),
      related: ['burden'],
    },
    {
      title: 'Activities',
      target: anchor('activities-table'),
      body: (
        <p>
          Every activity with its date, duration (min), radiation dose (mSv), location and status, and whether it belongs to the core
          exam or to an additional study. Activities that were not done show "Not collected". Click a column name to sort.
        </p>
      ),
    },
    {
      title: 'Back to the table',
      target: sidebarLink('/'),
      advance: { on: 'page', page: 'participants' },
      body: <p>Click <b>Participants</b> in the sidebar. The table keeps its filters.</p>,
    },
  ],
}

export const SELECTION_SECTIONS = [exclude, contacts]
export const PARTICIPANT_SECTIONS = [search, details]
