import { existsSync } from 'node:fs';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Pool } from 'pg';
import { parseEnv } from '../config/env.js';

// Run as its own step (the `migrate` Compose service), not when the app starts.
const migrationsFolder = 'drizzle';
const config = parseEnv(process.env);

if (!existsSync(`${migrationsFolder}/meta/_journal.json`)) {
  console.log('No migrations found, nothing to apply.');
} else {
  const pool = new Pool({ connectionString: config.DATABASE_URL });
  try {
    await migrate(drizzle(pool), { migrationsFolder });
    console.log('Migrations applied.');
  } finally {
    await pool.end();
  }
}
