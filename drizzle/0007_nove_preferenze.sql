-- Nove preferenze (3 per contesto) e orari: Avamposto ed Erranti 6 ore (9:00-12:00 e 13:30-16:30).
UPDATE documenti SET md = replace(md, '6 preferenze (2 per contesto)', '9 preferenze (3 per contesto)') WHERE md LIKE '%6 preferenze (2 per contesto)%';
UPDATE documenti SET md = replace(md, 'Avamposto 5 ore (9:30–12:00 e 13:30–16:00). Erranti 6 ore (9:00–12:00 e 13:30–16:30).', 'Avamposto ed Erranti 6 ore (9:00–12:00 e 13:30–16:30).') WHERE md LIKE '%Avamposto 5 ore (9:30–12:00 e 13:30–16:00)%';
UPDATE documenti SET md = replace(md, 'il termine è alle 16:00 all''Avamposto e alle 16:30 agli Erranti', 'il termine è alle 16:30 all''Avamposto e agli Erranti') WHERE md LIKE '%il termine è alle 16:00 all''Avamposto e alle 16:30 agli Erranti%';
UPDATE documenti SET md = replace(md, 'Corsi in un''area fissa, giornata di circa 5 ore', 'Corsi in un''area fissa, giornata di circa 6 ore') WHERE md LIKE '%Corsi in un''area fissa, giornata di circa 5 ore%';
UPDATE riunione_attivita SET come = replace(come, 'fine alle 16:00 all''Avamposto o alle 16:30 agli Erranti', 'fine alle 16:30 all''Avamposto e agli Erranti') WHERE come LIKE '%fine alle 16:00 all''Avamposto o alle 16:30 agli Erranti%';
