import { viewHandler } from '~/data'
import type { Advance, TargetSpec } from '../types'

/**
 * Selectors for the controls the manual points at. Components mark their controls with
 * `data-manual="<name>"`; for controls without one, a step falls back to their visible text.
 * When you build a control that a section points at, add the anchor named here.
 */
export const anchor = (name: string) => `[data-manual="${name}"]`

export const MENU = anchor('burger-menu')
export const inMenu = (selector: string) => `${MENU} ${selector}`

export const sidebarLink = (path: string) => `${anchor('sidebar')} a[href="${path}"]`
export const toolbarButton = (text: string | RegExp): TargetSpec => ({ selector: `${anchor('table-toolbar')} button`, text })
export const anyButton = (text: string | RegExp): TargetSpec => ({ selector: 'button', text })

/** Advances when a value of the active view changes, such as its filters. */
export function onActiveView(read: (settings: ReturnType<typeof activeSettings>) => unknown): Advance {
  return { on: 'state', read: () => read(activeSettings()) }
}

/** Advances when the number of columns of a kind in the active view grows. */
export function onColumnAdded(kind: 'formula' | 'simulation' | 'band'): Advance {
  return {
    on: 'state',
    read: () => activeSettings().columns.filter((column) => column.source.kind === kind).length,
    when: (before, now) => (now as number) > (before as number),
  }
}

function activeSettings() {
  return viewHandler.getActiveView().getSettings()
}
