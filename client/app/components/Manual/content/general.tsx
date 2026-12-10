import { dataHandler, getLatestData, useDatasetInfo } from '~/data'
import type { ManualSection } from '../types'
import { anchor } from './anchors'

/** URD 2.2.1, 2.2.12, URF 12.2: an overview of the functionality and where each part is. */
const overview: ManualSection = {
  id: 'overview',
  group: 'Getting started',
  title: 'Where everything is',
  summary: 'A tour of the screen: the sidebar, the search bar, the views and the participant table.',
  urd: ['URF 12.2', '§2.2.1'],
  page: 'participants',
  steps: [
    {
      title: 'Sidebar',
      target: anchor('sidebar'),
      body: (
        <>
          <p>The sidebar holds the screens of the dashboard:</p>
          <ul>
            <li><b>Participants</b>: the participant data table (home screen).</li>
            <li><b>Visualization</b>: charts of the active view.</li>
            <li><b>Comparison</b>: up to ten views in one chart.</li>
            <li><b>Data Upload</b>: importing CSV files, only when the dashboard uses its internal database.</li>
          </ul>
        </>
      ),
    },
    {
      title: 'Participant search bar',
      target: 'form[role="search"]',
      body: <p>On every page. Type a participant ID and press Enter to open that participant.</p>,
      related: ['search'],
    },
    {
      title: 'Data refreshed stamp',
      target: anchor('data-refreshed'),
      body: <p>When the data was last loaded, in your local time. The dashboard loads the latest data each time you open or reload it.</p>,
      related: ['data-source'],
    },
    {
      title: 'Theme and manual buttons',
      target: anchor('top-bar-actions'),
      body: <p>Switch between the light and dark theme, and open this manual from any page.</p>,
      related: ['theme'],
    },
    {
      title: 'View bar',
      target: anchor('view-bar'),
      body: (
        <p>
          Each tab is a <b>view</b>: its own filters, columns, burden formulas, simulations, bands and excluded participants. The
          table always shows the active view.
        </p>
      ),
      related: ['views', 'saving-views'],
    },
    {
      title: 'Table toolbar',
      target: anchor('table-toolbar'),
      body: <p>Choose the columns of the table and add burden formulas and simulation columns to the active view.</p>,
      related: ['columns', 'formula', 'simulation'],
    },
    {
      title: 'Participant data table',
      target: anchor('participant-table'),
      body: (
        <p>
          One row per participant. Click a column name to sort, open the <b>☰</b> next to it to filter, and click a participant ID to
          open their details.
        </p>
      ),
      related: ['reading', 'filtering'],
    },
    {
      title: 'Pages and participant count',
      target: anchor('table-pager'),
      body: <p>The table shows 25 participants per page, with the number of participants in the active view.</p>,
    },
  ],
}

/** URD A.4.1, URF 1.9 – 1.11. */
const theme: ManualSection = {
  id: 'theme',
  group: 'Getting started',
  title: 'Switching the theme',
  summary: 'Read the dashboard in a light or a dark theme.',
  urd: ['A.4.1', 'URF 1.9 – 1.11'],
  steps: [
    {
      title: 'Click the theme button',
      target: anchor('theme-button'),
      advance: { on: 'click' },
      body: <p>The dashboard switches between light and dark.</p>,
    },
    {
      title: 'Your choice is kept',
      body: (
        <p>
          The dashboard remembers the theme in this browser. On your first visit it follows the theme setting of your operating
          system.
        </p>
      ),
    },
  ],
}

function CurrentMode() {
  const info = getLatestData(useDatasetInfo(dataHandler).state)
  if (info === null) {
    return null
  }
  return (
    <p>
      This dashboard runs in the <b>{info.dataSourceMode}</b> data source mode.
    </p>
  )
}

/** URD §2.2.5, URF 5.3, 5.4 and URF 12.6 (changing the data source mode). */
const dataSource: ManualSection = {
  id: 'data-source',
  group: 'Data',
  title: 'Data source and updates',
  summary: 'Where the data comes from, how recent it is, and how a maintainer switches the data source mode.',
  urd: ['§2.2.5', 'URF 5.3', 'URF 5.4', 'URF 12.6'],
  steps: [
    {
      title: 'The latest data on every visit',
      target: anchor('data-refreshed'),
      body: (
        <p>
          Each time you open or reload the dashboard it loads the latest data from its data source; this stamp shows when. You cannot
          edit data through the dashboard.
        </p>
      ),
    },
    {
      title: 'Two data source modes',
      body: (
        <>
          <CurrentMode />
          <ul>
            <li>
              <b>External</b>: reads a study's own database, such as the provisioned RURAL data, and never writes to it. New data is
              added by the Data Coordination Center and the maintainer.
            </li>
            <li>
              <b>Internal</b>: uses the database included with the dashboard. Users fill it by uploading CSV files on the Data Upload
              page. Meant for demonstrations with synthetic data and studies without a database of their own.
            </li>
          </ul>
        </>
      ),
      related: ['import'],
    },
    {
      title: 'Switching the mode (maintainer)',
      body: (
        <>
          <p>The mode is chosen at deployment and cannot be changed from within the dashboard. To switch:</p>
          <ol>
            <li>Stop the running dashboard.</li>
            <li>Set the data source mode environment variable to <code>internal</code> or <code>external</code>.</li>
            <li>For external: also set the connection details of the external database.</li>
            <li>Deploy the dashboard again, as described in the maintenance guide.</li>
          </ol>
          <p>Saved views stay in each user's browser and are not affected.</p>
        </>
      ),
    },
    {
      title: 'Reporting errors in the data',
      body: (
        <p>
          Report wrong values in the provisioned data to the Data Coordination Center. Their corrections appear the next time you
          open or reload the dashboard.
        </p>
      ),
    },
  ],
}

export const GENERAL_SECTIONS = [overview, theme]
export const DATA_SOURCE_SECTION = dataSource
