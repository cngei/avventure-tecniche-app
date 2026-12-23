import { and, or, eq, sql } from 'drizzle-orm';
import { error } from '@sveltejs/kit';
import { delivered, nextStage, stages, missing, type Course, type Delivery } from '../domain';
import type { Profile } from './auth';
import type { Tx } from './db';
import { consegne, materiali, momenti, quadro, schede, profili, approvedProfile, mail } from './schema';
import { config } from './config';
import { z } from 'zod';

async function notify(tx: Tx, c: Course, key: string, outcome?: string) {
  if (config().DELIVERY_EMAIL !== 'true') return;
  const name = stages.find((s) => s.key === key)?.label;
  const recipients = await tx
    .select({ recipient: profili.user_id })
    .from(profili)
    .where(
      and(
        approvedProfile,
        outcome
          ? and(eq(profili.ruolo, 'maestro'), eq(profili.corso, c.codice))
          : or(
              eq(profili.keycloak_admin, true),
              and(eq(profili.ruolo, 'ambito'), eq(profili.ambito, c.ambito)),
            ),
      ),
    );
  if (recipients.length)
    await tx.insert(mail).values(
      recipients.map((r) => ({
        ...r,
        subject: [c.codice, name, outcome ?? (key === 'odp' ? 'Prova svolta' : 'Nuova consegna')].join(
          ' · ',
        ),
        destination: outcome ? 'passaporto' : 'cruscotto',
      })),
    );
}

// The caller has checked scope and holds the course lock for this transaction.
export async function submit(tx: Tx, p: Profile, c: Course, rows: Delivery[], key: string) {
  if (nextStage(rows)?.key !== key) error(409, 'Questa consegna non è disponibile');
  if (key !== 'abstract') {
    const agenda = await tx.select().from(momenti).where(eq(momenti.corso, c.codice));
    const items = await tx.select().from(materiali).where(eq(materiali.corso, c.codice));
    const [plan] = await tx.select().from(quadro).where(eq(quadro.corso, c.codice));
    const needs = missing(key, rows, agenda, items, plan);
    if (needs.length) error(400, 'Manca ancora ' + needs.join(', '));
  }
  const old = rows.find((r) => r.tipo === key);
  const data = {
    corso: c.codice,
    tipo: key,
    stato: key === 'odp' ? 'ok' : 'consegnata',
    consegnata_il: new Date().toISOString(),
    consegnata_da: p.user_id,
    giri: (old?.giri ?? 0) + 1,
    nota: null,
    esito_da: null,
    esito_il: null,
    reminder_sent: false,
  };
  if (old) await tx.update(consegne).set(data).where(eq(consegne.id, old.id));
  else await tx.insert(consegne).values(data);
  await notify(tx, c, key);
}
export async function review(tx: Tx, p: Profile, c: Course, rows: Delivery[], f: FormData) {
  if (p.ruolo !== 'admin' && p.ruolo !== 'ambito') error(403);
  const row = rows.find((r) => r.id === f.get('id'));
  const action = z.enum(['ok', 'revisione', 'riapri']).parse(f.get('esito'));
  if (action === 'riapri' && p.ruolo !== 'admin') error(403);
  if (
    !row ||
    row.tipo === 'odp' ||
    row.giri !== Number(f.get('giri')) ||
    row.stato !== (action === 'riapri' ? 'ok' : 'consegnata')
  )
    error(409, 'Questa consegna è già cambiata');
  if (action !== 'ok' && row.tipo !== 'congelato' && delivered(rows, 'congelato'))
    error(409, 'Riapri prima il corso congelato');
  const nota = z
    .string()
    .trim()
    .max(3000)
    .parse(f.get('nota') ?? '');
  if (action !== 'ok' && !nota) error(400, 'Indica cosa va rivisto');
  const stato = action === 'ok' ? 'ok' : 'revisione';
  await tx
    .update(consegne)
    .set({ stato, nota, esito_da: p.user_id, esito_il: new Date().toISOString() })
    .where(eq(consegne.id, row.id));
  if (row.tipo === 'abstract')
    await tx
      .update(schede)
      .set(
        stato === 'ok' ? { stato: 'approvata', pubblicata: sql`${schede.dati}` } : { stato: 'in_corso' },
      )
      .where(eq(schede.corso, c.codice));
  await notify(tx, c, row.tipo, stato === 'ok' ? 'Approvazione' : 'Revisione richiesta');
}
