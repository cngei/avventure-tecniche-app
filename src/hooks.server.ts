import type { Handle, HandleServerError } from '@sveltejs/kit/hooks';
import { session } from '#lib/server/auth.ts';
import { config } from '#lib/server/config.ts';

export const handle: Handle = async ({ event, resolve }) => {
  if (!event.url.pathname.startsWith('/health/')) {
    config();
    event.locals.profile = await session(event.cookies);
  }
  const response = await resolve(event);
  // Il catalogo pubblico è l'unica risposta che si può conservare: lo legge tutto il campo.
  if (event.route.id !== '/catalogo-pubblico' || !response.ok)
    response.headers.set('cache-control', 'private, no-store');
  response.headers.set('x-content-type-options', 'nosniff');
  response.headers.set('x-frame-options', 'DENY');
  response.headers.set('referrer-policy', 'same-origin');
  return response;
};
export const handleError: HandleServerError = ({ event, error, kind }) => {
  if (kind !== 'unknown') return;
  console.error('Request failed', event.route.id, error instanceof Error ? error.name : 'Error');
  return { message: 'Operazione non riuscita. Riprova più tardi.' };
};
