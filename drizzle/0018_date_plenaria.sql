-- La plenaria dei Maestri è in due date: 28 dicembre 2026 e 7 gennaio 2027.
UPDATE milestones SET titolo = 'Plenaria · prima data', data = '2026-12-28', data_fine = NULL, confermata = true, descrizione = 'La plenaria è in due date: 28 dicembre e 7 gennaio. Basta partecipare a una delle due. Allineamento su requisiti, numeri, ruoli e linguaggio. Si presentano la cornice comune e l''app. Si assegnano i corsi e si distribuiscono i materiali.' WHERE titolo = 'Plenaria';
--> statement-breakpoint
INSERT INTO milestones (data, tipo, titolo, confermata, descrizione)
SELECT '2027-01-07', 'evento', 'Plenaria · seconda data', true, descrizione FROM milestones WHERE titolo = 'Plenaria · prima data';
--> statement-breakpoint
UPDATE documenti SET md = replace(md, 'plenaria a gennaio 2027 (data da confermare)', 'plenaria in due date, 28 dicembre 2026 e 7 gennaio 2027: basta partecipare a una delle due') WHERE slug = 'guida-calendario';
