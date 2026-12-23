-- Etichette dei corsi: otto invece di dieci, tre per ogni corso. Le sceglie il Maestro.
-- Le vecchie etichette che hanno una corrispondenza diretta si traducono, le altre si tolgono: il Maestro completa la scelta.
UPDATE schede s SET dati = jsonb_set(s.dati, '{etichette}', coalesce((
  SELECT jsonb_agg(n.nuova ORDER BY t.ord)
  FROM jsonb_array_elements_text(s.dati->'etichette') WITH ORDINALITY AS t(e, ord)
  JOIN (VALUES ('costruire', 'Costruire'), ('racconto', 'Raccontare'), ('cura', 'Prendersi cura'),
    ('scoperta', 'Esplorare'), ('impegno per gli altri', 'Fare qualcosa di utile')) AS n(vecchia, nuova) ON n.vecchia = t.e
), '[]'::jsonb)) WHERE jsonb_typeof(s.dati->'etichette') = 'array';
--> statement-breakpoint
UPDATE documenti SET md = replace(md, $q$poche domande sui gusti della pattuglia (acqua, fuoco, costruire, cura, racconto, natura, squadra, fatica, impegno, scoperta) e sull'impegno fisico desiderato$q$, $q$poche domande su che cosa piace fare alla pattuglia e sull'impegno fisico desiderato. Le risposte si confrontano con le etichette dei corsi$q$) WHERE slug = 'guida-scheda';
--> statement-breakpoint
UPDATE documenti SET md = replace(md, $q$| Etichette (nuovo) | Abstract, alimentano la Missione | da 1 a 3 tra: acqua, fuoco, costruire, cura, racconto, natura, squadra, fatica, impegno, scoperta. Spunta per prima l'etichetta che descrive meglio il corso: conta di più della seconda e della terza | Racconto, squadra |$q$, $q$| Etichette | Abstract, sono stampate sulla carta del corso | Tre, scelte tra: Costruire, Raccontare, Prendersi cura, Esplorare, Mettersi alla prova, Cavarsela con poco, Guidare gli altri, Fare qualcosa di utile. Le pattuglie le usano per trovare corsi che stanno bene insieme. Scegli solo quelle che i ragazzi riconoscerebbero alla fine della giornata e spunta per prima quella che descrive meglio il corso | Raccontare, Guidare gli altri, Mettersi alla prova |$q$) WHERE slug = 'guida-scheda';
--> statement-breakpoint
UPDATE documenti SET md = replace(md, $q$da 1 a 3 etichette (la prima è la principale)$q$, $q$tre etichette (la prima è la principale)$q$) WHERE slug = 'guida-calendario';
--> statement-breakpoint
UPDATE documenti SET md = replace(md, $q$- Da 1 a 3 etichette. Spunta per prima quella che descrive meglio il corso: conta di più della seconda e della terza.$q$, $q$- Tre etichette. Le pattuglie le usano per trovare corsi che stanno bene insieme. Spunta per prima quella che descrive meglio il corso.$q$) WHERE slug = 'guida-calendario';
