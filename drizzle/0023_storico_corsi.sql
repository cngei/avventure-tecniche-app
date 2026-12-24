-- Ogni testo cambiato e ogni voce eliminata di un corso restano qui, così si possono rimettere a posto.
CREATE TABLE storico_corsi (
	id bigserial PRIMARY KEY,
	corso text NOT NULL,
	tabella text NOT NULL,
	riga text NOT NULL,
	eliminata boolean NOT NULL,
	dati jsonb NOT NULL,
	autore text,
	quando timestamp with time zone DEFAULT clock_timestamp() NOT NULL
);
--> statement-breakpoint
CREATE INDEX storico_corsi_riga ON storico_corsi (corso, tabella, riga, id);
--> statement-breakpoint
-- Se la tabella è bloccata da una manutenzione, chi salva aspetta un secondo e poi va avanti.
CREATE FUNCTION ricorda_corso() RETURNS trigger LANGUAGE plpgsql SET lock_timeout = '1s' AS $f$
DECLARE
	contorno text[] := ARRAY['pubblicata','aggiornato_il','aggiornata_il','aggiornato_da','aggiornata_da','versione','ordine','momento_id'];
	prima jsonb;
	dopo jsonb;
BEGIN
	-- Se qualcosa qui va storto, il salvataggio del Maestro deve riuscire lo stesso.
	BEGIN
		prima := to_jsonb(OLD);
		IF TG_OP = 'UPDATE' THEN
			dopo := to_jsonb(NEW);
			IF TG_TABLE_NAME = 'schede' THEN
				IF prima->'dati' = dopo->'dati' THEN RETURN NULL; END IF;
			ELSIF prima - contorno = dopo - contorno THEN
				RETURN NULL;
			END IF;
		END IF;
		INSERT INTO storico_corsi (corso, tabella, riga, eliminata, dati, autore)
		SELECT prima->>'corso', TG_TABLE_NAME,
			CASE WHEN TG_TABLE_NAME IN ('schede','corso_quadro') THEN prima->>'corso' ELSE prima->>'id' END,
			TG_OP = 'DELETE', prima - 'pubblicata', nullif(current_setting('app.utente', true), '')
		WHERE prima->>'corso' IS NOT NULL;
	EXCEPTION WHEN OTHERS THEN
		RAISE WARNING 'storico_corsi: %', SQLERRM;
	END;
	RETURN NULL;
END $f$;
--> statement-breakpoint
CREATE TRIGGER ricorda AFTER UPDATE OR DELETE ON schede FOR EACH ROW EXECUTE FUNCTION ricorda_corso();
--> statement-breakpoint
CREATE TRIGGER ricorda AFTER UPDATE OR DELETE ON corso_quadro FOR EACH ROW EXECUTE FUNCTION ricorda_corso();
--> statement-breakpoint
CREATE TRIGGER ricorda AFTER UPDATE OR DELETE ON momenti FOR EACH ROW EXECUTE FUNCTION ricorda_corso();
--> statement-breakpoint
CREATE TRIGGER ricorda AFTER UPDATE OR DELETE ON materiali FOR EACH ROW EXECUTE FUNCTION ricorda_corso();
--> statement-breakpoint
CREATE TRIGGER ricorda AFTER UPDATE OR DELETE ON capi_corso FOR EACH ROW EXECUTE FUNCTION ricorda_corso();
--> statement-breakpoint
UPDATE documenti SET md = replace(md, '**Il mio Responsabile non risponde.**', $q$**Ho cancellato qualcosa per sbaglio.** Succede, e si può rimediare. L'app conserva quello che c'era prima. Apri [Ho perso un testo](#/ritrova) e racconta che cosa manca e quando è successo, più o meno. I Responsabili di Area ricevono la richiesta e lo rimettono al suo posto. Non riscrivere tutto da capo.

**Il mio Responsabile non risponde.**$q$) WHERE slug = 'vademecum';
