-- «Responsabili AT» diventano «Responsabili di Area» nei testi dell'app (documenti, riunioni, attività, scadenze).
DO $$
DECLARE r record;
BEGIN
  FOR r IN
    SELECT table_name, column_name FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name IN ('documenti', 'riunioni', 'riunione_attivita', 'milestones')
      AND data_type = 'text'
  LOOP
    EXECUTE format(
      'UPDATE %I SET %I = replace(replace(%I, ''Responsabili AT'', ''Responsabili di Area''), ''Responsabile AT'', ''Responsabile di Area'') WHERE %I LIKE ''%%Responsabil_ AT%%''',
      r.table_name, r.column_name, r.column_name, r.column_name);
  END LOOP;
END $$;
--> statement-breakpoint
ALTER TABLE profili ADD COLUMN IF NOT EXISTS titolo text;
--> statement-breakpoint
UPDATE profili SET titolo = 'Amministratore tecnico' WHERE lower(trim(email)) = 'paolo.campanelli@cngei.it' AND keycloak_admin;
