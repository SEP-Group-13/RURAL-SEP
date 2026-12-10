import { useEffect, useEffectEvent, useState } from 'react'
import { PAGES, isInViewport, measure, resolveTarget, sameRect } from './targets'
import type { Rect } from './targets'
import type { Advance, ManualStep } from './types'

export interface StepRuntime {
  /** Where the step's target is on screen, or null when it is not there. */
  rect: Rect | null
}

const changed = (before: unknown, now: unknown) => JSON.stringify(before) !== JSON.stringify(now)

/** Whether a level-triggered advance condition holds right now. */
function holds(advance: Advance, start: unknown): boolean {
  switch (advance.on) {
    case 'appear':
      return resolveTarget(advance.target) !== null
    case 'disappear':
      return resolveTarget(advance.target) === null
    case 'page':
      return PAGES[advance.page].match(window.location.pathname)
    case 'state':
      return (advance.when ?? changed)(start, advance.read())
    default:
      return false
  }
}

/**
 * Follows the active step: measures its target every frame (it moves with scrolling, menus and
 * layout changes) and calls onAdvance once when the user has done what the step asks.
 * `stepKey` must change whenever another step becomes active, even the same one entered again.
 */
export function useStepRuntime(step: ManualStep | null, stepKey: string, onAdvance: () => void): StepRuntime {
  const [rect, setRect] = useState<Rect | null>(null)
  const advanceStep = useEffectEvent(onAdvance)

  useEffect(() => {
    if (step === null) {
      return
    }
    const advance = step.advance
    let fired = false
    let scrolled = false
    // For edge-triggered kinds: may it fire? Only once the condition has been false since entry.
    let armed: boolean | null = null
    const start = advance?.on === 'state' ? advance.read() : undefined

    const fire = () => {
      if (!fired) {
        fired = true
        advanceStep()
      }
    }

    let frame = 0
    const tick = () => {
      const element = resolveTarget(step.target)
      const next = element === null ? null : measure(element)
      setRect((previous) => (sameRect(previous, next) ? previous : next))

      if (element !== null && next !== null && !scrolled) {
        scrolled = true
        if (!isInViewport(next)) {
          element.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'smooth' })
        }
      }

      if (advance !== undefined && advance.on !== 'click' && advance.on !== 'edit') {
        const now = holds(advance, start)
        if (armed === null || !now) {
          armed = armed === true || !now
        } else if (armed) {
          fire()
        }
      }
      if (!fired) {
        frame = requestAnimationFrame(tick)
      }
    }
    frame = requestAnimationFrame(tick)

    // Clicks and edits are events, not states. Listening in the capture phase sees them before the
    // app's own handlers can remove the element (a menu that closes, a button that navigates).
    const listeners: [string, (event: Event) => void][] = []
    if (advance?.on === 'click' || advance?.on === 'edit') {
      const target = advance.target ?? step.target
      const inTarget = (event: Event) => {
        const element = resolveTarget(target)
        return element !== null && event.target instanceof Node && element.contains(event.target)
      }
      const types = advance.on === 'click' ? ['click'] : ['input', 'change']
      for (const type of types) {
        const listener = (event: Event) => {
          if (inTarget(event)) {
            fire()
          }
        }
        document.addEventListener(type, listener, true)
        listeners.push([type, listener])
      }
    }

    return () => {
      cancelAnimationFrame(frame)
      for (const [type, listener] of listeners) {
        document.removeEventListener(type, listener, true)
      }
    }
    // The step object is static content; stepKey says when it changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stepKey])

  return { rect: step === null ? null : rect }
}
