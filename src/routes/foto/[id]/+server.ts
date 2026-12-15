import { and, eq } from 'drizzle-orm';
import { error } from '@sveltejs/kit';
import { z } from 'zod';
import { approved } from '#lib/server/auth.ts';
import { db } from '#lib/server/db.ts';
import { equipaggio, profili, approvedProfile } from '#lib/server/schema.ts';
import { readPhoto } from '#lib/server/storage.ts';
import type { RequestHandler } from './$types';
export const GET: RequestHandler = async ({ params, locals }) => {
  approved(locals.profile);
  if (!z.uuid().safeParse(params.id).success) error(404);
  const [row] = await db
    .select({ key: equipaggio.foto_path })
    .from(equipaggio)
    .innerJoin(profili, eq(profili.user_id, equipaggio.user_id))
    .where(and(approvedProfile, eq(profili.user_id, params.id)));
  if (!row?.key) error(404);
  return new Response(new Uint8Array(await readPhoto(row.key)), {
    headers: { 'content-type': 'image/jpeg' },
  });
};
