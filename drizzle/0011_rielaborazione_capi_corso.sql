-- La rielaborazione la progetta il Maestro con i Capi Corso, che la conducono: correzione dei testi dell'app.
DO $$
DECLARE r record; p record;
BEGIN
  FOR r IN
    SELECT table_name, column_name FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name IN ('documenti', 'riunioni', 'riunione_attivita', 'milestones')
      AND data_type = 'text'
  LOOP
    FOR p IN SELECT * FROM (VALUES
    ($q$Il maestro sceglie come svolgerla e lo scrive nel time table.$q$, $q$Il Maestro la progetta insieme ai Capi Corso, che la conducono con i ragazzi, e la scrive nel time table.$q$),
    ($q$, scelti dal maestro, più 5 minuti$q$, $q$, progettati dal Maestro con i Capi Corso, più 5 minuti$q$),
    ($q$(almeno 15 minuti a fine giornata, scelti dal maestro)$q$, $q$(almeno 15 minuti a fine giornata, progettati dal Maestro con i Capi Corso)$q$),
    ($q$che il maestro sceglie come svolgere:$q$, $q$che il Maestro progetta con i Capi Corso, che lo conducono:$q$),
    ($q$la durata e come la svolgi li scegli tu$q$, $q$la durata e come si svolge li progetti tu nel time table, insieme ai Capi Corso che la conducono$q$),
    ($q$scelta dal maestro, più 5 minuti$q$, $q$progettata dal Maestro con i Capi Corso, più 5 minuti$q$),
    ($q$la dinamica la sceglie il maestro$q$, $q$la dinamica la progetta il Maestro con i Capi Corso, che la conducono$q$)
    ) AS t(vecchio, nuovo)
    LOOP
      EXECUTE format('UPDATE %I SET %I = replace(%I, $1, $2) WHERE position($1 in %I) > 0',
        r.table_name, r.column_name, r.column_name, r.column_name) USING p.vecchio, p.nuovo;
    END LOOP;
  END LOOP;
END $$;
