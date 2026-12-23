-- Abstract dei corsi Erranti: decimo campo, i bisogni della pattuglia. Si aggiunge solo la spiegazione nella guida.
UPDATE documenti SET md = replace(md, $q$| Etichette | Abstract, sono stampate sulla carta del corso | Tre, scelte tra:$q$, $q$| Bisogni della pattuglia, solo per i corsi Erranti | Abstract, nel catalogo la pattuglia ne sceglie fino a due | Da tre a cinque bisogni veri della vita al campo su cui il corso sa dare una mano, al massimo 60 caratteri ciascuno. Scrivi solo quello che il corso può fare davvero: per la pattuglia è una promessa | «Accendere il fuoco quando piove», «Consumare meno legna», «Organizzare i turni del fuoco» |
| Etichette | Abstract, sono stampate sulla carta del corso | Tre, scelte tra:$q$) WHERE slug = 'guida-scheda';
--> statement-breakpoint
-- Il catalogo legge l'ultimo testo approvato: riaprire un abstract non lo fa sparire.
ALTER TABLE schede ADD COLUMN pubblicata jsonb;
--> statement-breakpoint
UPDATE schede SET pubblicata = dati WHERE stato = 'approvata';
