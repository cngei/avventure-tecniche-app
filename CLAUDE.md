# Avventure Tecniche · CN27

## Provare le modifiche in locale

- Per avviare l’app usa Docker Desktop e `docker compose -f compose.demo.yaml up --build -d` dalla cartella del progetto. Non serve installare Node sul computer.
- Attendi che `http://127.0.0.1:5173/health/ready` risponda `ok`. Se non parte controlla `docker compose -f compose.demo.yaml logs --tail 40`.
- Dai all’utente il link [Scegli un profilo](http://127.0.0.1:5173/auth/login). Suggerisci **Maestro · ER1** per modificare un corso o **Amministratore** per la gestione. Per cambiare profilo usa **Esci** e poi **Accedi con CNGEI**.
- La demo ha un database PostgreSQL separato con dati fittizi. Usa solo questo ambiente per le prove. Non servono credenziali, file `.env`, Supabase o Keycloak.
- Modifica i file locali in `src/`. Vite ricarica l’app automaticamente. Se cambi le dipendenze, ripeti il comando di avvio con `--build`.
- Per fermare la demo usa `docker compose -f compose.demo.yaml stop`. Conserva i volumi con il lavoro dell’utente.

## Struttura

Le schermate Svelte sono in `src/lib/components/`, la pagina principale in `src/routes/+page.svelte` e i colori CN27 in `src/routes/ui.css`. I controlli sui permessi sono in `src/lib/server/`. Il selettore dei profili di prova vive in `scripts/demo/` ed è escluso dall’immagine di produzione.
