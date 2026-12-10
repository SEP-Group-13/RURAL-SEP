/**
 * URF 12.5: the key terms of the dashboard. Taken from the definitions of the URD (section 1.3.1),
 * limited to the terms a user meets in the dashboard.
 */
export interface GlossaryEntry {
  term: string
  definition: string
}

export const GLOSSARY: GlossaryEntry[] = [
  {
    term: 'Active view',
    definition: 'The view whose tab is selected. The table, the toolbar and new charts work on the active view only.',
  },
  {
    term: 'Burden band',
    definition:
      'A label such as Low, Medium or High given to a range of values of a burden. Every default and predefined burden has preset bands from RURAL; you can adjust them within a view.',
  },
  {
    term: 'Burden formula',
    definition:
      'A calculation that combines numeric columns into a new column of a view, for example [coreExamCompleted] + [additionalStudies]. Time and radiation burden are the default formulas; participation and contact frequency burden are predefined; you can define your own. Formulas are stored with the view, their results never in the data source.',
  },
  {
    term: 'Contact frequency burden',
    definition:
      'How many times the study team contacted a participant by email or SMS in a calendar year. Bands: Low at most 4, Medium 5 to 12, High more than 12.',
  },
  {
    term: 'CSV',
    definition: 'Comma Separated Values: a file format that stores a table as text, with commas between the values.',
  },
  {
    term: 'Data Coordination Center',
    definition: 'The RURAL team that prepares the provisioned data the dashboard reads, and corrects errors in it that users report.',
  },
  {
    term: 'Default view',
    definition: 'The view with all participants and the default settings: no filters, the default columns and the default burden formulas.',
  },
  {
    term: 'Exam element',
    definition: "An entry in RURAL's Table of Measures, for example ECG, CAC CT or spirometry.",
  },
  {
    term: 'External data source mode',
    definition:
      "The dashboard reads a study's own database, such as the provisioned RURAL data, and never writes to it. No CSV files can be uploaded.",
  },
  {
    term: 'Internal data source mode',
    definition:
      'The dashboard uses the database included with it. Users add data by uploading CSV files and remove it by removing an uploaded file.',
  },
  {
    term: 'Participation burden',
    definition:
      'The number of RURAL exams a participant took part in during a calendar year: 1 for the core exam plus 1 for every additional study. Bands: Low 1, Medium 2, High 3 or more.',
  },
  {
    term: 'Radiation burden',
    definition:
      'The radiation dose in millisieverts (mSv) a participant received from examinations over a period. Bands per calendar year: Low below 3 mSv, Medium 3 to 10 mSv, High 10 to 20 mSv. More than 20 mSv is not allowed.',
  },
  {
    term: 'Schema',
    definition:
      'The columns, with their data types, of a table in the internal database. Every uploaded CSV file must match the schema you pick for it.',
  },
  {
    term: 'Simulation',
    definition:
      'A column you add to a view with one value for every participant, such as the dose or duration of a planned study. It is marked S, stored with the view only, and can be used in burden formulas.',
  },
  {
    term: 'Time burden',
    definition:
      'The minutes a participant spends on in-person surveys and examinations over a period. Bands per calendar year: Low below 180 min, Medium 180 to 360 min, High 360 min or more.',
  },
  {
    term: 'View',
    definition:
      'A named set of settings for the participant table: filters, shown columns and their order, burden formulas, simulations, band changes and excluded participants.',
  },
  {
    term: 'Visualization',
    definition: 'A chart of the participants of a view, or of several views compared in one chart.',
  },
]
