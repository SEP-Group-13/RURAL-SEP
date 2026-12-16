import express from 'express'
import http from 'http'
import path from 'path'
import { fileURLToPath } from 'url'
import env from '@/utils/env.js'
import { checkApplicationRole, waitForDatabaseConnection } from '@/utils/database.js'
import { errorHandler } from '@/routes/error.route.js'
import { createApiRouter } from '@/routes/api.route.js'
const __dirname = path.dirname(fileURLToPath(import.meta.url))
const app = express()
const clientDir = path.resolve(__dirname, '../../dist/client/client')


// Use the configured deployment mode for metadata and import restrictions.
app.use('/api', createApiRouter(env.DATA_SOURCE_MODE))

// Serve the browser app after the API so static assets cannot shadow an API route.
app.use(express.static(clientDir))  // Built React SPA (npm run build:client)
app.use(express.static(path.resolve(__dirname, "../../public")))    // Will eventually be replaced by nginx or equivalent

// SPA fallback. other paths gets index.html so client-side routes survive a refresh.
// fall back to Express's default 404 if the client hasn't been built
app.get('/{*splat}', (req, res, next) => {
  res.sendFile(path.join(clientDir, 'index.html'), (err) => {
    if (err) next()
  })
})

app.use(errorHandler)


// Start listening
try {
  // Refuse requests until the configured database accepts an authenticated query.
  await waitForDatabaseConnection()
  await checkApplicationRole()
  console.log('Database connection verified')
  http.createServer(app).listen(Number(env.PORT), env.HOST, () => {
    console.log(`Server started ${new Date()} on port ${env.PORT}`)
    console.log(`http://${env.HOST}:${env.PORT}/`)
  })
} catch (err) {
  console.error("Failed to start the server or connect to the database")
  console.error(err)
  process.exit(1)
}
