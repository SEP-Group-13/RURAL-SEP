import type { ManualSection } from '../types'
import { MENU, anchor, inMenu, onActiveView, onColumnAdded, toolbarButton } from './anchors'

/** URD §2.2.7, §2.2.8, §2.2.12 ("read the burden values and burden bands"). */
const burden: ManualSection = {
  id: 'burden',
  group: 'Participant table',
  title: 'Burden values and bands',
  summary: 'What the four kinds of burden mean and which preset bands RURAL uses.',
  urd: ['§2.2.7', '§2.2.8', 'URF 7.1 – 7.4', 'URF 8.1 – 8.4'],
  page: 'participants',
  steps: [
    {
      title: 'Time burden',
      target: anchor('table-header'),
      body: (
        <>
          <p>Minutes spent on in-person surveys and examinations. Durations from every source are converted to minutes.</p>
          <p>Bands per calendar year: <b>Low</b> below 180 min, <b>Medium</b> 180 to 360 min, <b>High</b> from 360 min.</p>
        </>
      ),
    },
    {
      title: 'Radiation burden',
      body: (
        <>
          <p>The radiation dose in millisieverts (mSv) a participant received from examinations.</p>
          <p>
            Bands per calendar year: <b>Low</b> below 3 mSv, <b>Medium</b> 3 to 10 mSv, <b>High</b> 10 to 20 mSv. A participant above
            RURAL's maximum of 20 mSv in a calendar year is marked.
          </p>
        </>
      ),
    },
    {
      title: 'Participation burden',
      body: (
        <>
          <p>The number of RURAL exams in a calendar year: 1 for the core exam plus 1 for every additional study.</p>
          <p>Bands: <b>Low</b> 1 (core exam only), <b>Medium</b> 2, <b>High</b> 3 or more. Add it to a view as a predefined formula.</p>
        </>
      ),
      related: ['formula'],
    },
    {
      title: 'Contact frequency burden',
      body: (
        <>
          <p>How often the study team contacted the participant by email or SMS in a calendar year.</p>
          <p>Bands: <b>Low</b> at most 4, <b>Medium</b> 5 to 12, <b>High</b> more than 12. Add it as a predefined formula.</p>
        </>
      ),
      related: ['formula'],
    },
    {
      title: 'Per year and cumulative',
      body: (
        <p>
          Every burden is calculated per calendar year and in total over all years. Bands are given per calendar year. Choose the
          years that count with the time frame selector. Records that cannot be linked to a participant are left out.
        </p>
      ),
      related: ['time-frame', 'bands', 'details'],
    },
  ],
}

/** URD A.1.4. */
const formula: ManualSection = {
  id: 'formula',
  group: 'Participant table',
  title: 'Defining a burden formula',
  summary: 'Calculate your own burden column from numeric columns, or add a predefined one.',
  urd: ['A.1.4', 'URF 7.5', 'URF 7.6'],
  page: 'participants',
  steps: [
    {
      title: 'Open the formula editor',
      target: [anchor('add-formula-button'), toolbarButton('Add formula')],
      advance: { on: 'appear', target: MENU },
      body: <p>Click <b>Add formula</b> in the table toolbar.</p>,
    },
    {
      title: 'Start from a predefined formula',
      optional: true,
      target: inMenu('select'),
      advance: { on: 'edit' },
      body: (
        <p>
          Pick <b>Participation burden</b> or <b>Contact frequency burden</b> to fill in the name and formula, with RURAL's preset
          bands. Skip this step to write your own.
        </p>
      ),
    },
    {
      title: 'Name the column',
      target: inMenu('input[type="text"]'),
      advance: { on: 'edit' },
      body: <p>Type a name for the result, for example Composite score.</p>,
    },
    {
      title: 'Write the formula',
      target: inMenu('textarea'),
      advance: { on: 'edit' },
      body: (
        <>
          <p>
            Put column names in square brackets and combine them with <code>+ - * /</code> and parentheses. Click a name in the
            Columns list to insert it at the cursor.
          </p>
          <p>
            Formulas can use simulations and other formulas, for example a composite score:{' '}
            <code>[timeBurden] / 360 + [radiationBurden] / 10</code>.
          </p>
        </>
      ),
    },
    {
      title: 'Add the column',
      target: MENU, // the whole editor: after an error the user corrects the formula in it
      advance: onColumnAdded('formula'),
      body: (
        <p>
          Click <b>Add formula</b>. If a column does not exist or is not a number, the editor names the problem: correct the formula
          and add it again.
        </p>
      ),
    },
    {
      title: 'Read the result',
      target: anchor('table-header'),
      body: (
        <p>
          The result is a new column marked <i>f</i> at the right of the table, which you can filter and sort. Where a value is
          missing the result is empty (–). Results are calculated when the view is shown and never stored in the database.
        </p>
      ),
      related: ['filtering', 'simulation'],
    },
  ],
}

/** URD A.1.5. */
const bands: ManualSection = {
  id: 'bands',
  group: 'Participant table',
  title: 'Adjusting burden bands',
  summary: 'Change the thresholds or labels of the bands of a burden in the active view.',
  urd: ['A.1.5', 'URF 8.5 – 8.8'],
  page: 'participants',
  steps: [
    {
      title: 'Open the menu of a burden column',
      target: anchor('table-header'),
      advance: { on: 'appear', target: anchor('band-editor') },
      body: <p>Open the menu of a burden column, for example Radiation burden (mSv). The band editor shows its current bands.</p>,
    },
    {
      title: 'Change a bound or a label',
      target: anchor('band-editor'),
      advance: { on: 'edit' },
      body: (
        <p>
          Type another bound, for example 5 for Low, or another label. <b>Add band</b> adds a row. Every band needs its own bound and
          its own label.
        </p>
      ),
    },
    {
      title: 'Apply the bands',
      target: anchor('band-editor'),
      advance: onActiveView((settings) => settings.columns.filter((column) => column.source.kind === 'band')),
      body: (
        <p>
          Every participant of the active view is sorted into the new bands and the band column is marked as edited. Two bands with
          the same bound or label are refused, with the bound or label they share.
        </p>
      ),
    },
    {
      title: 'Back to the preset',
      optional: true,
      target: anchor('band-editor'),
      body: <p>Click <b>Reset to preset</b> and apply, to restore RURAL's thresholds. The presets themselves never change.</p>,
    },
    {
      title: 'Bands for any numeric column',
      optional: true,
      body: (
        <p>Open the menu of a numeric column without bands, such as Emails sent, type a bound in each row and apply. A band column is added at the right of the table.</p>
      ),
    },
  ],
}

/** URD A.1.6. */
const simulation: ManualSection = {
  id: 'simulation',
  group: 'Participant table',
  title: 'Simulating an additional study',
  summary: 'Add a planned study to the active view and see how it changes the burden of each participant.',
  urd: ['A.1.6', 'URF 8.9', 'URF 8.10'],
  page: 'participants',
  steps: [
    {
      title: 'Open the simulation editor',
      target: [anchor('add-simulation-button'), toolbarButton(/simulation/i)],
      advance: { on: 'appear', target: MENU },
      body: <p>Click <b>Add simulation</b> in the table toolbar.</p>,
    },
    {
      title: 'Name the simulation',
      target: inMenu('input[type="text"]'),
      advance: { on: 'edit' },
      body: <p>Type a name, for example Bone scan study (mSv). No other column of the view may use it.</p>,
    },
    {
      title: 'Enter the value of the planned study',
      target: inMenu('input[type="number"]'),
      advance: { on: 'edit' },
      body: <p>For example 5: the expected radiation dose (mSv) or duration (min). Every participant of the view gets this value.</p>,
    },
    {
      title: 'Add the simulation column',
      target: MENU, // the whole editor: after an error the user corrects the name or value in it
      advance: onColumnAdded('simulation'),
      body: <p>The column appears at the right of the table, marked <b>S</b>. The database is not changed.</p>,
    },
    {
      title: 'Use it in a burden formula',
      body: (
        <p>
          Add a formula that adds the simulation to a burden, for example radiation burden plus the simulation: click both in the
          Columns list of the formula editor. Filter or sort on the result to find the participants who stay within the limits, for
          example below 20 mSv.
        </p>
      ),
      related: ['formula', 'filtering'],
    },
    {
      title: 'Remove a simulation',
      optional: true,
      target: anchor('table-header'),
      body: <p>Open the <b>☰</b> of the simulation column and remove it. Formulas that used it become empty (–).</p>,
    },
  ],
}

export const BURDEN_SECTIONS = [burden, formula, bands, simulation]
