-- Abstract: «Cosa vi serve per partire» diventa «Cosa dovete già saper fare»; nuovo campo «Cosa portate voi» (nove campi).
-- L'archivio dell'8 dicembre (vademecum-archivio) non si tocca.
DO $$
DECLARE r record; p record; filtro text;
BEGIN
  FOR r IN
    SELECT table_name, column_name FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name IN ('documenti', 'riunioni', 'riunione_attivita', 'milestones')
      AND data_type = 'text'
  LOOP
    filtro := CASE WHEN r.table_name = 'documenti' THEN ' AND slug <> ''vademecum-archivio''' ELSE '' END;
    FOR p IN SELECT * FROM (VALUES
    (1, $q$| Cosa vi serve per partire (nuovo) | Abstract, e in «Il corso» | Quello che un ragazzo deve già saper fare per partecipare, per esempio saper nuotare. Solo ciò senza cui il corso non si può fare o non è sicuro. Se non serve niente, «Niente» | Niente |$q$, $q$| Cosa dovete già saper fare | Abstract, e in «Il corso» | Solo capacità, niente oggetti: per esempio saper nuotare. Solo ciò senza cui il corso non si può fare o non è sicuro. Se non serve niente, «Niente» | Niente |
| Cosa portate voi (nuovo) | Abstract, e in «Il corso» | Gli oggetti che porta la pattuglia: al massimo 3, per pattuglia e non a testa, che ha già o può farsi prestare. Niente acquisti. Scrivi il minimo che basta e cosa succede se non ce l'hanno. Se non serve niente, «Niente». Dopo l'Ok si può togliere, mai aggiungere | Niente |$q$),
    (2, $q$- Cosa vi serve per partire: quello che un ragazzo deve già saper fare per partecipare, per esempio saper nuotare. Solo ciò senza cui il corso non si può fare o non è sicuro. Se non serve niente, scrivi «Niente».$q$, $q$- Cosa dovete già saper fare: solo capacità, niente oggetti, per esempio saper nuotare. Solo ciò senza cui il corso non si può fare o non è sicuro. Se non serve niente, scrivi «Niente».
- Cosa portate voi: gli oggetti che porta la pattuglia, al massimo 3, che ha già o può farsi prestare. Scrivi il minimo che basta e cosa succede se non ce l'hanno. Se non serve niente, scrivi «Niente». Dopo l'Ok si può togliere, mai aggiungere.$q$),
    (3, $q$se ne aggiungono due (etichette, cosa vi serve per partire)$q$, $q$se ne aggiungono tre (etichette, cosa dovete già saper fare, cosa portate voi)$q$),
    (4, $q$ e cosa deve già saper fare senza conoscere la tecnica$q$, $q$, cosa deve già saper fare e cosa deve portare, senza conoscere la tecnica$q$),
    (5, $q$e quali portano i ragazzi da casa: per quelli spunta la casella, non entrano nel budget.$q$, $q$e quali portano i ragazzi da casa: per quelli spunta la casella, non entrano nel budget. Da casa arriva solo quello che è scritto in «Cosa portate voi» nell'abstract: quello che serve in più lo fornisce il corso.$q$),
    (6, $q$restano nella lista, ma senza costo.$q$, $q$restano nella lista, ma senza costo, e sono solo quelli già scritti in «Cosa portate voi» nell'abstract.$q$),
    (7, $q$Per ognuno scegli se è riutilizzabile, monouso o di recupero.$q$, $q$Per ognuno scegli se è riutilizzabile, monouso o di recupero.
- **Cosa portano le pattuglie.** Solo quello che è scritto in «Cosa portate voi» nell'abstract. Dopo l'Ok si può togliere, mai aggiungere: quello che serve in più lo fornisce il corso. Se qualcosa si rompe, si perde o viene rubato, ne risponde l'organizzazione.$q$),
    (8, $q$**Posso comprare materiale per le OdP?**$q$, $q$**Posso chiedere alle pattuglie di portare qualcosa?** Sì, se lo scrivi in «Cosa portate voi» nell'abstract: al massimo 3 cose, per pattuglia, che hanno già o possono farsi prestare. Dopo l'Ok si può togliere (scrivi ai Responsabili di Area), mai aggiungere: quello che serve in più lo fornisce il corso.

**Si rompe, si perde o viene rubato qualcosa che ha portato una pattuglia?** Ne risponde l'organizzazione. Avvisa subito il tuo Responsabile di Contesto.

**Posso comprare materiale per le OdP?**$q$),
    (9, $q$Materiali essenziali, compresi quelli che i ragazzi portano da casa$q$, $q$Materiali essenziali, compresi quelli che i ragazzi portano da casa (solo quelli scritti in «Cosa portate voi»)$q$),
    (10, $q$Si spunta «Lo portano i ragazzi da casa» per quello che portano loro.$q$, $q$Si spunta «Lo portano i ragazzi da casa» solo per quello che è scritto in «Cosa portate voi» nell'abstract.$q$),
    (11, $q$«Cosa vi serve per partire» (cosa deve già saper fare un ragazzo, per esempio saper nuotare)$q$, $q$«Cosa dovete già saper fare» (per esempio saper nuotare), «Cosa portate voi» (per esempio un apparecchio che fa video)$q$),
    (12, $q$«Cosa vi serve per partire»$q$, $q$«Cosa dovete già saper fare» e di «Cosa portate voi»$q$),
    (13, $q$cosa vi serve per partire$q$, $q$cosa dovete già saper fare, cosa portate voi$q$),
    (14, $q$Cosa vi serve per partire$q$, $q$Cosa dovete già saper fare, cosa portate voi$q$),
    (15, $q$tutti gli otto campi$q$, $q$tutti i nove campi$q$),
    (16, $q$gli otto campi$q$, $q$i nove campi$q$)
    ) AS t(n, vecchio, nuovo) ORDER BY n
    LOOP
      EXECUTE format('UPDATE %I SET %I = replace(%I, $1, $2) WHERE position($1 in %I) > 0',
        r.table_name, r.column_name, r.column_name, r.column_name) || filtro USING p.vecchio, p.nuovo;
    END LOOP;
  END LOOP;
END $$;
