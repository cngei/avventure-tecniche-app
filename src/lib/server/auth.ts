import { createHmac, randomBytes } from 'node:crypto';
import * as oidc from 'openid-client';
import { and, eq, gt, sql } from 'drizzle-orm';
import { error, type Cookies } from '@sveltejs/kit';
import { z } from 'zod';
import { db } from './db';
import { profili, sessions } from './schema';
import { config } from './config';

export type Profile = typeof profili.$inferSelect;
export function approved(p: Profile | null) {
  if (!p?.approvato || p.revocato) error(403, 'Accesso non autorizzato');
  return p;
}
export function digest(token: string) {
  return createHmac('sha256', config().SESSION_SECRET).update(token).digest('hex');
}
export function cookie(maxAge: number) {
  return {
    path: '/',
    secure: config().ORIGIN.startsWith('https:'),
    httpOnly: true,
    sameSite: 'lax' as const,
    maxAge,
  };
}
export async function provider() {
  const c = config(),
    url = new URL(c.KEYCLOAK_ISSUER);
  return oidc.discovery(url, c.KEYCLOAK_CLIENT_ID, c.KEYCLOAK_CLIENT_SECRET, undefined, {
    execute: [
      oidc.enableNonRepudiationChecks,
      ...(url.protocol === 'http:' ? [oidc.allowInsecureRequests] : []),
    ],
  });
}
export async function identify(
  issuer: string,
  subject: string,
  claims: {
    [key: string]: unknown;
    email?: unknown;
    email_verified?: unknown;
    given_name?: unknown;
    family_name?: unknown;
  },
) {
  return db.transaction(async (tx) => {
    const [known] = await tx
      .select()
      .from(profili)
      .where(and(eq(profili.issuer, issuer), eq(profili.subject, subject)));
    if (known) return known;
    const email = z.email().safeParse(claims.email);
    if (claims.email_verified !== true || !email.success)
      error(403, 'Serve un indirizzo email verificato da CNGEI.');
    const address = email.data.trim().toLowerCase();
    const [old] = await tx
      .select()
      .from(profili)
      .where(sql`lower(trim(${profili.email}))=${address}`)
      .for('update');
    if (old) {
      if (old.issuer !== null || old.subject !== null)
        error(403, 'Profilo già collegato. Contatta i Responsabili AT.');
      const [linked] = await tx
        .update(profili)
        .set({ issuer, subject })
        .where(eq(profili.user_id, old.user_id))
        .returning();
      return linked;
    }
    const [created] = await tx
      .insert(profili)
      .values({
        issuer,
        subject,
        email: address,
        nome: typeof claims.given_name === 'string' ? claims.given_name : null,
        cognome: typeof claims.family_name === 'string' ? claims.family_name : null,
      })
      .returning();
    return created;
  });
}
export async function session(cookies: Cookies) {
  const token = cookies.get('at_session');
  if (!token) return null;
  const [row] = await db
    .select({ p: profili })
    .from(sessions)
    .innerJoin(profili, eq(sessions.user_id, profili.user_id))
    .where(
      and(
        eq(sessions.hash, digest(token)),
        gt(sessions.expires, new Date()),
        eq(profili.issuer, config().KEYCLOAK_ISSUER),
      ),
    );
  return row?.p ?? null;
}
export async function logout(cookies: Cookies) {
  const token = cookies.get('at_session');
  cookies.delete('at_session', cookie(0));
  if (token) await db.delete(sessions).where(eq(sessions.hash, digest(token)));
}
export async function login(cookies: Cookies, p: Profile) {
  await logout(cookies);
  const token = randomBytes(32).toString('hex'),
    ttl = 8 * 3600;
  await db
    .insert(sessions)
    .values({ user_id: p.user_id, hash: digest(token), expires: new Date(Date.now() + ttl * 1000) });
  cookies.set('at_session', token, cookie(ttl));
}
