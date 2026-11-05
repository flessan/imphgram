// tests/helpers/db.js
//
// Applies the real migrations from prisma/migrations to an in-process
// PostgreSQL (PGlite). The production Prisma client is pinned to Prisma 5 and
// the PGlite driver adapters require Prisma 6+, so the API tests use a small
// in-memory Prisma double (see prismaMock.js) while *schema* correctness is
// verified here against genuine SQL.
import fs from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';

export const MIGRATIONS_DIR = path.resolve(process.cwd(), 'prisma/migrations');

export function migrationNames() {
  return fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((entry) => !entry.endsWith('.toml'))
    .sort();
}

export async function createSchemaDatabase() {
  const db = new PGlite();
  const applied = [];

  for (const dir of migrationNames()) {
    const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, dir, 'migration.sql'), 'utf8');
    await db.exec(sql);
    applied.push(dir);
  }

  return {
    db,
    applied,
    close: () => db.close(),
    rowCount: async (table) => {
      const result = await db.query(`SELECT COUNT(*)::int AS count FROM "${table}"`);
      return result.rows[0].count;
    },
    columns: async (table) => {
      const result = await db.query(
        `SELECT column_name, is_nullable, data_type
           FROM information_schema.columns
          WHERE table_name = $1
          ORDER BY ordinal_position`,
        [table],
      );
      return result.rows;
    },
    indexes: async (table) => {
      const result = await db.query(
        `SELECT indexname FROM pg_indexes WHERE tablename = $1 ORDER BY indexname`,
        [table],
      );
      return result.rows.map((row) => row.indexname);
    },
    enumValues: async (typeName) => {
      const result = await db.query(
        `SELECT e.enumlabel AS label
           FROM pg_enum e
           JOIN pg_type t ON t.oid = e.enumtypid
          WHERE t.typname = $1
          ORDER BY e.enumsortorder`,
        [typeName],
      );
      return result.rows.map((row) => row.label);
    },
  };
}

export function uniqueSuffix() {
  return Math.random().toString(36).slice(2, 10);
}

export default { createSchemaDatabase, migrationNames, uniqueSuffix };
