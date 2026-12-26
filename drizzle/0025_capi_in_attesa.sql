-- Da quando si aspetta la risposta di un possibile Capo Corso.
ALTER TABLE "capi_corso" ADD COLUMN "contattato_il" date;
--> statement-breakpoint
-- La guida mostra solo il documento del contesto giusto, anche dentro il messaggio da copiare.
UPDATE documenti SET md = replace(replace(replace(replace(md,
$a$I nomi arrivano da tre parti. Alcuni te li passano i Responsabili, altri li conosci già tu, altri ancora rispondono alla chiamata a tutta l’associazione. Scrivili tutti in questa pagina, una riga per persona. Così sappiamo a che punto sei e possiamo darti una mano.$a$,
$b$I nomi arrivano da tre parti. Alcuni li trovi già in questa pagina, perché li hanno scritti i Responsabili. Altri li conosci già tu. Altri ancora rispondono alla chiamata a tutta l’associazione. Aggiungili tutti qui sotto, uno per volta. Così sappiamo a che punto sei e possiamo darti una mano.$b$),
'[link al documento del tuo contesto]', '{{link_capi}}'),
$a$**I documenti da mandare.** Ce n’è uno per contesto: [Crocevia](https://docs.google.com/document/d/12LT4zeSo5Q0kv00BFNz98JQzgmAaCHmJ6g5MRQGN0L4/edit?usp=sharing), [Avamposto](https://docs.google.com/document/d/11bgyt4wZmj71fUgmbYeJkiFB6HBtI2kthdrbujNkNQk/edit?usp=sharing), [Erranti](https://docs.google.com/document/d/1iinSnGSjvY_pkGavVlTDE86kQh1O8lH7qPpK8TeIyfM/edit?usp=sharing).$a$,
'**Il documento da mandare.** {{documento_capi}}'),
$a$Dopo la chiamata aggiorna la riga in questa pagina: **Contattato**, **Ci sta** oppure **Non può**.$a$,
$b$Dopo ogni messaggio e ogni chiamata, segna in questa pagina a che punto siete: **In attesa**, **Ci sta** oppure **Non può**. La scheda cambia colore e si sposta nel suo gruppo.$b$)
WHERE slug = 'guida-capi';
