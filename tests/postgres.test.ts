import { expect, test, afterAll } from 'vitest';
import { db, pool } from '../src/lib/server/db';
import { identify } from '../src/lib/server/auth';
import { profili, corsi } from '../src/lib/server/schema';
import { eq } from 'drizzle-orm';
import { updateProfile } from '../src/lib/server/profiles';
import { changeCourse } from '../src/lib/server/course';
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
