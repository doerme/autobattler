import { initializeContent } from '@autobattler/content'
import { loadPostgresContent } from './content-store.ts'

initializeContent(await loadPostgresContent())
