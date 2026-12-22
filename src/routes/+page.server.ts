import { error, fail, isHttpError } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { ZodError } from 'zod';
import { db } from '#lib/server/db.ts';
import { profili } from '#lib/server/schema.ts';
import { approved, effectiveProfile } from '#lib/server/auth.ts';
import { dashboard, publicProfile, available } from '#lib/server/dashboard.ts';
import { changeCourse } from '#lib/server/course.ts';
import { manage, setTitle, updateProfile } from '#lib/server/profiles.ts';
import { saveBio, removePhoto } from '#lib/server/storage.ts';
import { question } from '#lib/server/questions.ts';
import { saveNumbers } from '#lib/server/numeri.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
  const p = locals.profile;
  if (!p) return { app: null, pending: null };
  if (!p.approvato)
    return { app: null, pending: { p: publicProfile(p), courses: p.revocato ? [] : await available() } };
  return { app: await dashboard(p, url), pending: null };
};
export const actions = {
  default: async ({ locals, request }) => {
    const id = locals.profile?.user_id;
    if (!id) error(401, 'Sessione scaduta');
    const f = await request.formData(),
      action = String(f.getAll('action').at(-1));
    try {
      const removed = await db.transaction(async (tx) => {
        const [stored] = await tx.select().from(profili).where(eq(profili.user_id, id)).for('update');
        if (!stored || stored.keycloak_admin !== locals.profile?.keycloak_admin) error(401);
        const p = effectiveProfile(stored);
        if (action === 'profile') return updateProfile(tx, p, f);
        approved(p);
        if (action === 'manage') return manage(tx, p, f);
        if (action === 'numeri') return saveNumbers(tx, p, f);
        if (action === 'title') return setTitle(tx, p, f);
        if (action === 'bio') return saveBio(tx, p.user_id, f);
        if (['ask', 'answer', 'escalate', 'vote'].includes(action)) return question(tx, p, action, f);
        return changeCourse(tx, p, action, f);
      });
      if (removed) await removePhoto(removed);
      if (action === 'profile') {
        const [profile] = await db.select().from(profili).where(eq(profili.user_id, id));
        locals.profile =
          profile && profile.keycloak_admin === locals.profile?.keycloak_admin
            ? effectiveProfile(profile)
            : null;
      }
      return { success: true };
    } catch (e) {
      if (e instanceof ZodError)
        return fail(400, {
          message: 'Controlla i campi: ' + e.issues.map((i) => i.path.join('.')).join(', '),
        });
      if (isHttpError(e)) return fail(e.status, { message: e.body.message });
      if ((e as { cause?: { code: string } }).cause?.code === '23505')
        return fail(409, { message: 'Corso già assegnato.' });
      throw e;
    }
  },
} satisfies Actions;
