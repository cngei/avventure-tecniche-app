import { error } from '@sveltejs/kit';
import { and, eq, sql, desc, inArray } from 'drizzle-orm';
import { z } from 'zod';
import { PERSO, scope, today } from '../domain';
import { config } from './config';
import { corsi, domande, profili, approvedProfile, mail, votes } from './schema';
import type { Profile } from './auth';
import { db, type Tx } from './db';

export function questions(p: Profile, codes: string[]) {
  return db
    .select({
      q: domande,
      nome: profili.nome,
      cognome: profili.cognome,
      count: sql<number>`(select count(*)::int from voti where domanda=${domande.id})`,
      voted: sql<boolean>`exists(select from voti where domanda=${domande.id} and user_id=${p.user_id})`,
    })
    .from(domande)
    .innerJoin(profili, eq(domande.autore, profili.user_id))
    .where(inArray(domande.corso, codes))
    .orderBy(desc(domande.creata_il));
}
async function notify(tx: Tx, subject: string, where: ReturnType<typeof eq> | undefined) {
  if (config().QUESTION_EMAIL !== 'true') return;
  const people = await tx
    .select({ recipient: profili.user_id })
    .from(profili)
    .where(and(approvedProfile, where));
  if (people.length) await tx.insert(mail).values(people.map((v) => ({ ...v, subject })));
}
export async function question(tx: Tx, p: Profile, action: string, f: FormData) {
  if (action === 'ask') {
    if (p.ruolo !== 'maestro' || !p.corso) error(403);
    const [c] = await tx.select().from(corsi).where(eq(corsi.codice, p.corso));
    const data = z
      .object({
        testo: z.string().trim().min(5).max(1500),
        motivo: z.string().trim().max(1500),
        entro: z.union([
          z.literal('').transform(() => null),
          z.iso
            .date()
            .min(10)
            .refine((d) => d >= today()),
        ]),
      })
      .parse(Object.fromEntries(f));
    await tx.insert(domande).values({ ...data, autore: p.user_id, corso: p.corso });
    await notify(
      tx,
      'Nuova domanda · ' + p.corso,
      and(eq(profili.ruolo, 'ambito'), eq(profili.ambito, c.ambito)),
    );
    return;
  }
  // Un testo perso non aspetta il giro delle domande: arriva subito ai Responsabili di Area.
  if (action === 'perso') {
    if (p.ruolo !== 'maestro' || !p.corso) error(403);
    const testo = z.string().trim().min(5).max(1400).parse(f.get('testo'));
    await tx.insert(domande).values({
      testo: PERSO + testo,
      motivo: '',
      autore: p.user_id,
      corso: p.corso,
      stato: 'salita',
      salita_il: new Date().toISOString(),
    });
    await notify(tx, 'Testo da ritrovare · ' + p.corso, eq(profili.keycloak_admin, true));
    return;
  }
  const id = z.uuid().parse(f.get('id'));
  const [row] = await tx
    .select({ q: domande, c: corsi })
    .from(domande)
    .innerJoin(corsi, eq(corsi.codice, domande.corso))
    .where(eq(domande.id, id))
    .for('update', { of: domande });
  if (!row || !scope(p, row.c)) error(403);
  if (row.q.stato === 'risposta') error(409, 'Un’altra persona ha già risposto a questa domanda');
  if (action === 'vote' && p.ruolo !== 'settore') {
    const removed = await tx
      .delete(votes)
      .where(and(eq(votes.domanda, id), eq(votes.user_id, p.user_id)))
      .returning();
    if (!removed.length) await tx.insert(votes).values({ domanda: id, user_id: p.user_id });
    return;
  }
  if (p.ruolo === 'ambito' && row.q.stato !== 'aperta')
    error(409, 'Questa domanda è già passata ai Responsabili di Area');
  if (p.ruolo !== 'admin' && p.ruolo !== 'ambito') error(403);
  if (action === 'escalate' && row.q.stato === 'aperta') {
    await tx
      .update(domande)
      .set({ stato: 'salita', salita_il: new Date().toISOString() })
      .where(eq(domande.id, id));
    await notify(tx, 'Domanda da esaminare · ' + row.q.corso, eq(profili.keycloak_admin, true));
  } else if (action === 'answer') {
    const risposta = z.string().trim().min(2).max(3000).parse(f.get('risposta'));
    await tx
      .update(domande)
      .set({
        stato: 'risposta',
        risposta,
        risposta_da: p.user_id,
        risposta_il: new Date().toISOString(),
      })
      .where(eq(domande.id, id));
    await notify(tx, 'Risposta alla tua domanda · ' + row.q.corso, eq(profili.user_id, row.q.autore));
  } else error(400);
}
