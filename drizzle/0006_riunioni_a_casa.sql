ALTER TABLE "riunioni" ADD COLUMN "prima" text;--> statement-breakpoint
ALTER TABLE "riunioni" ADD COLUMN "dopo" text;--> statement-breakpoint
ALTER TABLE "riunioni" ADD COLUMN "chiedi" text;--> statement-breakpoint
UPDATE riunioni SET titolo='Riunione 1 · Patto iniziale', obiettivo='Il gruppo sa chi è, come lavora e cosa non si negozia.', prima='Il Maestro (circa 1 ora): rilegge il Vademecum e i sei requisiti; scrive la bozza del patto di lavoro in mezza pagina (canali, cadenza, come si decide, come si dice un disaccordo); scrive la bozza di tre righe su cosa fa la pattuglia e cosa porta a casa; manda tutto al gruppo almeno 3 giorni prima.
Ogni Capo Corso (circa 20 minuti): legge «Il quadro in una pagina» e i sei requisiti, guarda la pagina del corso nel catalogo e segna un dubbio.', dopo='Il compito della Riunione 2 parte da qui: il Maestro scrive la prima stesura dell''abstract, tutti gli otto campi (vedi Riunione 2).
Verbale 1 inviato.', chiedi='Ai Capi Corso: le date in cui sono liberi, con un sondaggio di date, non con una trattativa in chat.
Ai Responsabili di Contesto: i contatti dei possibili Capi Corso per i posti scoperti.', attesi='Patto di lavoro scritto in mezza pagina e condiviso. Ruoli assegnati con nome. Squadra mappata, con i posti scoperti. Cornice letta e app aperta dal Maestro (i Capi Corso non entrano nell''app: i testi da correggere glieli mandi tu), con chiaro chi scrive cosa. Verbale 1 inviato.' WHERE id=1;--> statement-breakpoint
UPDATE riunioni SET titolo='Riunione 2 · Prima stesura delle idee', obiettivo='L''abstract è in bozza completa nell''app: chi lo legge capisce cosa fa la pattuglia e cosa porta a casa.', prima='Il Maestro (2-3 ore): scrive tutti gli otto campi dell''abstract (titolo, cosa si fa, cosa si porta a casa, prova di PO, impegno fisico, cosa vi serve per partire, etichette, tre domande del livello) e lo manda 3 giorni prima. Non importa che sia bello: serve a far lavorare gli altri.
Una persona esterna (15 minuti): lo legge e scrive in tre righe cosa ha capito.
Ogni Capo Corso (circa 20 minuti): lo legge e risponde in tre righe: cosa ho capito, cosa non ho capito, cosa cambierei.
Ogni Capo Corso (circa 10 minuti, per le due attività della riunione): scrive in una frase cosa avrà fatto la pattuglia a fine giornata e la manda al Maestro; poi racconta il corso a un ragazzo di 13 anni (o a un adulto che non lo conosce) e annota le sue domande.', dopo='Il Maestro mette la bozza nell''app e raccoglie in chat le ultime correzioni.
I campi rimasti si chiudono entro la data detta in riunione, al massimo 3 giorni.', chiedi='Ai Capi Corso, a esempio: una prima stesura di «Cosa vi serve per partire» al tecnico e delle tre domande del livello all''educativo.
Ai Responsabili di Contesto: un parere sulla prova di PO scelta (nell''app c''è «Le prove PO»).', attesi='Abstract in bozza completa. Una persona esterna lo ha letto e ha capito. L''output si spiega in due righe. Scelta reale con almeno 2 esiti diversi. La bozza è nell''app prima del 18 gennaio, quando parte la finestra di verifica dei Responsabili di Contesto (fino al 30); la consegna finale è il 31 gennaio. Il resto della scheda arriva dopo la Riunione 3.', se_non_succede='Se non riesci a spiegare l''output in due righe, il corso non è ancora un corso. Scrivilo subito in «Le domande».' WHERE id=2;--> statement-breakpoint
UPDATE riunioni SET titolo='Riunione 3 · Struttura della giornata', obiettivo='La giornata regge sull''orologio e la logistica a tempi lunghi è dichiarata.', prima='Il Maestro (circa 3 ore): la bozza dei momenti della giornata con le durate, a partire dagli orari del tuo contesto (vedi «La giornata tipo» nel Vademecum), e l''elenco dei materiali a grandi linee.
Il Capo Corso tecnico (1-2 ore): le quantità dei materiali per una istanza e per giorno.
Il Capo Corso educativo (circa 1 ora): tre rischi che vede e una prima idea di rielaborazione.', dopo='Entro il 20 febbraio: materiali con quantità definitive, rielaborazione e scheda attività per il Reparto, completamento dei momenti. Ogni voce ha un nome nel verbale.
La Scheda di Corso si consegna nell''app entro il 20 febbraio.', chiedi='Ai Responsabili di Contesto: spazi, sede e permessi. Le richieste logistiche si scrivono per loro, che le girano ai Responsabili AT e da lì agli altri settori. Chiedile prima della riunione, non dopo: è la parte che si muove più lentamente.', attesi='Struttura della giornata con time table e buffer. Momento di scelta reale con almeno 2 esiti. Tre rischi con referente e Piano B per situazione. Richieste logistiche a tempi lunghi scritte. Materiali in prima stesura. Differenze tra abstract e scheda segnalate ai Responsabili di Contesto. La riunione non scrive la Scheda di Corso: ne fissa la struttura, il resto si completa a casa; si consegna entro il 20 febbraio.' WHERE id=3;--> statement-breakpoint
UPDATE riunioni SET titolo='Riunione 4 · Verifica e pre-consegna', obiettivo='La scheda completa è pronta per la consegna del 21 marzo e la prova alle OdP è preparata.', prima='Il Maestro (circa 2 ore): legge le correzioni dei Responsabili di Contesto, arrivate entro il 7 marzo, e per ognuna propone una decisione: la modifica, o il motivo per non farla.
Una persona esterna (circa 1 ora): legge tutta la scheda e porta cinque punti in cui non capisce o manca un pezzo.
Ogni Capo Corso (circa 30 minuti): legge la scheda aggiornata e compila da solo la checklist dei sei requisiti.', dopo='Si chiudono i buchi entro la data scritta e si consegna la scheda completa il 21 marzo.', chiedi='Alla persona esterna: la lettura completa.
Ai Capi Corso e ai Capi Reparto presenti alle OdP: di prestarsi alla prova.
Ai Responsabili di Contesto: un parere subito sui buchi logistici.', attesi='Ogni correzione con decisione, nome e data. Checklist compilata. Piano della prova alle OdP scritto. Elenco dei buchi con responsabile e data. Abstract e scheda coerenti, o le differenze segnalate ai Responsabili di Contesto.' WHERE id=4;--> statement-breakpoint
UPDATE riunioni SET titolo='Riunione 5 · Dopo le OdP · Affinamento', obiettivo='La scheda tiene conto di quello che le OdP hanno mostrato e il corso è pronto per il congelamento.', prima='Il Maestro (circa 2 ore): legge l''esito della prova alle OdP e per ogni problema propone una decisione: la modifica, o il motivo per non farla. Aggiorna la scheda in bozza.
Una persona esterna (circa 1 ora): rilegge la scheda aggiornata e porta i punti in cui si inceppa.
Ogni Capo Corso (circa 30 minuti): legge l''esito della prova e segna due cose che cambierebbe.
Chi è arrivato come Capo Corso dopo il 31 marzo (circa 1 ora): legge tutta la scheda e segna i dubbi.', dopo='Le modifiche decise entrano nella scheda entro la data scritta nel verbale. Ogni voce ha un nome.
Il corso è pronto da consegnare per il 30 aprile.', chiedi='Ai Capi Corso e ai Capi Reparto presenti alle OdP: l''esito della prova in tre righe.
Ai Responsabili di Contesto: un parere subito sui buchi logistici.
Ai Responsabili AT: le decisioni che non spettano al gruppo.' WHERE id=5;--> statement-breakpoint
DELETE FROM riunione_attivita WHERE riunione_id IN (1,2,3,4,5);--> statement-breakpoint
INSERT INTO riunione_attivita (riunione_id,testo,ordine,tipo,titolo,durata_min,come,esce) VALUES (1,'Ognuno dice in una frase come arriva, con un tempo meteorologico, e una cosa che porta al gruppo.',1,'apertura','Meteo e una risorsa',10,'Il Maestro parte per primo, per dare il tono.
Una frase a testa («arrivo sereno, con un po'' di vento») e una risorsa: una competenza, un contatto, del tempo.
Il Maestro annota le risorse in un file del gruppo.','La mappa delle risorse del gruppo.');--> statement-breakpoint
INSERT INTO riunione_attivita (riunione_id,testo,ordine,tipo,titolo,durata_min,come,esce) VALUES (1,'I sei requisiti non negoziabili e il glossario, letti insieme.',2,'odg','Requisiti e glossario',15,'Si leggono insieme i sei requisiti (nel portolano e in «Il corso»).
Ognuno dice in una frase quale gli sembra più difficile per il suo corso.
Si chiariscono i termini del glossario che non sono chiari a tutti.','I dubbi sui requisiti, da portare ai Responsabili AT.');--> statement-breakpoint
INSERT INTO riunione_attivita (riunione_id,testo,ordine,tipo,titolo,durata_min,come,esce) VALUES (1,'Chi cura il tecnico, chi l''educativo, chi scrive nell''app.',3,'odg','Ruoli',25,'Per ogni istanza serve un profilo tecnico e uno educativo: si guarda chi copre cosa.
Si decide chi tiene i contatti con il Responsabile di Contesto.
Nell''app scrive il Maestro: gli altri leggono e correggono a voce o in chat.
Ogni ruolo ha un nome accanto.','I ruoli, con un nome per ciascuno.');--> statement-breakpoint
INSERT INTO riunione_attivita (riunione_id,testo,ordine,tipo,titolo,durata_min,come,esce) VALUES (1,'Nel documento condiviso ognuno scrive in silenzio cosa si aspetta dagli altri, cosa offre, cosa non vuole che succeda.',4,'intermedia','Il patto in tre colonne',10,'Un documento condiviso con tre colonne: cosa mi aspetto, cosa offro, cosa non voglio che succeda.
Cinque minuti di scrittura in silenzio.
Si raggruppano le voci uguali e si leggono ad alta voce.','La materia prima del patto.');--> statement-breakpoint
INSERT INTO riunione_attivita (riunione_id,testo,ordine,tipo,titolo,durata_min,come,esce) VALUES (1,'Canali, cadenza, come si decide, come si dice un disaccordo.',5,'odg','Patto di lavoro',20,'Si parte dalla bozza del patto scritta dal Maestro e si corregge: non si scrive da zero.
Dalle tre colonne si ricavano 5–7 regole e si confrontano con la bozza.
Si decide dove ci si scrive, ogni quanto ci si sente, come si decide e chi ha l''ultima parola.
Si aggiunge la regola sulla correzione fraterna: in privato, presto, partendo dal fatto.
Si scrive mezza pagina e la si condivide.','Il patto di lavoro, mezza pagina, condiviso.');--> statement-breakpoint
INSERT INTO riunione_attivita (riunione_id,testo,ordine,tipo,titolo,durata_min,come,esce) VALUES (1,'Capi Corso individuati, posti scoperti, persone che puoi segnalare.',6,'odg','La squadra',10,'Si apre la pagina I Capi Corso: chi c''è, chi manca.
Ognuno segnala persone che conosce per i posti scoperti.
Si decide chi contatta chi, con un messaggio scritto.','I nomi nuovi scritti in I Capi Corso e chi li contatta.');--> statement-breakpoint
INSERT INTO riunione_attivita (riunione_id,testo,ordine,tipo,titolo,durata_min,come,esce) VALUES (1,'L''app e l''abstract, campo per campo.',7,'odg','L''app e l''abstract',20,'Il Maestro condivide lo schermo e apre il suo corso nell''app: gli altri guardano e correggono a voce o in chat.
Si scorrono gli otto campi dell''abstract: titolo, cosa si fa, cosa si porta a casa, prova di PO, impegno fisico, cosa vi serve per partire, etichette, tre domande del livello.
Si guarda la bozza di tre righe portata dal Maestro e si assegna il compito della Riunione 2.
Si ricorda il calendario: finestra di verifica dal 18 al 30 gennaio, consegna finale il 31.','Un''idea di partenza di tre righe e il calendario chiaro a tutti.');--> statement-breakpoint
INSERT INTO riunione_attivita (riunione_id,testo,ordine,tipo,titolo,durata_min,come,esce) VALUES (1,'Ognuno dice una parola per come esce dalla riunione e un impegno concreto con una data.',8,'chiusura','Una parola e un impegno',10,'A turno, una parola per come si esce.
Poi un impegno concreto, con una data.
Il Maestro rilegge ad alta voce gli impegni e li riscrive nel documento.','Gli impegni con nome e data.');--> statement-breakpoint
INSERT INTO riunione_attivita (riunione_id,testo,ordine,tipo,titolo,durata_min,come,esce) VALUES (2,'Le frasi scritte a casa si leggono una dopo l''altra e si vede dove divergono.',1,'apertura','Il corso in una frase',10,'A casa, prima, ognuno ha scritto in una frase cosa avrà fatto la pattuglia a fine giornata e l''ha mandata al Maestro.
Il Maestro le legge una dopo l''altra, in due minuti.
Si nota dove divergono: lì c''è il lavoro della riunione.','I punti su cui il gruppo non è ancora allineato.');--> statement-breakpoint
INSERT INTO riunione_attivita (riunione_id,testo,ordine,tipo,titolo,durata_min,come,esce) VALUES (2,'Si leggono le risposte di chi ha letto l''abstract: cosa ho capito, cosa non ho capito, cosa cambierei.',2,'odg','Lettura a freddo',25,'Il Maestro ha mandato l''abstract in bozza completa almeno 3 giorni prima.
Si leggono le tre righe di ogni Capo Corso e quelle della persona esterna.
Si segna dove le risposte divergono: lì c''è il lavoro.
Si segnano le parole da tecnico e si cercano parole da ragazzo.','I punti in cui l''abstract non si capisce.');--> statement-breakpoint
INSERT INTO riunione_attivita (riunione_id,testo,ordine,tipo,titolo,durata_min,come,esce) VALUES (2,'Si riscrivono, in genere «Cosa si fa» e «Cosa si porta a casa», finché l''output si spiega in due righe.',3,'odg','I due campi più deboli',30,'Dalle risposte si scelgono i due campi più deboli.
Si riscrivono in riunione, partendo dalla bozza del Maestro, con parole da ragazzo.
Si controlla la scelta reale: almeno due esiti diversi possibili, non una scelta finta.
Si controllano i ruoli per annate: cosa fanno i più piccoli, cosa i più grandi.
Se non riesci a spiegare l''output in due righe, il corso non è ancora un corso: chiedi aiuto subito.','Due campi riscritti, output in due righe, scelta reale con almeno 2 esiti.');--> statement-breakpoint
INSERT INTO riunione_attivita (riunione_id,testo,ordine,tipo,titolo,durata_min,come,esce) VALUES (2,'Le domande che un ragazzo ha fatto sul corso, portate da casa.',4,'intermedia','Il corso raccontato a un tredicenne',10,'A casa, prima, ognuno ha raccontato il corso a un ragazzo di 13 anni (o a un adulto che non lo conosce) e ha annotato le sue domande: «cosa scelgo io? cosa porto a casa?».
In riunione si portano le domande emerse.
Con quelle si riscrive l''output.
Se qualcuno non l''ha fatto a casa: a coppie, in stanze separate, uno racconta il corso e l''altro fa le domande di un ragazzo.','Un output riscritto in parole da ragazzo.');--> statement-breakpoint
INSERT INTO riunione_attivita (riunione_id,testo,ordine,tipo,titolo,durata_min,come,esce) VALUES (2,'Specialità, prova di PO, ricaduta nel Reparto, impegno fisico.',5,'odg','Specialità e prova di PO',20,'Si guarda la specialità del corso e si sceglie la prova principale; si possono aggiungere prove secondarie.
Si scrive in una riga come il corso copre la prova: il riconoscimento riguarda la prova svolta, non la specialità intera.
Si dice cosa ne fa il Reparto al ritorno.
Si stabilisce il livello di impegno fisico e chi potrebbe avere difficoltà.','Prova di PO scelta, ricaduta nel Reparto e impegno fisico.');--> statement-breakpoint
INSERT INTO riunione_attivita (riunione_id,testo,ordine,tipo,titolo,durata_min,come,esce) VALUES (2,'Cosa vi serve per partire, etichette, tre domande del livello. Ognuno prende un campo e dice entro quando lo chiude in chat.',6,'odg','I campi rimasti',15,'Si guardano i campi non ancora scritti: «Cosa vi serve per partire» (cosa deve già saper fare un ragazzo, per esempio saper nuotare), etichette, tre domande del livello.
Ognuno prende un campo.
Chi lo prende dice entro quando lo chiude in chat, al massimo 3 giorni.','Ogni campo rimasto ha un nome e una data.');--> statement-breakpoint
INSERT INTO riunione_attivita (riunione_id,testo,ordine,tipo,titolo,durata_min,come,esce) VALUES (2,'Ognuno ringrazia un altro per un''idea, dicendo cosa ha fatto e che effetto ha avuto, e dichiara un dubbio rimasto.',7,'chiusura','Un grazie e un dubbio',10,'A turno, un grazie a una persona per un''idea: cosa ha fatto e che effetto ha avuto.
Poi un dubbio che resta.
Il Maestro raccoglie i dubbi e porta ai Responsabili AT quelli che servono.','L''elenco dei dubbi aperti.');--> statement-breakpoint
INSERT INTO riunione_attivita (riunione_id,testo,ordine,tipo,titolo,durata_min,come,esce) VALUES (3,'Ognuno scrive in chat il peggior imprevisto che immagina nella sua giornata.',1,'apertura','Il peggior imprevisto',10,'Ognuno scrive in chat il peggior imprevisto che immagina.
Si sceglie il più probabile.
Lo si tiene da parte: lo si verifica sul Piano B più avanti.','L''imprevisto con cui mettere alla prova il Piano B.');--> statement-breakpoint
INSERT INTO riunione_attivita (riunione_id,testo,ordine,tipo,titolo,durata_min,come,esce) VALUES (3,'I momenti della giornata, con time table e buffer, e il momento in cui la pattuglia sceglie davvero.',2,'odg','Giornata tipo e scelta reale',30,'Si parte dalla bozza dei momenti scritta a casa dal Maestro e dagli orari fissi: pranzo alle 12:00 e fine alle 16:00 all''Avamposto o alle 16:30 agli Erranti (a Crocevia è fissa solo la pausa delle 12:00).
Si correggono i momenti in «Il corso»: titolo, durata, cosa si fa, con la scaletta passo per passo.
Si lascia un buffer tra un momento e l''altro; l''app segna in rosso i conflitti.
Si fissa il momento in cui la pattuglia sceglie davvero, con almeno 2 esiti diversi, e le dinamiche: come lavora la pattuglia.','Time table in prima stesura, senza conflitti con gli orari fissi.');--> statement-breakpoint
INSERT INTO riunione_attivita (riunione_id,testo,ordine,tipo,titolo,durata_min,come,esce) VALUES (3,'Il gruppo percorre a voce un''ora della giornata. Uno fa il ragazzo, uno il Capo Corso, gli altri osservano.',3,'intermedia','Un''ora a voce',10,'Si sceglie un''ora della giornata appena scritta.
Uno fa il ragazzo, uno il Capo Corso, gli altri osservano senza intervenire.
Poi feedback con fatto, effetto, richiesta.','Il punto in cui l''ora si inceppa.');--> statement-breakpoint
INSERT INTO riunione_attivita (riunione_id,testo,ordine,tipo,titolo,durata_min,come,esce) VALUES (3,'Rischi, rapporto 1:7 e Piano B per situazione.',4,'odg','Rischi, rapporto 1:7 e Piano B',20,'Si parte dai tre rischi portati da casa dal Capo Corso educativo e si descrivono in «Il corso»: sicurezza e benessere, ognuno con un referente.
Si controlla il rapporto 1:7.
Per ogni situazione (pioggia e le altre) si scrive l''azione che si fa.
Si verifica che l''imprevisto scelto all''apertura sia coperto.','Piano B e rischi scritti, con un referente.');--> statement-breakpoint
INSERT INTO riunione_attivita (riunione_id,testo,ordine,tipo,titolo,durata_min,come,esce) VALUES (3,'Solo ciò che ha tempi lunghi: spazi, sede, permessi, noleggi.',5,'odg','Materiali e logistica',20,'Si parte dall''elenco dei materiali scritto a casa dal Maestro e dalle quantità portate dal Capo Corso tecnico.
In riunione si guarda solo ciò che ha tempi lunghi: spazi, sede, permessi, noleggi. Il resto si completa a casa.
Si spunta «Lo portano i ragazzi da casa» per quello che portano loro.
Le richieste logistiche si scrivono per il Responsabile di Contesto, che le gira ai Responsabili AT e da lì agli altri settori.','Materiali in prima stesura e richieste logistiche scritte.');--> statement-breakpoint
INSERT INTO riunione_attivita (riunione_id,testo,ordine,tipo,titolo,durata_min,come,esce) VALUES (3,'Rielaborazione finale e scheda attività per il Reparto.',6,'odg','Rielaborazione e scheda attività',10,'La rielaborazione dura 30–45 minuti e parlano i ragazzi: l''adulto ascolta e tiene il tempo.
Si scrive solo come si apre e quali domande si fanno.
La scheda attività per il Reparto si completa a casa.','Come si apre la rielaborazione e quali domande si fanno.');--> statement-breakpoint
INSERT INTO riunione_attivita (riunione_id,testo,ordine,tipo,titolo,durata_min,come,esce) VALUES (3,'L''abstract consegnato e la Scheda di Corso non si contraddicono.',7,'odg','Abstract e scheda: coerenti?',10,'Una persona che non ha scritto il corso rilegge l''abstract accanto alla scheda.
Si segnano refusi, frasi poco chiare e legami che non reggono.
Se c''è una differenza si decide quale versione vale e si avvisa il Responsabile di Contesto.','Le differenze segnalate.');--> statement-breakpoint
INSERT INTO riunione_attivita (riunione_id,testo,ordine,tipo,titolo,durata_min,come,esce) VALUES (3,'Ognuno chiede agli altri una cosa concreta per i prossimi trenta giorni.',8,'chiusura','Di cosa ho bisogno',10,'A turno, una richiesta concreta per i prossimi trenta giorni.
Il Maestro la scrive con il nome di chi risponde.','Richieste con un nome accanto.');--> statement-breakpoint
INSERT INTO riunione_attivita (riunione_id,testo,ordine,tipo,titolo,durata_min,come,esce) VALUES (4,'Ognuno dice cosa è cambiato nel corso da gennaio e cosa ha imparato sul gruppo.',1,'apertura','Cosa è cambiato',10,'A turno: cosa è cambiato nel corso da gennaio.
Poi cosa si è imparato sul gruppo.','Il quadro condiviso di dove siamo.');--> statement-breakpoint
INSERT INTO riunione_attivita (riunione_id,testo,ordine,tipo,titolo,durata_min,come,esce) VALUES (4,'Si leggono le correzioni arrivate entro il 7 marzo e si decide per ognuna.',2,'odg','Le correzioni dei Responsabili di Contesto',20,'Il Maestro condivide le correzioni ricevute.
Per ognuna: una modifica decisa o il motivo per non farla.
Ogni decisione ha un nome e una data.','L''elenco delle correzioni, ognuna con decisione, nome e data.');--> statement-breakpoint
INSERT INTO riunione_attivita (riunione_id,testo,ordine,tipo,titolo,durata_min,come,esce) VALUES (4,'Una persona che non ha scritto la scheda conduce la giornata a mente, usando solo la scheda.',3,'odg','Lettura a freddo',15,'Una persona esterna al corso ha letto a casa tutta la scheda e porta cinque punti in cui non capisce o manca un pezzo.
Si guardano uno per volta.
Chi ascolta segna dove la scheda non basta.','I punti in cui la scheda non basta.');--> statement-breakpoint
INSERT INTO riunione_attivita (riunione_id,testo,ordine,tipo,titolo,durata_min,come,esce) VALUES (4,'Chi ha letto la scheda senza averla scritta la restituisce al gruppo con fatto, effetto, richiesta. Ognuno dà una correzione e ne riceve una.',4,'intermedia','Correzione fraterna',10,'Chi ha letto restituisce al gruppo: il fatto, l''effetto, la richiesta.
Ognuno dà una correzione a un''altra persona e ne riceve una.','Una correzione a testa, con un gesto concreto.');--> statement-breakpoint
INSERT INTO riunione_attivita (riunione_id,testo,ordine,tipo,titolo,durata_min,come,esce) VALUES (4,'La checklist dei requisiti compilata voce per voce, con i materiali definitivi.',5,'odg','Checklist e materiali definitivi',15,'Ogni Capo Corso ha compilato da solo la checklist dei sei requisiti: si confrontano, voce per voce.
Si controllano i materiali: quantità per istanza e per giorno, link e costo di un pezzo; quelli portati da casa senza costo.
Si guarda il totale nel budget.','Checklist compilata e materiali definitivi.');--> statement-breakpoint
INSERT INTO riunione_attivita (riunione_id,testo,ordine,tipo,titolo,durata_min,come,esce) VALUES (4,'Il piano della prova: cosa si prova, su chi, cosa si misura.',6,'odg','La prova alle OdP',25,'Si sceglie la parte del corso da provare: un momento intero o un pezzo.
Si decide su chi: i Capi Corso e i Capi Reparto presenti alle OdP.
Si decide cosa si misura: tempi, materiali, chiarezza, rischi.
Si scrive in mezza pagina.','Il piano della prova, scritto.');--> statement-breakpoint
INSERT INTO riunione_attivita (riunione_id,testo,ordine,tipo,titolo,durata_min,come,esce) VALUES (4,'Ogni buco ha un responsabile e una data prima del 21 marzo.',7,'odg','I buchi rimasti',15,'Si elencano i buchi.
Per ognuno un nome e una data entro il 21 marzo.
Se un buco riguarda la logistica, si avvisa subito il Responsabile di Contesto.','L''elenco dei buchi con nome e data.');--> statement-breakpoint
INSERT INTO riunione_attivita (riunione_id,testo,ordine,tipo,titolo,durata_min,come,esce) VALUES (4,'Ognuno dice una cosa imparata in questi mesi che userà nel suo Gruppo o nel suo lavoro, e come arriva alle OdP.',8,'chiusura','Cosa porto a casa',10,'A turno, una cosa imparata in questi mesi che userà nel suo Gruppo o nel suo lavoro.
Poi come arriva alle OdP.','Un attrezzo a testa.');--> statement-breakpoint
INSERT INTO riunione_attivita (riunione_id,testo,ordine,tipo,titolo,durata_min,come,esce) VALUES (5,'Ognuno dice una cosa che alle OdP lo ha sorpreso.',1,'apertura','Com''è andata',10,'A turno, una cosa che alle OdP ha sorpreso.
Si ascolta, senza commentare.','Il tono di partenza.');--> statement-breakpoint
INSERT INTO riunione_attivita (riunione_id,testo,ordine,tipo,titolo,durata_min,come,esce) VALUES (5,'Si legge l''esito della prova alle OdP, punto per punto.',2,'odg','Cosa ha retto, cosa no',40,'Il Maestro legge l''esito della prova, punto per punto.
Per ogni problema: una modifica decisa o il motivo per non farla.
Ogni modifica ha un nome e si scrive nella scheda.','L''esito della prova, con le modifiche decise.');--> statement-breakpoint
INSERT INTO riunione_attivita (riunione_id,testo,ordine,tipo,titolo,durata_min,come,esce) VALUES (5,'Cosa cambia in quantità e luoghi dopo le OdP.',3,'odg','Materiali e logistica',20,'Si riguarda la lista dei materiali: cosa cambia in quantità e luoghi.
Si scrivono le richieste aggiornate per il Responsabile di Contesto, che le gira ai Responsabili AT.
Si controlla che il costo resti nel budget.','Materiali e richieste logistiche aggiornati.');--> statement-breakpoint
INSERT INTO riunione_attivita (riunione_id,testo,ordine,tipo,titolo,durata_min,come,esce) VALUES (5,'Una persona che non ha scritto la scheda la legge e dice dove si inceppa.',4,'intermedia','Rilettura finale a freddo',10,'Una persona che non ha scritto la scheda la legge, ora aggiornata.
Dice dove si inceppa.
Si corregge subito quello che si può.','Gli ultimi punti da sistemare.');--> statement-breakpoint
INSERT INTO riunione_attivita (riunione_id,testo,ordine,tipo,titolo,durata_min,come,esce) VALUES (5,'Chi è entrato come Capo Corso dopo il 31 marzo: cosa gli passiamo e come recupera la prova.',5,'odg','Chi arriva dopo',15,'Si guarda in I Capi Corso chi è entrato dopo il 31 marzo.
Si decide chi gli passa la scheda e le modifiche decise dopo le OdP.
Si concorda come recupera la prova.','Un piano per ogni nuovo Capo Corso.');--> statement-breakpoint
INSERT INTO riunione_attivita (riunione_id,testo,ordine,tipo,titolo,durata_min,come,esce) VALUES (5,'Gli ultimi buchi, con un responsabile e una data prima del 30 aprile.',6,'odg','I buchi rimasti',15,'Si elencano gli ultimi buchi.
Per ognuno un nome e una data entro il 30 aprile.
Dopo il 30 aprile il corso non si tocca: cambiano solo le emergenze, e le decidono i Responsabili AT.','Nessuna voce aperta, o i buchi dichiarati.');--> statement-breakpoint
INSERT INTO riunione_attivita (riunione_id,testo,ordine,tipo,titolo,durata_min,come,esce) VALUES (5,'Ognuno dice una cosa che lascerebbe com''è e una che rifarebbe.',7,'chiusura','Cosa lascio com''è, cosa rifarei',10,'A turno: una cosa che lascerebbe com''è e una che rifarebbe.
Il Maestro le raccoglie come appunti per il campo.','Gli appunti per il campo.');--> statement-breakpoint
UPDATE documenti SET md='## Chi partecipa e quanto dura

Partecipano il Maestro, che conduce, e i Capi Corso già individuati. Se non sono ancora tutti individuati la riunione si fa lo stesso: la pagina [I Capi Corso](#/capi) mostra quanti posti restano scoperti.

Durata consigliata: 2 ore, cioè circa 90 minuti di lavoro più 30 di attività formative (apertura, attività intermedia, chiusura), che trovi sotto ogni riunione, con ordine, tempi e passi: la scaletta è un consiglio, non un obbligo. Cinque riunioni bastano per arrivare alla scheda completa del 21 marzo e al congelamento del 30 aprile, a una condizione: ognuna produce qualcosa che i Responsabili AT possono controllare. Le riunioni non hanno una data: le fissa il gruppo tra una consegna e l''altra, le scadenze sono nel [calendario](#/calendario). Non sono incontri di aggiornamento.

## Come si lavora: a casa si prepara, in riunione si decide

In due ore, in tre o quattro persone, online, non si arriva a un risultato partendo dal foglio bianco. Per questo ogni riunione ha un compito a casa prima e uno dopo, e il Maestro arriva con una proposta forte: una bozza che il gruppo corregge, non una pagina vuota da riempire insieme. Il materiale parte almeno 3 giorni prima. Chi non lo ha letto non blocca gli altri, ma il verbale lo dice.

Calendario, ordini del giorno e attività sono proposte di lavoro: come impostare in modo proficuo lo staff e il lavoro di squadra lo decidete voi. Restano reali le scadenze delle consegne e i sei requisiti non negoziabili.

**Cosa puoi chiedere, a chi e come.** Una richiesta per volta, con il tempo che costa e la data entro cui serve. Esempio: «Ti chiedo 20 minuti: leggi l''abstract e rispondimi in tre righe, con cosa hai capito, cosa non hai capito, cosa cambieresti. Mi serve entro giovedì.»

- **Ai Capi Corso:** una lettura, un commento scritto, la bozza di un pezzo del corso.
- **Ai Responsabili di Contesto:** un parere su un dubbio, un nome per una lettura a freddo, i contatti dei possibili Capi Corso. Si telefona o si scrive in [Le domande](#/domande): rispondono, e dopo 5 giorni di silenzio la domanda sale ai Responsabili AT. Non aspettare la riunione per chiedere.
- **Ai Responsabili AT:** le decisioni che non spettano al gruppo: un ruolo che non si riesce ad assegnare, un requisito dubbio, una richiesta logistica (questa passa dal Responsabile di Contesto).
- **A un altro Maestro:** una lettura a freddo in cambio di un''altra. È il modo più rapido per trovare le frasi che capisci solo tu.
- **A una persona esterna al corso:** un Capo Reparto della tua sezione, o un tredicenne che non conosce la tecnica. Non serve che conosca il progetto: legge e dice cosa ha capito.

## Per condurre bene la riunione

- Manda il materiale e l''ordine del giorno almeno 3 giorni prima.
- Ogni decisione ha un nome e una data.
- Chiudi leggendo ad alta voce le decisioni e le domande aperte.
- Se un disaccordo dura più di dieci minuti, va in [Le domande](#/domande), per i Responsabili AT.

## Servire per imparare

Questo percorso non è solo lavoro da consegnare: per te è un''occasione formativa. Ogni riunione ti lascia un attrezzo che puoi riusare nel tuo Gruppo, nel tuo lavoro, in famiglia. Servire gli adulti non significa fare il segretario: significa imparare a condurre un gruppo di adulti, che è più difficile che condurre ragazzi. Servo e imparo.

### La postura: seguire, accompagnare, curare, riprendere

Gli adulti con cui lavorerai, Capi Corso e Capi Reparto, vanno trattati come vorresti essere trattato tu. È la postura che ti chiediamo fino alle OdP (Occasioni di Primavera) e oltre.

- **Seguire.** Sapere a che punto è ciascuno, senza aspettare che si faccia vivo. Un messaggio personale tra una riunione e l''altra costa due minuti e risparmia due settimane di ritardo.
- **Accompagnare.** Non fare al posto loro. Chiedere «cosa ti serve?» prima di dire «fai così». Indicare la strada, non portarli in braccio.
- **Curare.** Il grazie è specifico: dire cosa ha fatto la persona e che effetto ha avuto sul corso. Ricordare quello che ha detto la volta prima. Un adulto che si sente visto, torna.
- **Riprendere.** Quando qualcosa non va, lo si dice, presto e in privato, con la correzione fraterna. Il silenzio non è gentilezza: è un debito che si paga a luglio.

### La correzione fraterna, in cinque passi

In privato e presto, entro pochi giorni, mai davanti al gruppo.

1. Parti dal fatto, non dalla persona: «la tabella non è stata aggiornata», non «sei inaffidabile».
2. Di'' l''effetto che ha avuto: sul gruppo, sul corso, su di te.
3. Chiedi la sua lettura e ascolta davvero, prima di proporre la soluzione.
4. Concorda un gesto concreto e una data.
5. Alla scadenza richiama la persona su quel punto, anche solo per dirle che ha funzionato.

Vale in tutte le direzioni: ognuno nel gruppo può usarla anche con il Maestro. Il patto iniziale lo dice in modo esplicito.

## Appunti dalle Riunioni

Dopo ogni riunione, tre righe solo per te, che non mandi a nessuno: cosa ho provato, cosa ho imparato, cosa rifarei diversamente. A fine percorso sono la tua cassetta degli attrezzi. Se ti va, portale alle OdP: sono il modo più rapido per far crescere gli altri Maestri.

## Arrivare alle OdP

Alle OdP incontrerai di persona i Capi Corso e i Capi Reparto. Ci arrivi già abituato a seguirli, accompagnarli, curarli e, quando serve, riprenderli. Non si improvvisa in due giorni.

## Dopo le OdP

La quinta riunione si fa dopo le OdP (Occasioni di Primavera), entro il 30 aprile: serve ad affinare la scheda sull''esito della prova e a mettere in squadra chi arriva come Capo Corso dopo il 31 marzo, che recupera la prova.' WHERE slug='guida-riunioni';
