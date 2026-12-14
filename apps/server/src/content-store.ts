import { CONTENT_VERSION, parseContent } from '@autobattler/content'
import type { ContentCatalog } from '@autobattler/content'
import pg from 'pg'

// Accept the previous crew health wording in catalogs imported under the same version.
const normalizedPayload = "replace(payload::text, '耐久', '生命值')::jsonb"

async function withContentDatabase<T>(query: (client: pg.Client) => Promise<T>): Promise<T> {
  const connectionString = process.env.DATABASE_URL
  if (!connectionString) throw new Error('Set DATABASE_URL to the PostgreSQL database containing the game content')
  const client = new pg.Client({ connectionString, connectionTimeoutMillis: 5_000, statement_timeout: 15_000 })
  try {
    await client.connect()
    return await query(client)
  } finally {
    await client.end()
  }
}

export async function loadPostgresContent(): Promise<ContentCatalog> {
  const missing = `Game content ${CONTENT_VERSION} has not been imported. Run pnpm content:migrate.`
  return withContentDatabase(async client => {
    try {
      const { rows } = await client.query<{ payload: unknown }>(
        `SELECT ${normalizedPayload} AS payload FROM autobattler_content WHERE version = $1`, [CONTENT_VERSION],
      )
      if (!rows.length) throw new Error(missing)
      return parseContent(rows[0].payload)
    } catch (error) {
      if (error instanceof pg.DatabaseError && error.code === '42P01') throw new Error(missing, { cause: error })
      throw error
    }
  })
}

export async function importPostgresContent(content: ContentCatalog): Promise<void> {
  await withContentDatabase(async client => {
    await client.query('BEGIN')
    try {
      await client.query("SELECT pg_advisory_xact_lock(hashtext('autobattler_content'))")
      await client.query(`
        CREATE TABLE IF NOT EXISTS autobattler_content (
          version text PRIMARY KEY,
          payload jsonb NOT NULL CHECK ((payload ->> 'version') IS NOT DISTINCT FROM version)
        )
      `)
      const values = [content.version, JSON.stringify(content)]
      await client.query(`
        INSERT INTO autobattler_content (version, payload) VALUES ($1, $2::jsonb)
        ON CONFLICT (version) DO NOTHING
      `, values)
      const { rows } = await client.query<{ matches: boolean }>(
        `SELECT ${normalizedPayload} = $2::jsonb AS matches FROM autobattler_content WHERE version = $1`, values,
      )
      if (!rows[0]?.matches) throw new Error(`Database already contains different data for content version ${content.version}`)
      await client.query('COMMIT')
    } catch (error) {
      await client.query('ROLLBACK')
      throw error
    }
  })
}
