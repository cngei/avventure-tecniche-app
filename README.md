# Avventure Tecniche · CN27

The SvelteKit app in `src/` runs on Node 24 with standalone PostgreSQL, Keycloak and a persistent directory for crew photos. The container includes the application, database migrations and scheduled maintenance. Kubernetes handles HTTPS and routing for `at27.cngei.it`.

## Prova l’app sul tuo computer

Ti basta Docker Desktop avviato. La demo crea 24 corsi di esempio e un database separato. Non servono Node, file di configurazione o credenziali CNGEI.

Se usi Claude Code, apri questa cartella e scrivi **«Avvia la demo locale e dammi il link per entrare come Maestro»**.

Per avviarla da solo, apri un terminale nella cartella del progetto ed esegui

```sh
docker compose -f compose.demo.yaml up --build
```

1. Lascia aperto il terminale. Al primo avvio il download può richiedere qualche minuto.
2. Quando leggi **Demo pronta**, apri [la demo](http://127.0.0.1:5173/) e clicca **Accedi con CNGEI**. Non ti verrà chiesta una password.
3. Scegli **Maestro · ER1** per modificare un corso. Per provare altri permessi scegli **Responsabile · Erranti**, **Settore** o **Amministratore**. **Nuovo utente** mostra il primo accesso finché il profilo non viene assegnato.
4. Per cambiare profilo clicca **Esci**, poi **Accedi con CNGEI**. Per provare due ruoli insieme usa una finestra normale e una in incognito.

Usa solo dati di prova. Le modifiche a `src/` vengono caricate automaticamente. La demo non invia email. Premi **Ctrl+C** per fermarla. Al prossimo avvio ritroverai i dati e le foto salvati.

## Local setup with real Keycloak

1. Copy `.env.example` to `.env.local`. Keep the existing `.env` separate. Supply the Keycloak realm issuer, client ID and secret. Use a random session key, for example the output of `openssl rand -hex 32`.
2. Configure a confidential OIDC client in the existing CNGEI realm. Enable the standard authorization code flow and require S256 PKCE. Include the profile and email scopes with `email`, `email_verified`, `given_name` and `family_name` in the ID token. Use the exact callback `http://localhost:3000/auth/callback` and post-logout URL `http://localhost:3000/` locally. Register the corresponding staging URLs. Production uses `https://at27.cngei.it/auth/callback` and `https://at27.cngei.it/`. The issuer must match discovery exactly.
3. Run `docker compose --env-file .env.local up --build`. Compose starts PostgreSQL 17, a migration job, the app at <http://localhost:3000>, scheduled maintenance and Mailpit at <http://localhost:8025>. Database, app and mail ports bind to loopback. Compose credentials are for local use only.
4. Migration [0004](drizzle/0004_sample_catalogue.sql) adds the demo catalogue to every environment, including existing deployments. It inserts missing courses, specialties, exercises and guides without overwriting existing rows. Only newly inserted courses get a €150 budget. Demo accounts stay local. Review the sample content and configure camp settings before opening registration. Follow the [first administrator setup](#first-administrator) to grant access.

To run the app outside Docker against local PostgreSQL, run these commands with Node 24. The dev server needs the same origin registered in Keycloak.

```sh
npm ci
mkdir -p uploads
node --env-file=.env.local scripts/migrate.mjs
node --env-file=.env.local node_modules/vite/bin/vite.js dev --port 3000 --strictPort
```

## First administrator

1. In the CNGEI realm, create the **realm role** `ADMIN_AT27` and assign it to each Responsabile di Area. Do this before rolling out migration `0003_keycloak_admin`. It clears previous local admin grants and their sessions.
2. For the confidential `avventure-tecniche` client, keep the built-in `roles` scope as a default scope. If role scope mappings are restricted, include `ADMIN_AT27`. The realm roles mapper must include `realm_access.roles` in **token introspection**. See [Keycloak role mappings](https://www.keycloak.org/docs/latest/server_admin/#_role_mappings_in_the_token).
3. Sign in with a verified email. Under **La plancia → Le persone**, administrators appear as **Responsabile di Area · Keycloak**. Use Keycloak to add or remove administrators. Maestro, Responsabile di Contesto and Settore assignments remain in the app.

At each login the server introspects the access token and checks that the active token matches the verified subject, issuer and client. A missing role grants no admin permissions. If introspection is unavailable, login fails. No Keycloak Admin API credentials are required.

Sign out and back in to pick up changes. A change invalidates the user's other sessions. Admin sessions expire after one hour, ordinary sessions after eight. A previous course or area assignment stays reserved and becomes active again when admin access ends. The directory and notification recipients use the last successful login's role until the user signs in again.

## GitHub and Kubernetes

[The image workflow](.github/workflows/image.yml) runs type checks, lint, migrations, Vitest and the production build. It uses a disposable PostgreSQL service. Playwright runs locally only. Pull requests build without publishing. Pushes to `main` and `v*` tags publish Linux amd64 and arm64 images under `ghcr.io/cngei/avventure-tecniche-app`, tagged by branch or version and `sha-<full commit SHA>`. The workflow uses the repository token with package write permission. Grant the repository write access to an existing GHCR package if necessary.

After a successful image push from the current `main` commit in `cngei/avventure-tecniche-app`, the deploy job uses the GitHub Actions secret `GITOPS_PUSH_SECRET` to push one commit to `cngei/gitops` on `master`. The token needs repository contents read and write access there. The job updates the migration, web and maintenance containers in `avventure-tecniche/deployment.yaml` and `avventure-tecniche/maintenance.yaml` to the same `sha-<full commit SHA>` tag. Pull requests, version tags and superseded builds skip the GitOps update. The cluster's GitOps controller handles reconciliation.

For the CNGEI cluster use the sibling repository’s `avventure-tecniche/README.md` and `pgsql/avventure-tecniche-db.yaml`. That configuration uses the existing CloudNativePG cluster, an init container for migrations, and Traefik at `at27.cngei.it`. The steps below describe the standalone examples in `deploy/` for a separate staging environment.

1. Choose a staging namespace. Provision an empty PostgreSQL database and a login with DDL rights for the migration job. Use the same database for the app and maintenance. For separate runtime credentials, grant access to application tables and sequences and point the job at the migration secret. Use verified TLS for remote services.
2. Create the Kubernetes Secret `avventure` via your secret manager using the keys in [.env.example](.env.example). Set `ORIGIN` to the public HTTPS origin **without a trailing slash**, and set `DATABASE_URL` to the cluster service URL. Provide the Keycloak client and session secrets. Keep `QUESTION_EMAIL=false` and `DELIVERY_EMAIL=false` until notification recipients have been confirmed. SMTP variables can be omitted while disabled. Never include source credentials. Configure pull credentials for private packages on the namespace's service account.
3. Replace **all** sample `:main` image references in [the migration Job](deploy/migrate.yaml) and [the workloads](deploy/app.yaml) with the same immutable digest or SHA tag. Create a fresh Job per release, wait for completion and stop the rollout if it fails. The migration runner holds an advisory lock. The app never runs migrations on startup.

```sh
job=$(kubectl create -f deploy/migrate.yaml -o name)
kubectl wait --for=condition=complete --timeout=180s "$job"
```

4. Apply the workloads and verify that the upload volume at `/data/uploads` is writable by UID 1000.

```sh
kubectl apply -f deploy/app.yaml
kubectl rollout status deployment/avventure
```

5. Route HTTPS traffic through the cluster ingress to Service `avventure` port 80. Allow a 6 MiB request body. The app serves port 3000. `/health/live` checks the process and `/health/ready` checks configuration, storage access and the sessions table. Check OIDC separately. A single replica with Recreate and a ReadWriteOnce volume keeps local uploads consistent. Size the sample 2 GiB claim to your retention needs.
6. The maintenance CronJob runs every five minutes. It expires sessions, escalates unanswered questions after five weekdays in Europe/Rome and delivers queued mail. With `QUESTION_EMAIL=true`, new questions go to the relevant context leads, escalations to admins and replies to the author. With `DELIVERY_EMAIL=true`, submissions notify the assigned context leads and admins. Maestri receive review outcomes and reopening notices. Pending reviewers get a single reminder after five calendar days. Configure `SMTP_URL` and `SMTP_FROM` on both workloads. Monitor `mail_queue` for records with five failed attempts. Allow outbound access to PostgreSQL, Keycloak and the selected SMTP service. No password or reset email is sent by this app.

## Development checks

```sh
npm run check
npm run lint
npm run build
npm test
```

To include PostgreSQL and SMTP integration tests, set `DATABASE_URL` to a disposable database named `at_test`, run `npm run migrate` and repeat `npm test`. Run `npx playwright install chromium` and `npm run e2e` against the same test database. **Playwright resets fixture tables** and starts local servers on ports 4117 and 4118. It uses a signed OIDC test issuer with PKCE, never the CNGEI realm. The test run saves sample screenshots in `test-results/`.

Edit `src/lib/server/schema.ts` and run `npm run db:generate -- --name change_name` to create subsequent migrations. Review and commit SQL and Drizzle metadata together.
