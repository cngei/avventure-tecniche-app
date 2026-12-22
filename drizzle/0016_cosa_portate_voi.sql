-- Abstract: «Cosa vi serve per partire» diventa «Per partecipare dovete»; nuovo campo «Cosa mettere nello zaino» (nove campi).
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
    (1, $q$| Cosa vi serve per partire (nuovo) | Abstract, e in «Il corso» | Quello che un ragazzo deve già saper fare per partecipare, per esempio saper nuotare. Solo ciò senza cui il corso non si può fare o non è sicuro. Se non serve niente, «Niente» | Niente |$q$, $q$| Per partecipare dovete | Abstract, e in «Il corso» | Capacità e condizioni senza cui il corso non si può fare o non è sicuro: per esempio saper nuotare, camminare per diverse ore, accettare spazi stretti e buio. Niente oggetti. Se non serve niente, «Niente» | Niente |
| Cosa mettere nello zaino (nuovo) | Abstract, e in «Il corso» | Solo oggetti specifici del corso, in 80 caratteri: al massimo 3, per pattuglia e non a testa, che ha già o può farsi prestare. Borraccia, cappellino e ciò che serve in ogni corso non vanno qui. Niente acquisti. Scrivi il minimo che basta: senza, la pattuglia non può partecipare. Se non serve niente, «Niente». Dopo l'Ok si può togliere, mai aggiungere | Niente |$q$),
    (2, $q$- Cosa vi serve per partire: quello che un ragazzo deve già saper fare per partecipare, per esempio saper nuotare. Solo ciò senza cui il corso non si può fare o non è sicuro. Se non serve niente, scrivi «Niente».$q$, $q$- Per partecipare dovete: capacità e condizioni, per esempio saper nuotare, camminare per diverse ore, accettare spazi stretti e buio. Solo ciò senza cui il corso non si può fare o non è sicuro. Se non serve niente, scrivi «Niente».
- Cosa mettere nello zaino: solo oggetti specifici del corso, in 80 caratteri: al massimo 3 per pattuglia, che ha già o può farsi prestare. Borraccia, cappellino e ciò che serve in ogni corso non vanno qui. Senza, la pattuglia non può partecipare. Se non serve niente, scrivi «Niente». Dopo l'Ok si può togliere, mai aggiungere.$q$),
    (3, $q$se ne aggiungono due (etichette, cosa vi serve per partire)$q$, $q$se ne aggiungono tre (etichette, «Per partecipare dovete», «Cosa mettere nello zaino»)$q$),
    (4, $q$ e cosa deve già saper fare senza conoscere la tecnica$q$, $q$, cosa serve per partecipare e cosa mettere nello zaino, senza conoscere la tecnica$q$),
    (5, $q$e quali portano i ragazzi da casa: per quelli spunta la casella, non entrano nel budget.$q$, $q$e quali portano i ragazzi da casa: per quelli spunta la casella, non entrano nel budget. Da casa arriva solo quello che è scritto in «Cosa mettere nello zaino» nell'abstract: quello che serve in più lo fornisce il corso.$q$),
    (6, $q$restano nella lista, ma senza costo.$q$, $q$restano nella lista, ma senza costo, e sono solo quelli già scritti in «Cosa mettere nello zaino» nell'abstract.$q$),
    (7, $q$Per ognuno scegli se è riutilizzabile, monouso o di recupero.$q$, $q$Per ognuno scegli se è riutilizzabile, monouso o di recupero.
- **Cosa portano le pattuglie.** Solo quello che è scritto in «Cosa mettere nello zaino» nell'abstract. Dopo l'Ok si può togliere, mai aggiungere: quello che serve in più lo fornisce il corso. Senza quell'oggetto la pattuglia non può partecipare: è il Capo Reparto che, se serve, l'aiuta a trovarlo o a farselo prestare. I telefoni sono ammessi, se servono per l'attività.$q$),
    (8, $q$**Posso comprare materiale per le OdP?**$q$, $q$**Posso chiedere alle pattuglie di portare qualcosa?** Sì, se lo scrivi in «Cosa mettere nello zaino» nell'abstract: al massimo 3 cose specifiche del corso, in 80 caratteri, per pattuglia, che hanno già o possono farsi prestare. Borraccia e cappellino non si scrivono: valgono per tutti. Dopo l'Ok si può togliere (scrivi ai Responsabili di Area), mai aggiungere: quello che serve in più lo fornisce il corso.

**E se la pattuglia non ha quell'oggetto?** Non può partecipare al corso: è il Capo Reparto che, se serve, l'aiuta a trovarlo o a farselo prestare. Per questo chiedi solo l'indispensabile. I telefoni sono ammessi, se servono per l'attività.

**Posso comprare materiale per le OdP?**$q$),
    (9, $q$Materiali essenziali, compresi quelli che i ragazzi portano da casa$q$, $q$Materiali essenziali, compresi quelli che i ragazzi portano da casa (solo quelli scritti in «Cosa mettere nello zaino»)$q$),
    (10, $q$Si spunta «Lo portano i ragazzi da casa» per quello che portano loro.$q$, $q$Si spunta «Lo portano i ragazzi da casa» solo per quello che è scritto in «Cosa mettere nello zaino» nell'abstract.$q$),
    (11, $q$«Cosa vi serve per partire» (cosa deve già saper fare un ragazzo, per esempio saper nuotare)$q$, $q$«Per partecipare dovete» (per esempio saper nuotare), «Cosa mettere nello zaino» (per esempio una macchina fotografica)$q$),
    (12, $q$«Cosa vi serve per partire»$q$, $q$«Per partecipare dovete» e di «Cosa mettere nello zaino»$q$),
    (13, $q$cosa vi serve per partire$q$, $q$«Per partecipare dovete», «Cosa mettere nello zaino»$q$),
    (14, $q$Cosa vi serve per partire$q$, $q$«Per partecipare dovete», «Cosa mettere nello zaino»$q$),
    (15, $q$tutti gli otto campi$q$, $q$tutti i nove campi$q$),
    (16, $q$gli otto campi$q$, $q$i nove campi$q$)
    ) AS t(n, vecchio, nuovo) ORDER BY n
    LOOP
      EXECUTE format('UPDATE %I SET %I = replace(%I, $1, $2) WHERE position($1 in %I) > 0',
        r.table_name, r.column_name, r.column_name, r.column_name) || filtro USING p.vecchio, p.nuovo;
    END LOOP;
  END LOOP;
END $$;
