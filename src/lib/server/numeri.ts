import { eq, sql } from 'drizzle-orm';
import { error } from '@sveltejs/kit';
import { z } from 'zod';
import { INPUTS, derive, textValues, type InputKey } from '../numeri';
import { consegne, corsi, numeri, numeri_storico } from './schema';
import { baseCount, distribute, settingsMap, totals } from './enrollment';
import type { Tx } from './db';
import type { Profile } from './auth';

// Solo l'amministratore cambia i numeri di partenza. Tutto il resto viene ricalcolato qui, nella stessa transazione.
export async function saveNumbers(tx: Tx, p: Profile, f: FormData) {
  if (p.ruolo !== 'admin') error(403, 'Solo gli amministratori cambiano i numeri del campo.');
  await tx.execute(sql`select pg_advisory_xact_lock(272027)`);
  const before = await settingsMap(tx);
  const next = { ...before } as Record<string, number | null>;
  const changed: InputKey[] = [];
  for (const i of INPUTS) {
    const v = z.coerce.number().int().min(i.min).max(i.max).parse(f.get(i.key));
    if (before[i.key] !== v) changed.push(i.key);
    next[i.key] = v;
  }
  const all = await tx.select().from(corsi);
  const contesti = new Set(all.map((c) => c.ambito)).size || 1;
  const derived = derive(next as Record<InputKey, number>, contesti);
  Object.assign(next, derived);
  const stamp = new Date().toLocaleDateString('it-IT', { timeZone: 'Europe/Rome' });
  for (const [chiave, valore] of Object.entries(next)) {
    if (valore === before[chiave] || !(chiave in derived || changed.includes(chiave as InputKey)))
      continue;
    await tx
      .update(numeri)
      .set({
        valore,
        aggiornato_il: sql`now()`,
        ...(changed.includes(chiave as InputKey)
          ? { nota: 'Aggiornato dall’amministratore il ' + stamp }
          : {}),
      })
      .where(eq(numeri.chiave, chiave));
  }
  await tx
    .update(numeri)
    .set({ etichetta: 'Numeri aggiornati dall’amministratore il ' + stamp, aggiornato_il: sql`now()` })
    .where(eq(numeri.chiave, 'fonte'));
  const frozen = new Set(
    (await tx.select({ c: consegne.corso }).from(consegne).where(eq(consegne.tipo, 'congelato'))).map(
      (x) => x.c,
    ),
  );
  // istanze_base_tot segue i corsi, non si digita.
  const count = await baseCount(tx, { ...next, istanze_base_tot: null });
  await tx.update(numeri).set({ valore: count }).where(eq(numeri.chiave, 'istanze_base_tot'));
  next.istanze_base_tot = count;
  let updated = 0;
  for (const c of all) {
    if (frozen.has(c.codice)) continue;
    await distribute(tx, c, c.istanze, c.ragazzi_iscritti, next, count);
    updated++;
  }
  await totals(tx);
  const keys = [...changed, ...Object.keys(derived)];
  await tx.insert(numeri_storico).values({
    autore: p.user_id,
    prima: Object.fromEntries(keys.map((k) => [k, before[k] ?? null])),
    dopo: Object.fromEntries(keys.map((k) => [k, next[k] ?? null])),
    corsi_aggiornati: updated,
    corsi_congelati: frozen.size,
  });
}

// Segnaposto per i testi: numeri correnti dal database.
export async function textVars(db: Pick<Tx, 'select'>) {
  const rows = await db.select().from(numeri);
  const f = Object.fromEntries(rows.map((x) => [x.chiave, x.valore]));
  const updated = rows
    .filter((x) => INPUTS.some((i) => i.key === x.chiave))
    .map((x) => x.aggiornato_il)
    .sort()
    .at(-1);
  const when = (updated ? new Date(updated) : new Date()).toLocaleDateString('it-IT', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Europe/Rome',
  });
  return textValues(f, await db.select().from(corsi), when);
}
