import { createVoyageCatalog } from '@autobattler/content/voyage-cards'
import { importPostgresContent } from './content-store.ts'

const content = createVoyageCatalog()
await importPostgresContent(content)
console.log('PostgreSQL content ' + content.version + ': ' + content.recruits.length + ' crew, ' +
  content.heroes.length + ' captains, ' + content.buddies.length + ' partners, ' +
  content.tokens.length + ' dispatch and equipment cards, ' + content.spells.length + ' tactics.')
