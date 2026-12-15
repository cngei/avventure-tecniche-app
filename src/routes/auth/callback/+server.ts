import { redirect, error } from '@sveltejs/kit';
import { authorizationCodeGrant } from 'openid-client';
import { config } from '#lib/server/config.ts';
import { provider, cookie, digest, identify, login } from '#lib/server/auth.ts';
import type { RequestHandler } from './$types';
export const GET: RequestHandler = async ({ url, cookies }) => {
  const verifier = cookies.get('at_oidc');
  cookies.delete('at_oidc', cookie(0));
  if (!verifier || url.searchParams.get('state') !== digest('state:' + verifier))
    error(400, 'Richiesta scaduta o non valida.');
  const client = await provider();
  const callback = new URL('/auth/callback' + url.search, config().ORIGIN);
  const tokens = await authorizationCodeGrant(client, callback, {
    expectedState: digest('state:' + verifier),
    expectedNonce: digest('nonce:' + verifier),
    pkceCodeVerifier: verifier,
  }).catch(() => error(401, 'Accesso CNGEI non riuscito.'));
  const claims = tokens.claims();
  if (!claims?.sub || claims.iss !== config().KEYCLOAK_ISSUER) error(401, 'Identità non valida');
  const p = await identify(claims.iss, claims.sub, claims);
  await login(cookies, p);
  redirect(303, '/');
};
