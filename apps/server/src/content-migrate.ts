import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { CONTENT_VERSION, parseContent } from '@autobattler/content'
import { importPostgresContent } from './content-store.ts'

const legacyRevision = '8819cf3fa0975e89f140d6961980c73555887103'
const args = process.argv.slice(2)
if (args.length && (args.length !== 2 || args[0] !== '--from-directory')) {
  throw new Error('Usage: pnpm content:migrate [--from-directory <legacy-content-src>]')
}
const directory = args[1]
const root = fileURLToPath(new URL('../../../', import.meta.url))

function loadLegacyFile(file: string) {
  const data = directory
    ? readFileSync(join(directory, file), 'utf8')
    : execFileSync('git', ['show', `${legacyRevision}:packages/content/src/${file}`], { cwd: root, encoding: 'utf8' })
  return JSON.parse(data)
}

const content = parseContent({
  ...loadLegacyFile('season3-non-shop.json'),
  version: CONTENT_VERSION,
  recruits: loadLegacyFile('season3-recruits.json'),
  heroes: loadLegacyFile('season3-heroes.json'),
})
await importPostgresContent(content)
console.log(`PostgreSQL content ${content.version}: ${content.heroes.length} heroes, ${content.recruits.length} recruits, ${content.buddies.length} buddies, ${content.tokens.length} tokens and attachments, ${content.spells.length} spells.`)
