import { redirect } from '@sveltejs/kit';
import { buildEndSessionUrl } from 'openid-client';
import { config } from '#lib/server/config.ts';
import { logout, provider } from '#lib/server/auth.ts';
import type { RequestHandler } from './$types';
export const POST: RequestHandler = async ({ cookies }) => {
  await logout(cookies);
  const client = await provider().catch(() => null);
  const c = config();
  if (client?.serverMetadata().end_session_endpoint)
    redirect(
      303,
      buildEndSessionUrl(client, {
        client_id: c.KEYCLOAK_CLIENT_ID,
        post_logout_redirect_uri: c.ORIGIN + '/',
      }).href,
      { external: [new URL(config().KEYCLOAK_ISSUER).origin] },
    );
  redirect(303, '/');
};
