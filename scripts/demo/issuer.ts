// Only mounted by the local demo and the Playwright fixture. Roles live in PostgreSQL.
import { createHash, generateKeyPairSync, randomBytes, sign } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';

const accounts = {
  maestro: 'Maestro · ER1',
  ambito: 'Responsabile · Erranti',
  settore: 'Settore',
  admin: 'Amministratore',
  pending: 'Nuovo utente',
};

const picker = `<!doctype html>
<html lang="it"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Accesso di prova · Avventure Tecniche</title>
<style>
  body{margin:0;background:#fef2e9;color:#095738;font:1rem/1.5 system-ui}
  main{max-width:24rem;margin:6vh auto;padding:1.5rem}
  strong{letter-spacing:.1em;text-transform:uppercase;font-size:.8rem}
  h1{margin:.5rem 0;line-height:1.1}
  button{width:100%;margin:.3rem 0;padding:.8rem 1rem;border:0;border-radius:1rem;
    font:inherit;font-weight:bold;cursor:pointer;background:#006d4f;color:white;text-align:left}
  button:hover,button:focus-visible{background:#095738;outline:3px solid #00b176}
</style>
<main><strong>CN27 · Demo locale</strong>
<h1>Con chi vuoi entrare?</h1>
<p>Scegli un profilo di prova. Non serve un account CNGEI.</p>
<form method="post">${Object.entries(accounts)
  .map(([id, label]) => `<button name="user" value="${id}">${label}</button>`)
  .join('')}</form>
<p>Per cambiare profilo, esci e accedi di nuovo. Usa solo dati di prova.</p></main></html>`;

const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');
async function form(req: IncomingMessage) {
  let body = '';
  for await (const chunk of req) {
    body += chunk;
    if (body.length > 4096) return new URLSearchParams();
  }
  return new URLSearchParams(body);
}

export function demoIssuer(
  issuer: string,
  origin: string,
  isAdmin = (user: string): boolean => user === 'admin',
) {
  const tokens = new Map<string, { user: string; expires: number }>();
  const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const codes = new Map<string, { user: string; nonce: string; challenge: string; expires: number }>();
  const callback = origin + '/auth/callback';
  return async (req: IncomingMessage, res: ServerResponse) => {
    const { pathname, searchParams: params } = new URL(req.url!, origin);
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Type', 'application/json');
    function reject(status = 400) {
      res.writeHead(status);
      res.end('{}');
    }
    if (pathname === '/.well-known/openid-configuration') {
      res.end(
        JSON.stringify({
          issuer,
          authorization_endpoint: issuer + '/authorize',
          token_endpoint: issuer + '/token',
          introspection_endpoint: issuer + '/introspect',
          jwks_uri: issuer + '/keys',
          end_session_endpoint: issuer + '/logout',
          id_token_signing_alg_values_supported: ['RS256'],
        }),
      );
      return;
    }
    if (pathname === '/keys') {
      res.end(
        JSON.stringify({
          keys: [{ ...publicKey.export({ format: 'jwk' }), kid: 'local', alg: 'RS256', use: 'sig' }],
        }),
      );
      return;
    }
    if (pathname === '/logout') {
      res.writeHead(303, { location: origin + '/' });
      res.end();
      return;
    }
    if (pathname === '/authorize') {
      const state = params.get('state'),
        nonce = params.get('nonce'),
        challenge = params.get('code_challenge');
      if (
        params.get('client_id') !== 'at' ||
        params.get('redirect_uri') !== callback ||
        params.get('code_challenge_method') !== 'S256' ||
        !state ||
        !nonce ||
        !challenge
      )
        return reject();
      if (req.method === 'GET') {
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.setHeader('X-Frame-Options', 'DENY');
        res.end(picker);
        return;
      }
      if (req.method !== 'POST' || req.headers.origin !== new URL(issuer).origin) return reject();
      const user = (await form(req)).get('user');
      if (!user || !Object.hasOwn(accounts, user)) return reject();
      for (const [key, entry] of codes) if (entry.expires <= Date.now()) codes.delete(key);
      const code = randomBytes(32).toString('base64url');
      codes.set(code, { user, nonce, challenge, expires: Date.now() + 60_000 });
      const redirect = new URL(callback);
      redirect.searchParams.set('code', code);
      redirect.searchParams.set('state', state);
      res.writeHead(303, { location: redirect.href });
      res.end();
      return;
    }
    if (pathname === '/token' && req.method === 'POST') {
      const body = await form(req);
      const code = body.get('code') ?? '',
        verifier = body.get('code_verifier');
      const grant = codes.get(code);
      codes.delete(code);
      if (
        !grant ||
        grant.expires <= Date.now() ||
        body.get('redirect_uri') !== callback ||
        !verifier ||
        createHash('sha256').update(verifier).digest('base64url') !== grant.challenge
      )
        return reject();
      const now = Math.floor(Date.now() / 1000);
      const jwt =
        encode({ alg: 'RS256', kid: 'local' }) +
        '.' +
        encode({
          iss: issuer,
          sub: grant.user,
          aud: 'at',
          iat: now,
          exp: now + 600,
          nonce: grant.nonce,
          email: grant.user + '@example.org',
          email_verified: true,
        });
      const token = jwt + '.' + sign('RSA-SHA256', Buffer.from(jwt), privateKey).toString('base64url');
      const access_token = randomBytes(32).toString('base64url');
      for (const [key, item] of tokens) if (item.expires <= Date.now()) tokens.delete(key);
      tokens.set(access_token, { user: grant.user, expires: Date.now() + 60_000 });
      res.end(JSON.stringify({ token_type: 'Bearer', access_token, id_token: token }));
      return;
    }
    if (pathname === '/introspect' && req.method === 'POST') {
      const item = tokens.get((await form(req)).get('token') ?? '');
      if (!item || item.expires <= Date.now()) {
        res.end(JSON.stringify({ active: false }));
        return;
      }
      res.end(
        JSON.stringify({
          active: true,
          iss: issuer,
          sub: item.user,
          client_id: 'at',
          realm_access: { roles: isAdmin(item.user) ? ['ADMIN_AT27'] : [] },
        }),
      );
      return;
    }
    reject(404);
  };
}
