import { access, constants } from 'node:fs/promises';
import { config } from '#lib/server/config.ts';
import { pool } from '#lib/server/db.ts';
export async function GET() {
  try {
    await access(config().STORAGE_PATH, constants.W_OK | constants.R_OK);
    await pool.query('select hash from sessions limit 0');
    return new Response('ok');
  } catch {
    return new Response('unavailable', { status: 503 });
  }
}
