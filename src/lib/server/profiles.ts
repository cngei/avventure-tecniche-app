import { eq, and, sql } from 'drizzle-orm';
import { error } from '@sveltejs/kit';
import { z } from 'zod';
import type { Tx } from './db';
import type { Profile } from './auth';
import { profili, corsi, sessions } from './schema';

const required = z.string().trim().min(1).max(150);
export async function updateProfile(tx: Tx, p: Profile, f: FormData) {
  const fields = z
    .object({ nome: required, cognome: required, sezione: required, telefono: required.min(6) })
    .parse(Object.fromEntries(f));
  const course = f.get('assignment');
  // Un corso preso da un altro non si può più scegliere, e il browser non lo invia: non è una richiesta di ruolo.
  if (!p.approvato && !p.revocato && course === null)
    error(409, 'Corso già assegnato: scegline un altro.');
  const assignment =
    course && !p.approvato && !p.revocato ? await role(tx, 'maestro', null, course) : {};
  await tx
    .update(profili)
    .set({ ...fields, ...assignment })
    .where(eq(profili.user_id, p.user_id));
}
async function role(tx: Tx, value: unknown, area: unknown, course: unknown) {
  const ruolo = z.enum(['maestro', 'ambito', 'settore']).parse(value);
  const corso = ruolo === 'maestro' ? required.parse(course) : null;
  const ambito = ruolo === 'ambito' ? required.parse(area) : null;
  if (corso || ambito) {
    const [row] = await tx
      .select()
      .from(corsi)
      .where(corso ? eq(corsi.codice, corso) : eq(corsi.ambito, ambito!))
      .limit(1);
    if (!row) error(400, 'Corso o contesto non valido');
  }
  return {
    approvato: true,
    revocato: false,
    approvato_il: new Date().toISOString(),
    ruolo,
    corso,
    ambito,
  };
}
// Il titolo è il nome del ruolo che gli altri leggono in rubrica; lo decide un admin.
export async function setTitle(tx: Tx, p: Profile, f: FormData) {
  if (!p.approvato || p.ruolo !== 'admin') error(403);
  const id = z.uuid().parse(f.get('id'));
  const titolo = z
    .string()
    .trim()
    .max(60)
    .parse(f.get('titolo') ?? '');
  await tx
    .update(profili)
    .set({ titolo: titolo || null })
    .where(eq(profili.user_id, id));
}
export async function manage(tx: Tx, p: Profile, f: FormData) {
  const id = z.uuid().parse(f.get('id'));
  if (!p.approvato || p.ruolo !== 'admin' || p.user_id === id) error(403);
  const revoke = f.get('decision') === 'revoke';
  const fields = revoke
    ? { approvato: false, approvato_il: null, revocato: true, ruolo: null, ambito: null, corso: null }
    : await role(tx, f.get('role'), f.get('area'), f.get('course'));
  const rows = await tx
    .update(profili)
    .set(fields)
    .where(
      and(eq(profili.user_id, id), eq(profili.approvato, revoke), eq(profili.keycloak_admin, false)),
    )
    .returning({ id: profili.user_id });
  if (!rows.length) error(409, 'Profilo già modificato');
  await tx.delete(sessions).where(eq(sessions.user_id, id));
}
export const taken = sql<boolean>`exists(select 1 from profili p where p.approvato and p.ruolo='maestro' and p.corso=${corsi.codice})`;
