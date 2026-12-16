import { getReferencedColumnKeys, parseFormula } from '../pipeline/formula'
import type { Column } from '../types/column'

/**
 * Keys of the columns that cannot be computed because a column they need was removed from the view:
 * formulas that reference it, and the formulas and bands built on those.
 */
export function getBrokenColumnKeys(columns: Column[]): Set<string> {
  const computable = new Map(columns.map((column) => [column.key, column]))
  const broken = new Set<string>()

  // Every pass can break columns that depend on the ones found before, so repeat until none is found.
  let previousSize: number
  do {
    previousSize = broken.size
    for (const column of computable.values()) {
      if (getNeededColumnKeys(column).some((key) => !computable.has(key))) {
        computable.delete(column.key)
        broken.add(column.key)
      }
    }
  } while (broken.size > previousSize)

  return broken
}

/** Keys of the columns this column is computed from, whether or not they are still in the view. */
export function getNeededColumnKeys(column: Column): string[] {
  if (column.source.kind === 'band') {
    return [column.source.sourceColumnKey]
  }
  if (column.source.kind === 'formula') {
    const parsed = parseFormula(column.source.expression)
    return parsed.ok ? getReferencedColumnKeys(parsed.formula) : []
  }
  return []
}
