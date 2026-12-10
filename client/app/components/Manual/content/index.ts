import type { ManualGroup, ManualSection } from '../types'
import { BURDEN_SECTIONS } from './burden'
import { DATA_SOURCE_SECTION, GENERAL_SECTIONS } from './general'
import { IMPORT_SECTIONS } from './import'
import { PARTICIPANT_SECTIONS, SELECTION_SECTIONS } from './participants'
import { TABLE_SECTIONS } from './table'
import { VIEW_SECTIONS } from './views'

const glossary: ManualSection = {
  id: 'glossary',
  group: 'Reference',
  title: 'Glossary',
  summary: 'The key terms used in the dashboard.',
  urd: ['URF 12.5', '§1.3.1'],
  kind: 'glossary',
  steps: [],
}

/**
 * Every section of the user manual, in the order of the sections list. The sections follow the use
 * cases of the URD (Appendix A) and the documentation requirements URF 12.1 – 12.6.
 */
export const MANUAL_SECTIONS: ManualSection[] = [
  ...GENERAL_SECTIONS,
  ...TABLE_SECTIONS,
  ...BURDEN_SECTIONS,
  ...SELECTION_SECTIONS,
  ...PARTICIPANT_SECTIONS,
  ...VIEW_SECTIONS,
  ...IMPORT_SECTIONS,
  DATA_SOURCE_SECTION,
  glossary,
]

export const GROUP_ORDER: ManualGroup[] = [
  'Getting started',
  'Participant table',
  'Individual participants',
  'Views and visualizations',
  'Data',
  'Reference',
]
