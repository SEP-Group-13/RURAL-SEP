import type { PageId, Target, TargetSpec } from './types'

/** Elements that are part of the manual itself never count as a target. */
const MANUAL_ROOT = '[data-manual-ui]'

function isShown(element: Element): boolean {
  if (element.closest(MANUAL_ROOT) !== null) {
    return false
  }
  if (getComputedStyle(element).visibility === 'hidden') {
    return false
  }
  // Browsers: rendered and not collapsed to nothing. jsdom has no layout (and no checkVisibility),
  // so there only the element's own display counts.
  if (typeof element.checkVisibility === 'function') {
    const rect = element.getBoundingClientRect()
    return element.checkVisibility() && (rect.width > 0 || rect.height > 0)
  }
  return getComputedStyle(element).display !== 'none'
}

function matchesText(element: Element, text: string | RegExp): boolean {
  const content = (element.textContent ?? '').trim()
  return typeof text === 'string' ? content === text : text.test(content)
}

/** The first element on screen that the target describes, or null when there is none. */
export function resolveTarget(target: Target | undefined, root: ParentNode = document): HTMLElement | null {
  if (target === undefined) {
    return null
  }
  const specs = Array.isArray(target) ? target : [target]
  for (const spec of specs) {
    const element = resolveSpec(spec, root)
    if (element !== null) {
      return element
    }
  }
  return null
}

function resolveSpec(target: TargetSpec, root: ParentNode): HTMLElement | null {
  const selector = typeof target === 'string' ? target : target.selector
  let candidates: Element[]
  try {
    candidates = Array.from(root.querySelectorAll(selector))
  } catch {
    return null // an invalid selector in the content must not break the page
  }
  for (const element of candidates) {
    if (typeof target !== 'string' && !matchesText(element, target.text)) {
      continue
    }
    if (element instanceof HTMLElement && isShown(element)) {
      return element
    }
  }
  return null
}

export interface PageInfo {
  label: string
  /** Where "Take me there" goes; absent for pages that need a participant first. */
  path?: string
  match: (pathname: string) => boolean
}

export const PAGES: Record<PageId, PageInfo> = {
  participants: { label: 'Participants', path: '/', match: (pathname) => pathname === '/' },
  'participant-details': {
    label: 'Participant details',
    match: (pathname) => pathname.startsWith('/participants/'),
  },
  visualization: { label: 'Visualization', path: '/visualization', match: (pathname) => pathname.startsWith('/visualization') },
  comparison: { label: 'Comparison', path: '/comparison', match: (pathname) => pathname.startsWith('/comparison') },
  upload: { label: 'Data Upload', path: '/upload', match: (pathname) => pathname.startsWith('/upload') },
}

export interface Rect {
  top: number
  left: number
  width: number
  height: number
}

export function sameRect(a: Rect | null, b: Rect | null): boolean {
  if (a === null || b === null) {
    return a === b
  }
  return a.top === b.top && a.left === b.left && a.width === b.width && a.height === b.height
}

/** The rect of an element, rounded so sub-pixel jitter does not re-render every frame. */
export function measure(element: Element): Rect {
  const rect = element.getBoundingClientRect()
  return {
    top: Math.round(rect.top),
    left: Math.round(rect.left),
    width: Math.round(rect.width),
    height: Math.round(rect.height),
  }
}

export function isInViewport(rect: Rect): boolean {
  return rect.top >= 0 && rect.left >= 0 && rect.top + rect.height <= window.innerHeight && rect.left + rect.width <= window.innerWidth
}

/**
 * Which side the drawer docks to: the right, unless the target sits under it there and not on the left.
 */
export function drawerSide(target: Rect | null, drawerWidth: number, viewportWidth: number): 'left' | 'right' {
  if (target === null) {
    return 'right'
  }
  const coveredRight = target.left + target.width > viewportWidth - drawerWidth
  const coveredLeft = target.left < drawerWidth
  return coveredRight && !coveredLeft ? 'left' : 'right'
}
