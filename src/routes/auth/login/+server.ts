import { redirect } from '@sveltejs/kit';
import * as oidc from 'openid-client';
import { config } from '#lib/server/config.ts';
import { provider, cookie, digest } from '#lib/server/auth.ts';
import type { RequestHandler } from './$types';
export const GET: RequestHandler = async ({ cookies }) => {
  const client = await provider(),
    verifier = oidc.randomPKCECodeVerifier();
  cookies.set('at_oidc', verifier, cookie(600));
  redirect(
    303,
    oidc.buildAuthorizationUrl(client, {
      redirect_uri: config().ORIGIN + '/auth/callback',
      scope: 'openid profile email',
      response_type: 'code',
      state: digest('state:' + verifier),
      nonce: digest('nonce:' + verifier),
      code_challenge_method: 'S256',
      code_challenge: await oidc.calculatePKCECodeChallenge(verifier),
    }).href,
    { external: [new URL(config().KEYCLOAK_ISSUER).origin] },
  );
};
