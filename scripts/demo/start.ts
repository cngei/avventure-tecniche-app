import { randomBytes } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import pg from 'pg';
import { createServer } from 'vite';
import { demoIssuer } from './issuer.ts';

if (process.env.DATABASE_URL !== 'postgresql://demo:demo@db:5432/at_demo')
  throw Error('Avvia la demo con docker compose -f compose.demo.yaml up --build');

const origin = 'http://127.0.0.1:5173';
const issuer = origin + '/demo';
Object.assign(process.env, {
  ORIGIN: origin,
  KEYCLOAK_ISSUER: issuer,
  KEYCLOAK_CLIENT_ID: 'at',
  KEYCLOAK_CLIENT_SECRET: 'demo',
  SESSION_SECRET: randomBytes(32).toString('hex'),
  QUESTION_EMAIL: 'false',
  DELIVERY_EMAIL: 'false',
});

const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();
try {
  await db.query(await readFile(new URL('./seed.sql', import.meta.url), 'utf8'));
} finally {
  await db.end();
}

// Le pagine aspettano che tutte le schermate siano preparate. Se il browser chiede lo stile di una schermata
// non ancora preparata, Vite gli dà il file sorgente e se lo ricorda: la pagina resta storta fino al riavvio.
let apri = () => {};
const pronta = new Promise<void>((ok) => (apri = ok));

const server = await createServer({
  server: { host: '0.0.0.0', port: 5173, strictPort: true },
  plugins: [
    {
      name: 'at27-demo',
      enforce: 'pre',
      configureServer(vite) {
        const handler = demoIssuer(issuer, origin);
        vite.middlewares.use((_req, _res, next) => void pronta.then(() => next()));
        // Keep the login cookie and the callback on the same hostname.
        vite.middlewares.use((req, res, next) => {
          if (req.headers.host !== 'localhost:5173') return next();
          res.writeHead(302, { location: origin + (req.url?.startsWith('/') ? req.url : '/') });
          res.end();
        });
        vite.middlewares.use('/demo', (req, res, next) => {
          handler(req, res).catch(next);
        });
      },
    },
  ],
});
await server.listen();
for (const cartella of ['src/lib/components', 'src/routes'])
  for (const file of await readdir(cartella))
    if (file.endsWith('.svelte')) await server.transformRequest(`/${cartella}/${file}`);
apri();
console.log(
  'Demo pronta → ' + origin + ' · Premi “Accedi con CNGEI” per scegliere un profilo di prova.',
);
