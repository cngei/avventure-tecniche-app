-- Rielaborazione solo consigliata (cognitiva ed emotiva), raccolta feedback di 5 minuti con domande dei Responsabili di Settore.
UPDATE documenti SET md = regexp_replace(md, E'## Momento di rielaborazione\n.*?(?=\n## )', $q$## Rielaborazione (consigliata)
### Cosa intendiamo
A fine giornata, prima della raccolta feedback, è consigliato un momento in cui la pattuglia ripensa all'esperienza. Non è obbligatorio e non ha una durata fissa: lo progetta il Maestro insieme ai Capi Corso, che poi lo conducono con i ragazzi.
### Cognitiva ed emotiva
- **Cognitiva** (sapere e saper fare): cosa ho capito, cosa so fare adesso che prima non sapevo, cosa rifarei diversamente. Bastano 15 minuti.
- **Emotiva** (saper essere): come mi sono sentito, cosa è cambiato in me, cosa porto nel mio modo di stare in Reparto. Chiede più tempo, 30 minuti o più, e un clima di fiducia.

**Ti consigliamo caldamente quella emotiva** se il tuo corso è Benessere (ER6), Impatto ambientale (ER8), Sfide Globali (AV2), Giochi di Squadra (AV8) o Servizio (CR7). Negli altri corsi puoi sceglierla se te la senti. È un consiglio, non un obbligo.
### In pratica
- Riserva il tempo prima, non con gli avanzi.
- Chiudi con un gesto preciso che dica «è finita» (riprendi qualcosa del lancio: lo stesso oggetto, la stessa musica).
- Una parola a testa, o un oggetto da posare al centro.
- Ogni pattuglia indica un'occasione concreta in cui riproporre quello che ha imparato.
- Non serve che parlino tutti: cartelloni, voto con i piedi e post-it anonimi funzionano anche per chi parla poco.
### Come riconoscere quando non funziona
- Chiudi perché è finito il tempo o perché sono stanchi.
- La morale la fai tu.
- «Bravi tutti», e basta.
### Cosa fare invece
- Prima i punti di forza, poi cosa migliorare. Quando arrivano a «sarebbe stato meglio se…», hanno pensato davvero.
- Nomina un comportamento preciso: «Ho visto che avete aspettato chi era più lento».
- Che sia riuscito o no, fermati con loro: cosa ha funzionato? cosa rifareste?
### La raccolta feedback
Dopo la rielaborazione, se c'è, o comunque a fine giornata: 5 minuti fissi, su carta. Le domande sono elaborate dai Responsabili di Settore, che forniranno anche dinamiche e materiali utili alla raccolta.$q$) WHERE slug = 'spunti';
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
    ($q$6. **Momento di rielaborazione**: a fine giornata i ragazzi ripensano a quello che hanno vissuto e lo raccontano con parole loro. Gli adulti non fanno la morale e non danno voti. Serve a due cose: ai ragazzi, per la rielaborazione cognitiva dell'esperienza (capire cosa hanno fatto, cosa ha funzionato, cosa portano in Reparto); a noi, come verifica del corso e per aggiustarlo nelle istanze successive.$q$, $q$6. **Raccolta feedback**: 5 minuti a fine giornata. Le domande sono elaborate dai Responsabili di Settore, che forniranno dinamiche e materiali utili alla raccolta. Serve a noi come verifica del corso e per aggiustarlo nelle istanze successive. Una rielaborazione dell'esperienza, cognitiva o emotiva, è consigliata ma non obbligatoria.$q$),
    ($q$6. **Rielaborazione e raccolta feedback:** almeno 15 minuti di rielaborazione a fine giornata, progettati dal Maestro con i Capi Corso, più 5 minuti fissi di raccolta feedback.$q$, $q$6. **Raccolta feedback:** 5 minuti a fine giornata. Le domande sono elaborate dai Responsabili di Settore, che forniranno dinamiche e materiali utili alla raccolta.$q$),
    ($q$- **Rielaborazione** (almeno 15 minuti a fine giornata, progettati dal Maestro con i Capi Corso) e scheda attività per il Reparto.$q$, $q$- **Raccolta feedback** (5 minuti a fine giornata) e scheda attività per il Reparto.$q$),
    ($q$| Rielaborazione | Un momento strutturato, almeno 15 minuti, che il Maestro progetta con i Capi Corso, che lo conducono: cosa ho imparato, cosa so fare adesso, cosa farei diversamente. Serve ai ragazzi per rielaborare l'esperienza | Una rielaborazione condotta dagli adulti |$q$, $q$| Raccolta feedback | 5 minuti a fine giornata, su carta, con tre domande uguali per tutti. Le domande sono elaborate dai Responsabili di Settore, che forniranno dinamiche e materiali utili alla raccolta. Serve a noi per verificare il corso | Una raccolta in app o con strumenti digitali |$q$),
    ($q$| Rielaborazione | 1, a fine giornata, almeno 15 minuti: la durata e come si svolge li progetti tu nel time table, insieme ai Capi Corso che la conducono |$q$, $q$| Raccolta feedback | 1, a fine giornata, 5 minuti fissi: le domande sono elaborate dai Responsabili di Settore, che forniranno dinamiche e materiali utili alla raccolta |$q$),
    ($q$rielaborazione (almeno 15 min), raccolta feedback 5 min, quadrato di chiusura 10 min$q$, $q$raccolta feedback 5 min, quadrato di chiusura 10 min$q$),
    ($q$chiusura, rielaborazione e raccolta feedback (almeno 20 min)$q$, $q$chiusura e raccolta feedback (5 min fissi)$q$),
    ($q$- 15 min: rielaborazione e scheda attività per il Reparto$q$, $q$- 15 min: raccolta feedback e scheda attività per il Reparto$q$),
    ($q$| Rielaborazione e raccolta feedback | Chiusura di fine giornata: almeno 15 minuti di rielaborazione, progettata dal Maestro con i Capi Corso, più 5 minuti fissi di raccolta feedback. Serve ai ragazzi per rielaborare l'esperienza e a noi per verificare il corso |$q$, $q$| Raccolta feedback | Chiusura di fine giornata: 5 minuti fissi, su carta. Le domande sono elaborate dai Responsabili di Settore, che forniranno dinamiche e materiali utili alla raccolta. Serve a noi per verificare il corso |$q$),
    ($q$Rielaborazione, raccolta feedback e scheda attività per il Reparto.$q$, $q$Raccolta feedback e scheda attività per il Reparto.$q$),
    ($q$Rielaborazione e scheda attività$q$, $q$Raccolta feedback e scheda attività$q$),
    ($q$La rielaborazione dura almeno 15 minuti e la dinamica la progetta il Maestro con i Capi Corso, che la conducono, più 5 minuti fissi di raccolta feedback.
Si scrive solo come si apre e quali domande si fanno.
$q$, $q$I 5 minuti di raccolta feedback sono fissi: le domande sono elaborate dai Responsabili di Settore, che forniranno dinamiche e materiali utili alla raccolta.
$q$),
    ($q$Come si apre la rielaborazione e quali domande si fanno.$q$, $q$La scheda attività è avviata, da completare a casa.$q$),
    ($q$durante la rielaborazione che il corso ha già, scrivendo$q$, $q$a fine giornata, scrivendo$q$),
    ($q$Sono circa 5 minuti dentro la rielaborazione.$q$, $q$Sono circa 5 minuti a fine giornata.$q$),
    ($q$si raccontano nella rielaborazione.$q$, $q$si raccontano a fine giornata.$q$),
    ($q$Nella rielaborazione riserva 5 minuti$q$, $q$A fine giornata riserva 5 minuti$q$),
    ($q$Nella rielaborazione riservate 5 minuti$q$, $q$A fine giornata riservate 5 minuti$q$),
    ($q$Nella rielaborazione la pattuglia individua$q$, $q$A fine giornata la pattuglia individua$q$),
    ($q$5. **Rielaborazione:** ogni pattuglia racconta$q$, $q$5. **Chiusura:** ogni pattuglia racconta$q$),
    ($q$spazi; permessi; rielaborazione; scheda attività$q$, $q$spazi; permessi; scheda attività$q$),
    ($q$scelta reale con i suoi esiti; rielaborazione; ruoli$q$, $q$scelta reale con i suoi esiti; ruoli$q$),
    ($q$**Come si prepara.** Gli adulti riservano il tempo prima (almeno 15 minuti) e preparano lo spazio. Il Maestro la progetta insieme ai Capi Corso, che la conducono con i ragazzi, e la scrive nel time table. Tre modi concreti:$q$, $q$**Se scegli di proporre la rielaborazione.** È consigliata, non obbligatoria. Il Maestro la progetta insieme ai Capi Corso, che poi la conducono con i ragazzi: riservate il tempo prima e preparate lo spazio. Tre modi concreti:$q$),
    ($q$una prima idea di rielaborazione$q$, $q$una prima idea di come chiudere la giornata$q$),
    ($q$materiali con quantità definitive, rielaborazione e scheda attività per il Reparto$q$, $q$materiali con quantità definitive, scheda attività per il Reparto$q$),
    ($q$la progettazione dell'output e la conduzione della rielaborazione.$q$, $q$la progettazione dell'output e la conduzione del momento di chiusura.$q$)
    ) AS t(vecchio, nuovo)
    LOOP
      EXECUTE format('UPDATE %I SET %I = replace(%I, $1, $2) WHERE position($1 in %I) > 0',
        r.table_name, r.column_name, r.column_name, r.column_name) USING p.vecchio, p.nuovo;
    END LOOP;
  END LOOP;
END $$;
