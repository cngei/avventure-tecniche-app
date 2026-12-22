-- Numeri del campo nei testi: segnaposto riempiti dall'app con i valori correnti (pannello amministratore).
UPDATE documenti SET md = replace(replace(replace(replace(replace(replace(replace(replace(replace(md,
 'Stime all''8 dicembre 2026, su iscrizioni chiuse il 5 dicembre: cambiano se cambiano le iscrizioni o le decisioni di settore.',
 'Numeri aggiornati il {{data_numeri}}: cambiano se cambiano le iscrizioni o le decisioni di settore.'),
 '3.546 esploratori iscritti, 152 reparti, 599 pattuglie (media 3,9 per reparto), più circa 250 ragazzi esterni stimati: 3.796 ragazzi, 641 pattuglie',
 '{{esploratori}} esploratori iscritti, {{reparti}} reparti, {{pattuglie}} pattuglie (media {{pattuglie_per_reparto}} per reparto), più circa {{esterni}} ragazzi esterni stimati: {{ragazzi_totali}} ragazzi, {{pattuglie_totali}} pattuglie'),
 '1.898 ragazzi, circa 633 per contesto',
 '{{ragazzi_at_giorno}} ragazzi, circa {{ragazzi_ambito}} per contesto'),
 'accoglie circa 107 pattuglie',
 'accoglie circa {{pattuglie_ambito}} pattuglie'),
 '75 (72 di base + 3 jolly)',
 '{{istanze_staff}} ({{istanze_base}} di base + {{istanze_jolly}} jolly)'),
 'Oggi circa 26',
 'Oggi circa {{ragazzi_istanza}}'),
 'oggi circa 4,5',
 'oggi circa {{pattuglie_istanza}}'),
 'Circa 80 pattuglie (circa 475 ragazzi) in 6 giorni. Capienza 90 pattuglie, 120 con il jolly',
 'Circa {{volume_pattuglie}} pattuglie (circa {{volume_ragazzi}} ragazzi) in 6 giorni. Capienza {{capienza}} pattuglie, {{capienza_jolly}} con il jolly'),
 '150 in tutto, 0 trovati oggi',
 '{{capi_corso_tot}} in tutto, 0 trovati oggi')
WHERE slug = 'guida-numeri';
--> statement-breakpoint
UPDATE documenti SET md = replace(md,
 'Il tuo corso ospiterà circa 80 pattuglie, circa 475 ragazzi, in sei giorni',
 'Il tuo corso ospiterà circa {{volume_pattuglie}} pattuglie, circa {{volume_ragazzi}} ragazzi, in sei giorni')
WHERE slug = 'vademecum';
