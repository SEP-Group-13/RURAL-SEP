import type { CSSProperties } from 'react'
import type { Rect } from './targets'

/** Space between the target and the edge of the lit area. */
const PADDING = 6

/**
 * Dims the page around the target of the active step. The dimmed area takes no part in the page:
 * it catches every pointer event, so only the lit target can be used. The lit area itself has no
 * element over it, so clicks, typing and hovering reach the target as usual.
 */
export default function Spotlight({ rect }: { rect: Rect }) {
  const top = Math.max(0, rect.top - PADDING)
  const left = Math.max(0, rect.left - PADDING)
  const bottom = rect.top + rect.height + PADDING
  const right = rect.left + rect.width + PADDING

  // Four blockers around the hole; together they cover the screen except the target.
  const blockers: CSSProperties[] = [
    { top: 0, left: 0, right: 0, height: top },
    { top: bottom, left: 0, right: 0, bottom: 0 },
    { top, left: 0, width: left, height: bottom - top },
    { top, left: right, right: 0, height: bottom - top },
  ]

  return (
    <div data-manual-ui data-testid="manual-spotlight" aria-hidden>
      {blockers.map((style, index) => (
        <div key={index} className="fixed z-[900]" style={style} onContextMenu={(event) => event.preventDefault()} />
      ))}
      {/* The visible scrim is one large shadow of the lit area, so the hole can have round corners. */}
      <div
        className="fixed z-[901] rounded-md pointer-events-none transition-[top,left,width,height] duration-200 ease-out"
        style={{
          top,
          left,
          width: right - left,
          height: bottom - top,
          // The ring, then the scrim, in one shadow stack (Tailwind's ring-* is a box-shadow and would be overridden).
          boxShadow: '0 0 0 2px var(--manual-accent), 0 0 0 200vmax var(--manual-scrim)',
        }}
      />
    </div>
  )
}
