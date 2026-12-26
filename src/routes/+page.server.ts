import { error, fail, isHttpError } from '@sveltejs/kit';
import { createHash } from 'node:crypto';
import { and, eq, sql } from 'drizzle-orm';
import { z, ZodError } from 'zod';
import { db, type Tx } from '#lib/server/db.ts';
import { invii, profili } from '#lib/server/schema.ts';
import { approved, effectiveProfile, type Profile } from '#lib/server/auth.ts';
import { dashboard, publicProfile, available } from '#lib/server/dashboard.ts';
import { caricaCapi, changeCourse } from '#lib/server/course.ts';
import { manage, setTitle, updateProfile } from '#lib/server/profiles.ts';
import { saveBio, removePhoto } from '#lib/server/storage.ts';
import { question } from '#lib/server/questions.ts';
import { saveNumbers } from '#lib/server/numeri.ts';
import type { Actions, PageServerLoad } from './$types';

async function dati(p: Profile | null, url: URL) {
  if (!p) return { app: null, pending: null };
  if (!p.approvato)
    return { app: null, pending: { p: publicProfile(p), courses: p.revocato ? [] : await available() } };
  return { app: await dashboard(p, url), pending: null };
}
export const load: PageServerLoad = ({ locals, url }) => {
  // Leggere l'indirizzo dice a SvelteKit di richiedere i dati a ogni cambio di pagina, anche a chi è entrato
  // senza ruolo: scelto il corso, altrimenti il primo clic nel menu lo riporterebbe a «Benvenuto a bordo».
  void url.search;
  return dati(locals.profile, url);
};
// Lo stesso invio, ripetuto perché la risposta si era persa, si riconosce dalla ricevuta.
async function ripetuto(tx: Tx, user_id: string, f: FormData) {
  if (!f.has('invio')) return null;
  const codice = z.uuid().parse(f.get('invio'));
  const contenuto = [...f]
    .filter(([k]) => k !== 'invio' && !k.startsWith('versione_'))
    .map(([k, v]) => [k, typeof v === 'string' ? v : v.name + v.size]);
  const impronta = createHash('sha256').update(JSON.stringify(contenuto)).digest('hex');
  const nuovo = await tx
    .insert(invii)
    .values({ user_id, codice, impronta })
    .onConflictDoNothing()
    .returning();
  if (nuovo.length) return null;
  const [primo] = await tx
    .select()
    .from(invii)
    .where(and(eq(invii.user_id, user_id), eq(invii.codice, codice)));
  return { ripetuto: true, uguale: primo.impronta === impronta };
}
export const actions = {
  default: async ({ locals, request, url }) => {
    const id = locals.profile?.user_id;
    if (!id) error(401, 'Sessione scaduta');
    const f = await request.formData(),
      action = String(f.getAll('action').at(-1));
    // La pagina di Anna, rimasta aperta, non scrive nel profilo di Bruno entrato dopo nello stesso browser.
    const chi = f.get('chi');
    f.delete('chi');
    if (chi && chi !== id) return fail(401, { altro: true });
    // Un carattere invisibile incollato per sbaglio: il database lo rifiuta e il testo non si salverebbe mai.
    // Gli «a capo» arrivano come \r\n: tornano com'erano nel campo, così contano uno e i confronti tornano.
    for (const k of new Set(f.keys())) {
      const valori = f.getAll(k);
      if (!valori.some((v) => typeof v === 'string' && /[\0\r]/.test(v))) continue;
      f.delete(k);
      for (const v of valori)
        f.append(k, typeof v === 'string' ? v.replaceAll('\0', '').replace(/\r\n?/g, '\n') : v);
    }
    if (action === 'aggiorna') {
      const quando = Date.now();
      return { quando, dati: await dati(locals.profile, url) };
    }
    try {
      let gia: Awaited<ReturnType<typeof ripetuto>> = null;
      let detto: string | undefined;
      const removed = await db.transaction(async (tx) => {
        const [stored] = await tx.select().from(profili).where(eq(profili.user_id, id)).for('update');
        if (!stored || stored.keycloak_admin !== locals.profile?.keycloak_admin) error(401);
        const p = effectiveProfile(stored);
        await tx.execute(sql`select set_config('app.utente', ${id}, true)`);
        gia = await ripetuto(tx, id, f);
        if (gia) return;
        if (action === 'profile') return updateProfile(tx, p, f);
        approved(p);
        if (action === 'manage') return manage(tx, p, f);
        if (action === 'numeri') return saveNumbers(tx, p, f);
        if (action === 'elenco') return void (detto = await caricaCapi(tx, p, f));
        if (action === 'title') return setTitle(tx, p, f);
        if (action === 'bio') return saveBio(tx, p.user_id, f);
        if (['ask', 'perso', 'answer', 'escalate', 'vote'].includes(action))
          return question(tx, p, action, f);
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
      return { success: true, detto, ...(gia as { ripetuto: boolean; uguale: boolean } | null) };
    } catch (e) {
      if (e instanceof ZodError)
        return fail(400, {
          message: 'Controlla i campi: ' + e.issues.map((i) => i.path.join('.')).join(', '),
        });
      if (isHttpError(e)) return fail(e.status, { message: e.body.message, versione: e.body.versione });
      if ((e as { cause?: { code: string } }).cause?.code === '23505')
        return fail(409, { message: 'Corso già assegnato: scegline un altro.' });
      throw e;
    }
  },
} satisfies Actions;
