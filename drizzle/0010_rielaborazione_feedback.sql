-- Rielaborazione (libera, almeno 15 minuti) e raccolta feedback (5 minuti fissi, non negoziabile) nei testi dell'app.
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
    ($q$Cosa vuol dire «guidato dai ragazzi».** Gli adulti riservano il tempo prima (da 30 a 45 minuti) e preparano lo spazio. A condurre sono i ragazzi: parlano loro, si fanno le domande tra loro, scelgono cosa raccontare. L'adulto ascolta, tiene il tempo e, al massimo, fa una domanda in più. Tre modi concreti:$q$, $q$Come si prepara.** Gli adulti riservano il tempo prima (almeno 15 minuti) e preparano lo spazio. Il maestro sceglie come svolgerla e lo scrive nel time table. Tre modi concreti:$q$),
    ($q$**Come si riconosce che non è guidato dai ragazzi:** parla l'adulto, c'è una morale finale,$q$, $q$**Come si riconosce che non funziona:** c'è una morale finale,$q$),
    ($q$la rielaborazione finale, i ruoli per annate, l'output concreto$q$, $q$la raccolta feedback, i ruoli per annate, l'output concreto$q$),
    ($q$Sono circa 5 minuti dentro i 30–45 già previsti.$q$, $q$Sono circa 5 minuti dentro la rielaborazione.$q$),
    ($q$**Rielaborazione:** 30–45 minuti a fine giornata, parlano i ragazzi; l'adulto ascolta e tiene il tempo.$q$, $q$**Rielaborazione e raccolta feedback:** almeno 15 minuti di rielaborazione a fine giornata, scelti dal maestro, più 5 minuti fissi di raccolta feedback.$q$),
    ($q$Non è modificabile da nessuno dei due: scelta reale, rielaborazione, ruoli per annate$q$, $q$Non è modificabile da nessuno dei due: scelta reale, raccolta feedback, ruoli per annate$q$),
    ($q$Parlano i ragazzi, l'adulto ascolta e tiene il tempo. Serve a loro per rielaborare quello che hanno vissuto e a noi per verificare il corso e aggiustarlo.$q$, $q$Il maestro sceglie come svolgerla e lo scrive nel time table. Serve ai ragazzi per rielaborare quello che hanno vissuto. Dopo c'è la raccolta feedback: 5 minuti fissi, su carta, per verificare il corso e aggiustarlo.$q$),
    ($q$**Rielaborazione** (30–45 minuti a fine giornata, parlano i ragazzi)$q$, $q$**Rielaborazione** (almeno 15 minuti a fine giornata, scelti dal maestro)$q$),
    ($q$| Rielaborazione finale | Un momento strutturato in cui parlano i ragazzi: cosa ho imparato, cosa porto via, cosa farei diversamente. Serve a loro per rielaborare l'esperienza e a noi per verificare il corso e aggiustarlo |$q$, $q$| Rielaborazione | Un momento strutturato, almeno 15 minuti, che il maestro sceglie come svolgere: cosa ho imparato, cosa so fare adesso, cosa farei diversamente. Serve ai ragazzi per rielaborare l'esperienza |$q$),
    ($q$| Rielaborazione | 1, guidata dai ragazzi, da 30 a 45 minuti a fine giornata |$q$, $q$| Rielaborazione | 1, a fine giornata, almeno 15 minuti: la durata e come la svolgi li scegli tu |$q$),
    ($q$momento di rielaborazione 30–45 min, quadrato di chiusura 10 min$q$, $q$rielaborazione (almeno 15 min), raccolta feedback 5 min, quadrato di chiusura 10 min$q$),
    ($q$Momento di scelta reale, rielaborazione finale, ruoli per annate$q$, $q$Momento di scelta reale, raccolta feedback (5 minuti fissi), ruoli per annate$q$),
    ($q$chiusura e rielaborazione 30–45 min$q$, $q$chiusura, rielaborazione e raccolta feedback (almeno 20 min)$q$),
    ($q$| Rielaborazione | Chiusura di fine giornata, da 30 a 45 minuti, in cui parlano i ragazzi. Serve a loro per rielaborare l'esperienza e a noi per verificare il corso |$q$, $q$| Rielaborazione e raccolta feedback | Chiusura di fine giornata: almeno 15 minuti di rielaborazione, scelta dal maestro, più 5 minuti fissi di raccolta feedback. Serve ai ragazzi per rielaborare l'esperienza e a noi per verificare il corso |$q$),
    ($q$La rielaborazione dura 30–45 minuti e parlano i ragazzi: l'adulto ascolta e tiene il tempo.$q$, $q$La rielaborazione dura almeno 15 minuti e la dinamica la sceglie il maestro, più 5 minuti fissi di raccolta feedback.$q$),
    ($q$Rielaborazione finale e scheda attività per il Reparto.$q$, $q$Rielaborazione, raccolta feedback e scheda attività per il Reparto.$q$)
    ) AS t(vecchio, nuovo)
    LOOP
      EXECUTE format('UPDATE %I SET %I = replace(%I, $1, $2) WHERE position($1 in %I) > 0',
        r.table_name, r.column_name, r.column_name, r.column_name) USING p.vecchio, p.nuovo;
    END LOOP;
  END LOOP;
END $$;
