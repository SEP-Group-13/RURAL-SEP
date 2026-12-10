import { createContext, useContext, useMemo, useReducer } from 'react'
import type { ReactNode } from 'react'
import { MANUAL_SECTIONS } from './content'
import type { ManualSection } from './types'

interface ManualState {
  open: boolean
  sectionId: string | null
  /** The active step; equal to the number of steps once the section is finished. */
  stepIndex: number
  /** Per section, the steps the user has done or moved past. Kept while the page is open. */
  completed: Record<string, number[]>
}

type ManualAction =
  | { type: 'toggle' }
  | { type: 'close' }
  | { type: 'openSection'; sectionId: string }
  | { type: 'backToList' }
  | { type: 'goToStep'; stepIndex: number }
  | { type: 'completeStep'; stepIndex: number }

const initialState: ManualState = { open: false, sectionId: null, stepIndex: 0, completed: {} }

export function findSection(sectionId: string | null): ManualSection | null {
  return MANUAL_SECTIONS.find((section) => section.id === sectionId) ?? null
}

function markCompleted(state: ManualState, stepIndex: number): Record<string, number[]> {
  if (state.sectionId === null) {
    return state.completed
  }
  const done = state.completed[state.sectionId] ?? []
  return done.includes(stepIndex) ? state.completed : { ...state.completed, [state.sectionId]: [...done, stepIndex] }
}

export function manualReducer(state: ManualState, action: ManualAction): ManualState {
  switch (action.type) {
    case 'toggle':
      // URD A.4.2: the manual opens at the overview of all sections.
      return state.open ? { ...state, open: false } : { ...state, open: true, sectionId: null, stepIndex: 0 }
    case 'close':
      return { ...state, open: false }
    case 'openSection':
      return { ...state, open: true, sectionId: action.sectionId, stepIndex: 0 }
    case 'backToList':
      return { ...state, sectionId: null, stepIndex: 0 }
    case 'goToStep':
      return { ...state, stepIndex: action.stepIndex }
    case 'completeStep': {
      // Only the active step can complete: a late event from a step the user already left is ignored.
      if (action.stepIndex !== state.stepIndex) {
        return state
      }
      return { ...state, completed: markCompleted(state, action.stepIndex), stepIndex: action.stepIndex + 1 }
    }
  }
}

interface ManualContextValue {
  state: ManualState
  section: ManualSection | null
  toggle: () => void
  close: () => void
  openSection: (sectionId: string) => void
  backToList: () => void
  goToStep: (stepIndex: number) => void
  completeStep: (stepIndex: number) => void
}

const ManualContext = createContext<ManualContextValue | null>(null)

export function ManualProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(manualReducer, initialState)

  const value = useMemo<ManualContextValue>(
    () => ({
      state,
      section: findSection(state.sectionId),
      toggle: () => dispatch({ type: 'toggle' }),
      close: () => dispatch({ type: 'close' }),
      openSection: (sectionId) => dispatch({ type: 'openSection', sectionId }),
      backToList: () => dispatch({ type: 'backToList' }),
      goToStep: (stepIndex) => dispatch({ type: 'goToStep', stepIndex }),
      completeStep: (stepIndex) => dispatch({ type: 'completeStep', stepIndex }),
    }),
    [state],
  )

  return <ManualContext.Provider value={value}>{children}</ManualContext.Provider>
}

export function useManual(): ManualContextValue {
  const value = useContext(ManualContext)
  if (value === null) {
    throw new Error('useManual must be used inside a ManualProvider')
  }
  return value
}
