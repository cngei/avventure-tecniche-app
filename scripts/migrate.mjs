import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import pg from 'pg';
if (!process.env.DATABASE_URL) throw Error('DATABASE_URL required');
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
try {
  await client.query("select pg_advisory_lock(hashtext('at-migrate'))");
  await migrate(drizzle(client), { migrationsFolder: 'drizzle' });
} finally {
  await client.end();
}
