-- Spiega meglio la regola dello zaino dopo l'Ok all'abstract: togliere sì, aggiungere no.
UPDATE documenti SET md = replace(md, $q$ Dopo l'Ok si può togliere (scrivi ai Responsabili di Area), mai aggiungere: quello che serve in più lo fornisce il corso.$q$, $q$

**Posso cambiare «Cosa mettere nello zaino» dopo l'Ok all'abstract?** Dopo l'Ok le pattuglie scelgono il corso leggendo quell'elenco, e si organizzano per avere quegli oggetti. Quindi:

- **Togliere un oggetto: sì.** Se ti accorgi che non serve più, scrivi ai Responsabili di Area: riaprono l'abstract e lo correggi.
- **Aggiungere un oggetto: no.** Una pattuglia che ha già scelto potrebbe non averlo, e resterebbe fuori dal corso.
- **Se scopri dopo che serve altro,** non lo chiedi ai ragazzi: lo metti tra i materiali del corso, nel tuo budget.

*Esempio: in Videomaking hai chiesto una macchina fotografica o un telefono. A marzo capisci che serve anche un cavalletto: lo procura il corso, non la pattuglia.*$q$) WHERE slug = 'vademecum';
--> statement-breakpoint
UPDATE documenti SET md = replace(md, $q$Dopo l'Ok si può togliere, mai aggiungere: quello che serve in più lo fornisce il corso.$q$, $q$Pensaci bene prima di consegnare: dopo l'Ok puoi togliere un oggetto dall'elenco, ma non aggiungerne. Se più avanti ti serve altro, lo procura il corso con il suo budget.$q$) WHERE slug = 'guida-corso';
--> statement-breakpoint
UPDATE documenti SET md = replace(md, $q$Dopo l'Ok si può togliere, mai aggiungere |$q$, $q$Pensaci bene prima di consegnare: dopo l'Ok puoi togliere un oggetto dall'elenco, ma non aggiungerne. Se più avanti ti serve altro, lo procura il corso con il suo budget. |$q$) WHERE slug = 'guida-scheda';
--> statement-breakpoint
UPDATE documenti SET md = replace(md, $q$Dopo l'Ok si può togliere, mai aggiungere.$q$, $q$Pensaci bene prima di consegnare: dopo l'Ok puoi togliere un oggetto dall'elenco, ma non aggiungerne. Se più avanti ti serve altro, lo procura il corso con il suo budget.$q$) WHERE slug = 'guida-calendario';
--> statement-breakpoint
UPDATE documenti SET md = replace(md, $q$nell'abstract: quello che serve in più lo fornisce il corso.$q$, $q$nell'abstract: se più avanti ti serve altro, lo procura il corso con il suo budget.$q$) WHERE slug = 'guida-calendario';
