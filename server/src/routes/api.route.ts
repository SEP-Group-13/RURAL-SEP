import { Router, json } from 'express'
import type { MetaOutput } from '@shared/api/generated/schemas/meta.zod.js'
import { importsForbidden, notFound, ok } from '@/utils/httpResponses.js'

export function createApiRouter(dataSourceMode: MetaOutput['dataSourceMode']) {
  const router = Router()

  // Register all import handlers below this guard. It covers the whole namespace,
  // including staging, confirm, cancel and removal, before any body is parsed.
  if (dataSourceMode === 'external') {
    router.use('/imports', (_req, res) => { importsForbidden(res) })
  }
  router.use(json())

  // Temporary response until the dataset metadata query can supply the full contract.
  router.get('/meta/info', (_req, res) => { ok(res, { dataSourceMode }) })

  router.use((_req, res) => { notFound(res) })
  return router
}
