import { once } from 'node:events'
import { createServer } from 'node:http'
import express from 'express'
import { afterEach, describe, expect, it } from 'vitest'
import { createApiRouter } from './api.route.js'

describe('data source API', () => {
  let server: ReturnType<typeof createServer> | undefined

  async function start(mode: 'internal' | 'external') {
    const app = express()
    app.use('/api', createApiRouter(mode))
    server = createServer(app).listen(0, '127.0.0.1')
    await once(server, 'listening')
    const address = server.address()
    if (!address || typeof address === 'string') throw new Error('Test server has no port')
    return `http://127.0.0.1:${address.port}/api`
  }

  afterEach(async () => {
    if (server?.listening) {
      const closed = once(server, 'close')
      server.close()
      await closed
    }
    server = undefined
  })

  it.each(['internal', 'external'] as const)('reports the %s deployment mode', async (mode) => {
    const base = await start(mode)
    const response = await fetch(`${base}/meta/info`)
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ dataSourceMode: mode })

    const removed = await fetch(`${base}/meta/capabilities`)
    expect(removed.status).toBe(404)
  })

  it('refuses all external import operations before parsing the request', async () => {
    const base = await start('external')

    // Cover the import namespace, including paths whose handlers will be added later.
    for (const [method, path] of [
      ['POST', '/imports'],
      ['POST', '/imports/create'],
      ['POST', '/imports/stage'],
      ['POST', '/imports/staged/123/confirm'],
      ['POST', '/imports/staged/123/cancel'],
      ['DELETE', '/imports/staged/123'],
      ['DELETE', '/imports/123'],
    ]) {
      const response = await fetch(base + path, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: '{',
      })
      expect(response.status).toBe(403)
      expect(response.headers.get('Content-Type')).toContain('application/problem+json')
      expect(await response.json()).toMatchObject({ type: 'urn:problem:imports-forbidden' })
    }
  })
})
