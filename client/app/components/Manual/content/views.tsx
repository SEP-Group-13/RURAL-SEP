import { viewHandler } from '~/data'
import type { ManualSection } from '../types'
import { anchor, anyButton, sidebarLink } from './anchors'

const VIEW_BAR = anchor('view-bar')
const TAB_MENU = anchor('view-tab-menu')
const CHART_CARD = anchor('chart-card')

/** URD A.3.1 and URF 12.4 (creating and customizing views). */
const views: ManualSection = {
  id: 'views',
  group: 'Views and visualizations',
  title: 'Creating and customizing views',
  summary: 'Work on several candidate selections side by side, each in its own tab.',
  urd: ['A.3.1', 'URF 12.4', 'URF 2.12 – 2.20', 'URF 2.24 – 2.26'],
  page: 'participants',
  steps: [
    {
      title: 'Create a view',
      target: [anchor('new-view-button'), anyButton(/New view/)],
      advance: { on: 'state', read: () => viewHandler.getViews().length, when: (before, now) => (now as number) > (before as number) },
      body: (
        <p>
          Click <b>New view</b>. The new tab starts with all participants, the default columns and no filters, and becomes the active
          view. At most ten views can be open.
        </p>
      ),
    },
    {
      title: 'Switch between views',
      target: VIEW_BAR,
      advance: { on: 'state', read: () => viewHandler.getActiveView().getId() },
      body: <p>Click another tab. The table shows that view with its own filters.</p>,
    },
    {
      title: 'Customize the active view',
      body: (
        <p>
          Everything you set in the table belongs to the active view only: filters, sorting, columns, burden formulas, simulations,
          bands and excluded participants.
        </p>
      ),
      related: ['filtering', 'columns', 'formula', 'simulation', 'bands', 'exclude'],
    },
    {
      title: 'Open the menu of a tab',
      target: VIEW_BAR,
      advance: { on: 'appear', target: TAB_MENU },
      body: <p>Right-click a tab.</p>,
    },
    {
      title: 'Rename, duplicate or delete',
      target: TAB_MENU,
      advance: { on: 'disappear', target: TAB_MENU },
      body: (
        <ul>
          <li><b>Rename</b>: type a new name. Two open views cannot share a name.</li>
          <li><b>Duplicate</b>: a copy with all settings, named after the view with "(copy)".</li>
          <li><b>Delete</b>: closes the view. Its saved settings, if any, are kept.</li>
        </ul>
      ),
    },
    {
      title: 'Close a view',
      optional: true,
      target: VIEW_BAR,
      body: <p>Click the <b>×</b> on a tab to close that view.</p>,
    },
    {
      title: 'Your views come back',
      body: <p>The open views and their settings are kept in this browser: they are restored when you open the dashboard again.</p>,
      related: ['saving-views'],
    },
  ],
}

/** URD A.3.2. */
const saving: ManualSection = {
  id: 'saving-views',
  group: 'Views and visualizations',
  title: 'Saving a view',
  summary: 'Keep the settings of a view under a name, and open them again later.',
  urd: ['A.3.2', 'URF 2.21 – 2.23'],
  page: 'participants',
  steps: [
    {
      title: 'Open the save dialog',
      target: [anchor('save-view-button'), anyButton(/^Save view/)],
      advance: { on: 'appear', target: anchor('save-view-popover') },
      body: <p>Click <b>Save view</b> in the view bar.</p>,
    },
    {
      title: 'Name and save',
      target: anchor('save-view-popover'),
      advance: { on: 'disappear', target: anchor('save-view-popover') },
      body: (
        <p>
          Type a name and click <b>Save</b>. The filters, columns and their order, burden formulas, simulations, bands and excluded
          participants are stored in this browser; the participant data itself is not. Each saved view needs its own name.
        </p>
      ),
    },
    {
      title: 'Open a saved view',
      target: anchor('saved-views-dropdown'),
      body: (
        <p>
          Click <b>Saved views</b> and pick a name. It opens as a new view tab with the latest data. Delete a saved view with the
          button next to its name; open views do not change.
        </p>
      ),
    },
  ],
}

/** URD A.3.3. */
const visualizing: ManualSection = {
  id: 'visualizing',
  group: 'Views and visualizations',
  title: 'Visualizing participant data',
  summary: 'Bar, line and pie charts of the participants of a view, such as how many are in each burden band.',
  urd: ['A.3.3', 'URF 10.1 – 10.8'],
  page: 'visualization',
  steps: [
    {
      title: 'Open the Visualization screen',
      target: sidebarLink('/visualization'),
      advance: { on: 'page', page: 'visualization' },
      body: <p>Click <b>Visualization</b> in the sidebar.</p>,
    },
    {
      title: 'Add a chart',
      target: [anchor('add-chart-button'), anyButton('Add chart')],
      advance: { on: 'appear', target: CHART_CARD },
      body: <p>Click <b>Add chart</b>. The chart uses the active view; every chart is on this one page.</p>,
    },
    {
      title: 'Pick the chart type',
      target: CHART_CARD,
      advance: { on: 'edit' },
      body: <p>Choose the view to chart and a bar, line or pie chart.</p>,
    },
    {
      title: 'Pick what to group by',
      target: CHART_CARD,
      advance: { on: 'edit' },
      body: (
        <p>
          Choose the X value, for example Time band. Only columns with a fixed set of values, such as sex, county or a burden band,
          can be grouped by.
        </p>
      ),
    },
    {
      title: 'Read the chart',
      target: CHART_CARD,
      body: (
        <p>
          Hover over a bar to see the group and its exact value. Charts follow the filters of their view. Click <b>×</b> to remove a
          chart.
        </p>
      ),
    },
  ],
}

/** URD A.3.4. */
const comparison: ManualSection = {
  id: 'comparison',
  group: 'Views and visualizations',
  title: 'Comparing views',
  summary: 'Show two to ten views in one chart, for example participants of different counties.',
  urd: ['A.3.4', 'URF 11.1 – 11.5'],
  page: 'comparison',
  steps: [
    {
      title: 'Open the Comparison screen',
      target: sidebarLink('/comparison'),
      advance: { on: 'page', page: 'comparison' },
      body: <p>Click <b>Comparison</b> in the sidebar. With fewer than two open views it offers to create one.</p>,
      related: ['views'],
    },
    {
      title: 'Tick the views to compare',
      target: anchor('comparison-views'),
      advance: { on: 'edit' },
      body: <p>Tick up to ten views.</p>,
    },
    {
      title: 'Choose the chart',
      target: anchor('comparison-controls'),
      advance: { on: 'edit' },
      body: (
        <p>
          Pick a bar chart, line chart or histogram and the attributes of the X and Y axis. A bar chart needs an X attribute with a
          fixed set of values; for a number such as Age, use a histogram.
        </p>
      ),
    },
    {
      title: 'Compare',
      target: [anchor('compare-button'), anyButton('Compare')],
      advance: { on: 'click' },
      body: <p>Click <b>Compare</b>.</p>,
    },
    {
      title: 'Read the comparison',
      target: anchor('comparison-chart'),
      body: <p>Each view has its own colour, named in the legend. Hover to see the view, the group and the exact value.</p>,
    },
  ],
}

export const VIEW_SECTIONS = [views, saving, visualizing, comparison]
