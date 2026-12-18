import type { ReactNode } from 'react'

/**
 * Where a step points. A CSS selector, or a selector plus the text the element must contain, for
 * controls that have no `data-manual` anchor (yet). The first match that is on screen wins.
 */
export type TargetSpec = string | { selector: string; text: string | RegExp }

/** One spec, or several tried in order (an anchor first, then a fallback on visible text). */
export type Target = TargetSpec | TargetSpec[]

/**
 * How a step completes by itself, so the manual follows what the user does in the normal UI.
 * Every kind except `click` and `edit` is edge-triggered: it fires when the condition changes after
 * the step was entered, so going back to a step whose condition already holds does not skip it.
 */
export type Advance =
  /** The user clicks the target (or the step's own target). */
  | { on: 'click'; target?: Target }
  /** The user types in or changes a field inside the target (or the step's own target). */
  | { on: 'edit'; target?: Target }
  /** The target appears on screen, such as a menu that the previous click opens. */
  | { on: 'appear'; target: Target }
  /** The target leaves the screen, such as a drawer the user closes. */
  | { on: 'disappear'; target: Target }
  /** The user arrives on a page. */
  | { on: 'page'; page: PageId }
  /** A value of the app changes, such as the number of open views. */
  | { on: 'state'; read: () => unknown; when?: (before: unknown, now: unknown) => boolean }

export type PageId = 'participants' | 'participant-details' | 'visualization' | 'comparison' | 'upload'

export interface ManualStep {
  title: string
  body: ReactNode
  /** The element to spotlight. Without one, the step is read in the drawer only. */
  target?: Target
  /** The page the step happens on; defaults to the section's page. */
  page?: PageId
  /** Without it the user moves on with Next. */
  advance?: Advance
  /** Shown as "Optional"; the user may skip it. */
  optional?: boolean
  /** Ids of other sections, offered as "See also". */
  related?: string[]
}

export type ManualGroup = 'Getting started' | 'Participant table' | 'Individual participants' | 'Views and visualizations' | 'Data' | 'Reference'

export interface ManualSection {
  id: string
  group: ManualGroup
  title: string
  summary: string
  /** The use case and requirements of the URD that the section covers. */
  urd: string[]
  page?: PageId
  steps: ManualStep[]
  /** A section rendered as a page of its own instead of steps, such as the glossary. */
  kind?: 'steps' | 'glossary'
}
