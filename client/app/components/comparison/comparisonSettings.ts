import { STORAGE_KEY_COMPARISON_SETTINGS } from '~/data/config'
import { failure, success } from '~/data/types/result'
import type { ActionResult } from '~/data/types/result'
import type { ComparisonConfig, ComparisonSelection } from './comparisonTypes'
import { defaultComparisonSelection, looksLikeComparisonConfig, looksLikeComparisonSelection } from './comparisonTypes'

/** The settings kept for the comparison page: the card's selection and the committed comparison. */
export interface ComparisonSettings {
  selection: ComparisonSelection
  config: ComparisonConfig | null
}

export interface ComparisonSettingsStorage {
  loadSettings(): ComparisonSettings
  saveSettings(settings: ComparisonSettings): ActionResult
}

const STORAGE_ERROR =
  'The comparison settings could not be stored in this browser. ' +
  'Free up browser storage or leave private browsing mode, then try again.'

export function createBrowserComparisonSettingsStorage(): ComparisonSettingsStorage {
  return {
    loadSettings(): ComparisonSettings {
      const stored = readJson(STORAGE_KEY_COMPARISON_SETTINGS)
      if (typeof stored !== 'object' || stored === null) {
        return { selection: defaultComparisonSelection(), config: null }
      }
      const record = stored as Record<string, unknown>
      const selection = looksLikeComparisonSelection(record.selection)
        ? record.selection
        : defaultComparisonSelection()
      const config = looksLikeComparisonConfig(record.config) ? record.config : null
      return { selection, config }
    },

    saveSettings(settings: ComparisonSettings): ActionResult {
      return writeJson(STORAGE_KEY_COMPARISON_SETTINGS, settings)
    },
  }
}

/** Without a browser: keeps the settings for the session only, like createMemoryViewStorage. */
export function createMemoryComparisonSettingsStorage(): ComparisonSettingsStorage {
  let settings: ComparisonSettings = { selection: defaultComparisonSelection(), config: null }

  return {
    loadSettings: () => structuredClone(settings),
    saveSettings: (value) => {
      settings = structuredClone(value)
      return success()
    },
  }
}

function getLocalStorage(): Storage | null {
  if (typeof window === 'undefined') {
    return null
  }
  try {
    return window.localStorage
  } catch {
    return null
  }
}

function readJson(key: string): unknown {
  const storage = getLocalStorage()
  if (storage === null) {
    return null
  }
  try {
    const text = storage.getItem(key)
    return text === null ? null : JSON.parse(text)
  } catch {
    return null
  }
}

function writeJson(key: string, value: unknown): ActionResult {
  if (typeof window === 'undefined') {
    return success()
  }
  const storage = getLocalStorage()
  if (storage === null) {
    return failure(STORAGE_ERROR)
  }
  try {
    storage.setItem(key, JSON.stringify(value))
    return success()
  } catch {
    return failure(STORAGE_ERROR)
  }
}
