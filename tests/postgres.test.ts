import { readFile } from 'node:fs/promises';
import { expect, test, afterAll } from 'vitest';
import { db, pool } from '../src/lib/server/db';
import { identify } from '../src/lib/server/auth';
import { profili, corsi, schede, versioniModuli } from '../src/lib/server/schema';
import { eq } from 'drizzle-orm';
import { updateProfile } from '../src/lib/server/profiles';
import { changeCourse, readCourse } from '../src/lib/server/course';
const local = process.env.DATABASE_URL && new URL(process.env.DATABASE_URL).pathname === '/at_test';
afterAll(() => pool.end());
test.skipIf(!local)(
  'verified adoption, permanent identity, unique concurrent claim and read-only oversight',
  async () => {
    const email = 'legacy@example.org',
      issuer = 'https://test.invalid';
    const [old] = await db
      .insert(profili)
      .values({ email, approvato: true, ruolo: 'settore' })
      .returning();
    try {
      await expect(identify(issuer, 'first', { email, email_verified: false })).rejects.toMatchObject({
        status: 403,
      });
      expect(
        (await identify(issuer, 'first', { email: email.toUpperCase(), email_verified: true })).user_id,
      ).toEqual(old.user_id);
      expect((await identify(issuer, 'first', { email: 'new@example.org' })).ruolo).toBe('settore');
      await expect(identify(issuer, 'other', { email, email_verified: true })).rejects.toMatchObject({
        status: 403,
      });
      await db.insert(corsi).values({ codice: 'T1', nome: 'Test', ambito: 'Test', ordine: 1 });
      const people = await db
        .insert(profili)
        .values([
          { issuer, subject: 'a' },
          { issuer, subject: 'b' },
        ])
        .returning();
      const f = new FormData();
      for (const [key, value] of Object.entries({
        nome: 'A',
        cognome: 'B',
        sezione: 'Test',
        telefono: '123456',
        assignment: 'T1',
        corso: 'T1',
      }))
        f.set(key, value);
      const results = await Promise.allSettled(
        people.map((p) => db.transaction((tx) => updateProfile(tx, p, f))),
      );
      expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
      await expect(db.transaction((tx) => changeCourse(tx, old, 'addMoment', f))).rejects.toMatchObject({
        status: 403,
      });
    } finally {
      await db.delete(profili).where(eq(profili.issuer, issuer));
      await db.delete(profili).where(eq(profili.user_id, old.user_id));
      await db.delete(corsi).where(eq(corsi.codice, 'T1'));
    }
  },
);

test.skipIf(!local)(
  'sample catalogue is repeatable and preserves existing courses and budgets',
  async () => {
    const migration = await readFile('drizzle/0004_sample_catalogue.sql', 'utf8');
    const client = await pool.connect();
    try {
      await client.query('begin');
      for (const table of ['corsi', 'specialita', 'prove_po', 'documenti', 'budget_corso', 'profili']) {
        await client.query(
          `create temporary table ${table} (like public.${table} including all) on commit drop`,
        );
      }
      await client.query(migration);
      const counts = await client.query(`select
      (select count(*)::int from corsi) as courses,
      (select count(*)::int from budget_corso where tetto=150) as budgets,
      (select count(*)::int from specialita) as specialties,
      (select count(*)::int from prove_po) as exercises,
      (select count(*)::int from documenti) as guides,
      (select count(*)::int from profili) as users`);
      expect(counts.rows[0]).toEqual({
        courses: 24,
        budgets: 24,
        specialties: 3,
        exercises: 5,
        guides: 3,
        users: 0,
      });

      await client.query(`update corsi set nome='Edited' where codice='ER1';
      update budget_corso set tetto=250 where corso='ER1';
      update documenti set md='Edited' where slug='spunti';
      insert into corsi (codice,ambito,nome,ordine) values ('OTHER','Extra','Extra',25)`);
      await client.query(migration);
      const { rows } = await client.query(`select nome, tetto, md from corsi
      join budget_corso on corso=codice cross join documenti where codice='ER1' and slug='spunti'`);
      expect(rows).toEqual([{ nome: 'Edited', tetto: '250', md: 'Edited' }]);
      expect((await client.query('select * from budget_corso')).rowCount).toBe(24);
    } finally {
      await client.query('rollback');
      client.release();
    }
  },
);
test.skipIf(!local)('testo e versione si leggono sempre dalla stessa fotografia', async () => {
  const p = { approvato: true, revocato: false, ruolo: 'admin' } as Parameters<typeof readCourse>[0];
  await db.insert(corsi).values({ codice: 'T9', nome: 'Test', ambito: 'Test', ordine: 9 });
  let attivo = true;
  try {
    const scrive = (async () => {
      for (let i = 0; attivo; i++)
        await db.transaction(async (tx) => {
          const dati = { titolo: String(i) },
            versione = String(i);
          await tx
            .insert(schede)
            .values({ corso: 'T9', dati })
            .onConflictDoUpdate({ target: schede.corso, set: { dati } });
          await tx
            .insert(versioniModuli)
            .values({ corso: 'T9', modulo: 'sheet', versione })
            .onConflictDoUpdate({
              target: [versioniModuli.corso, versioniModuli.modulo],
              set: { versione },
            });
        });
    })();
    for (let i = 0; i < 400; i++) {
      const letto = await readCourse(p, 'T9', 'scheda');
      expect(letto.versions.sheet).toBe(letto.sheet.titolo);
    }
    attivo = false;
    await scrive;
  } finally {
    attivo = false;
    await db.delete(versioniModuli).where(eq(versioniModuli.corso, 'T9'));
    await db.delete(schede).where(eq(schede.corso, 'T9'));
    await db.delete(corsi).where(eq(corsi.codice, 'T9'));
  }
});
