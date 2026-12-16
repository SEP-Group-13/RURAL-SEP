import { Pool } from 'pg'
import { setTimeout } from 'node:timers/promises'
import env from '@/utils/env.js'

// Each process connects to exactly one database. All external connections start read-only.
export const database = new Pool({
  host: env.PGHOST,
  port: Number(env.PGPORT),
  database: env.PGDATABASE,
  user: env.PGUSER,
  password: env.PGPASSWORD,
  connectionTimeoutMillis: 5000,
  statement_timeout: 5000,
  options: env.DATA_SOURCE_MODE === 'external'
    ? '-c default_transaction_read_only=on -c search_path=pg_catalog'
    : undefined,
})

// pg reports failures on idle connections separately from rejected queries.
database.on('error', (err) => console.error('Idle database connection failed', err))

// Verify database access before accepting requests and retry if it is unavailable.
export async function waitForDatabaseConnection(): Promise<void> {
  while (true) {
    try {
      await database.query('SELECT 1')
      return
    } catch (err) {
      console.error('Database unavailable; retrying in 2 seconds', err)
      await setTimeout(2000)
    }
  }
}

export async function checkApplicationRole(): Promise<void> {
  // Catch bootstrap credentials before listening. The grants themselves are managed by the DBA.
  const { rows } = await database.query<{ elevated: boolean }>(`
    SELECT rolsuper OR rolcreatedb OR rolcreaterole OR rolreplication OR rolbypassrls
      OR has_database_privilege(current_user, current_database(), 'CREATE') AS elevated
    FROM pg_catalog.pg_roles
    WHERE rolname = current_user
  `)
  if (rows[0]?.elevated !== false) {
    throw new Error('PGUSER must be a restricted application role')
  }

  if (env.DATA_SOURCE_MODE === 'external') {
    // Fail closed on effective grants, including privileges inherited through other roles.
    const { rows } = await database.query<{ writable: boolean }>(`
      SELECT EXISTS (
        SELECT FROM pg_catalog.pg_namespace AS ns
        LEFT JOIN pg_catalog.pg_class AS rel ON rel.relnamespace = ns.oid
        WHERE ns.nspname !~ '^pg_' AND ns.nspname <> 'information_schema'
          AND (
            has_schema_privilege(ns.oid, 'CREATE')
            OR (rel.relkind IN ('r', 'p', 'v', 'm', 'f')
                AND (has_table_privilege(rel.oid, 'INSERT, UPDATE, DELETE, TRUNCATE, TRIGGER')
                     OR has_any_column_privilege(rel.oid, 'INSERT, UPDATE')))
            OR (rel.relkind = 'S' AND has_sequence_privilege(rel.oid, 'USAGE, UPDATE'))
          )
      ) AS writable
    `)
    if (rows[0]?.writable !== false) {
      throw new Error('External PGUSER must have read-only database grants')
    }
  }
}
