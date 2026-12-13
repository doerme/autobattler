import { initializeContent } from '@autobattler/content'
import { createVoyageCatalog } from '@autobattler/content/voyage-cards'
import { loadPostgresContent } from './content-store.ts'
import { buildServer } from './server.ts'

initializeContent(process.env.DATABASE_URL ? await loadPostgresContent() : createVoyageCatalog())
const app = buildServer()

try {
  await app.listen({
    host: process.env.GAME_HOST || '127.0.0.1',
    port: Number(process.env.GAME_PORT || '3001'),
  })

  function shutdown() {
    void app.close().catch(err => {
      app.log.error({ err }, 'Game server shutdown failed')
      process.exitCode = 1
    })
  }

  process.once('SIGINT', shutdown)
  process.once('SIGTERM', shutdown)
} catch (err) {
  app.log.error({ err }, 'Game server startup failed')
  process.exitCode = 1
  await app.close()
}
