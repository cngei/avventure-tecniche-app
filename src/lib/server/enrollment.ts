import { eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { type Course } from '../domain';
import { corsi, budget, numeri } from './schema';
import type { Tx } from './db';

export async function enroll(tx: Tx, c: Course, f: FormData) {
  const n = z.coerce.number().int().min(1).max(16).parse(f.get('istanze'));
  const total = !f.has('iscritti')
    ? c.ragazzi_iscritti
    : f.get('iscritti') === ''
      ? null
      : z.coerce.number().int().nonnegative().max(100000).parse(f.get('iscritti'));
  // Serialize camp totals when different courses change at the same time.
  await tx.execute(sql`select pg_advisory_xact_lock(272027)`);
  const settings = Object.fromEntries((await tx.select().from(numeri)).map((x) => [x.chiave, x.valore]));
  const [base] = await tx.select({ sum: sql<number>`sum(coalesce(istanze_base,3))::int` }).from(corsi);
  const count = settings.istanze_base_tot || base.sum;
  const participants = settings.ragazzi_at_giorno || 1898,
    patrols = settings.pattuglie_at_giorno || 320.6;
  const daily = total == null ? participants / count : total / c.giorni / n;
  const round = (v: number) => Math.round(v * 10) / 10;
  const ragazzi = round(daily),
    adults = c.cr_in_staff ? 4 : 2;
  await tx
    .update(corsi)
    .set({
      istanze: n,
      ragazzi_iscritti: total,
      ragazzi_per_istanza: ragazzi,
      pattuglie_per_istanza: round((daily * patrols) / participants),
      jolly: n !== (c.istanze_base ?? 3),
      adulti_per_istanza: adults,
      capi_corso: n * 2,
      posti_cr_turno: c.cr_in_staff ? n * 2 : 0,
      esterni_necessari: n * Math.max(0, Math.ceil(ragazzi / (settings.rapporto_adulti || 7)) - adults),
    })
    .where(eq(corsi.codice, c.codice));
  await tx
    .update(budget)
    .set({
      per_istanza: sql`round(per_ragazzo * ${ragazzi} * ${c.giorni},2)`,
      tetto: sql`round(per_ragazzo * ${ragazzi} * ${c.giorni} * ${n},2)`,
    })
    .where(eq(budget.corso, c.codice));
  await tx.execute(sql`update numeri_campo set valore=case chiave
 when 'istanze_staff_tot' then (select sum(istanze) from corsi)
 when 'capi_corso_tot' then (select sum(capi_corso) from corsi)
 when 'posti_cr_turno' then (select sum(posti_cr_turno) from corsi)
 end, aggiornato_il=now() where chiave in ('istanze_staff_tot','capi_corso_tot','posti_cr_turno')`);
}
