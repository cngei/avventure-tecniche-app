CREATE TABLE "riunione_attivita" (
	"id" serial PRIMARY KEY NOT NULL,
	"riunione_id" integer NOT NULL,
	"testo" text NOT NULL,
	"ordine" integer DEFAULT 0 NOT NULL,
	"tipo" text,
	"titolo" text,
	"durata_min" integer,
	"come" text,
	"esce" text
);
--> statement-breakpoint
CREATE TABLE "budget_corso" (
	"corso" text PRIMARY KEY NOT NULL,
	"tetto" numeric,
	"per_ragazzo" numeric,
	"per_istanza" numeric,
	"incluso" text[] DEFAULT '{}' NOT NULL,
	"escluso" text[] DEFAULT '{}' NOT NULL,
	"classe" text
);
--> statement-breakpoint
CREATE TABLE "capi_corso" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"corso" text NOT NULL,
	"profilo" text,
	"nome" text,
	"contatto" text,
	"chi_contatta" text,
	"stato" text DEFAULT 'Da contattare' NOT NULL,
	"note" text,
	"aggiornato_il" timestamp with time zone DEFAULT now() NOT NULL,
	"sezione" text,
	"telefono" text,
	"email" text
);
--> statement-breakpoint
CREATE TABLE "consegne" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"corso" text NOT NULL,
	"tipo" text NOT NULL,
	"stato" text DEFAULT 'consegnata' NOT NULL,
	"giri" integer DEFAULT 1 NOT NULL,
	"consegnata_il" timestamp with time zone DEFAULT now() NOT NULL,
	"consegnata_da" uuid,
	"esito_il" timestamp with time zone,
	"esito_da" uuid,
	"nota" text
);
--> statement-breakpoint
CREATE TABLE "corsi" (
	"codice" text PRIMARY KEY NOT NULL,
	"ambito" text NOT NULL,
	"nome" text NOT NULL,
	"specialita" text[] DEFAULT '{}' NOT NULL,
	"ordine" integer NOT NULL,
	"istanze" integer DEFAULT 3 NOT NULL,
	"giorni" integer DEFAULT 6 NOT NULL,
	"ragazzi_per_istanza" numeric DEFAULT 35 NOT NULL,
	"pattuglie_per_istanza" numeric DEFAULT 5 NOT NULL,
	"istanze_base" integer,
	"jolly" boolean DEFAULT false NOT NULL,
	"adulti_per_istanza" integer,
	"cr_in_staff" boolean DEFAULT false NOT NULL,
	"capi_corso" integer,
	"posti_cr_turno" integer,
	"esterni_necessari" integer
);
--> statement-breakpoint
CREATE TABLE "documenti" (
	"slug" text PRIMARY KEY NOT NULL,
	"titolo" text NOT NULL,
	"categoria" text DEFAULT 'guida' NOT NULL,
	"ordine" integer DEFAULT 0 NOT NULL,
	"md" text DEFAULT '' NOT NULL,
	"aggiornato_il" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "domande" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"corso" text NOT NULL,
	"autore" uuid NOT NULL,
	"testo" text NOT NULL,
	"motivo" text,
	"entro" date,
	"stato" text DEFAULT 'aperta' NOT NULL,
	"risposta" text,
	"risposta_da" uuid,
	"creata_il" timestamp with time zone DEFAULT now() NOT NULL,
	"salita_il" timestamp with time zone,
	"risposta_il" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "email_ammesse" (
	"email" text PRIMARY KEY NOT NULL,
	"ruolo" text NOT NULL,
	"ambito" text,
	"corso" text,
	"nome" text
);
--> statement-breakpoint
CREATE TABLE "equipaggio_profilo" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"perche" text,
	"posso" text,
	"cerco" text,
	"foto_path" text,
	"aggiornato_il" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "mail_queue" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"recipient" uuid NOT NULL,
	"subject" text NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"next_attempt" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "materiali" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"momento_id" uuid,
	"corso" text NOT NULL,
	"nome" text DEFAULT '' NOT NULL,
	"quantita" numeric DEFAULT 1 NOT NULL,
	"base" text DEFAULT 'in_tutto' NOT NULL,
	"provenienza" text,
	"chi_procura" text,
	"riutilizzabile" boolean DEFAULT false NOT NULL,
	"monouso" boolean DEFAULT false NOT NULL,
	"di_recupero" boolean DEFAULT false NOT NULL,
	"pronto" boolean DEFAULT false NOT NULL,
	"nota" text,
	"link" text,
	"costo_unitario" numeric,
	"da_casa" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "milestones" (
	"id" serial PRIMARY KEY NOT NULL,
	"data" date NOT NULL,
	"titolo" text NOT NULL,
	"descrizione" text,
	"riunione_id" integer,
	"per_ambito" text,
	"data_fine" date,
	"tipo" text DEFAULT 'scadenza' NOT NULL,
	"confermata" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "momenti" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"corso" text NOT NULL,
	"ordine" integer DEFAULT 0 NOT NULL,
	"titolo" text DEFAULT 'Nuovo momento' NOT NULL,
	"durata_min" integer DEFAULT 60 NOT NULL,
	"ora_fissa" time,
	"colore" text,
	"tipo_momento" text,
	"affidato_a" text,
	"strumenti_metodo" text[] DEFAULT '{}' NOT NULL,
	"tipo_attivita" text,
	"cosa_si_fa" text,
	"scaletta" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"piano_b_situazioni" text[] DEFAULT '{}' NOT NULL,
	"piano_b_note" text,
	"piano_b_referente" text,
	"sicurezza_rischi" text,
	"sicurezza_referente" text,
	"benessere_note" text,
	"benessere_referente" text,
	"aggiornato_il" timestamp with time zone DEFAULT now() NOT NULL,
	"links" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"versione" integer DEFAULT 1 NOT NULL,
	"aggiornato_da" text
);
--> statement-breakpoint
CREATE TABLE "numeri_campo" (
	"chiave" text PRIMARY KEY NOT NULL,
	"gruppo" text NOT NULL,
	"etichetta" text NOT NULL,
	"valore" numeric,
	"nota" text,
	"aggiornato_il" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "profili" (
	"user_id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"issuer" text,
	"subject" text,
	"email" text,
	"nome" text,
	"cognome" text,
	"telefono" text,
	"sezione" text,
	"ruolo_richiesto" text,
	"ambito_richiesto" text,
	"corso_richiesto" text,
	"ruolo" text,
	"ambito" text,
	"corso" text,
	"approvato" boolean DEFAULT false NOT NULL,
	"creato_il" timestamp with time zone DEFAULT now() NOT NULL,
	"approvato_il" timestamp with time zone,
	"revocato" boolean DEFAULT false NOT NULL,
	CONSTRAINT "profili_issuer_subject_unique" UNIQUE("issuer","subject"),
	CONSTRAINT "identity_pair" CHECK ((issuer is null) = (subject is null)),
	CONSTRAINT "valid_role" CHECK (not approvato or (not revocato and ruolo is not null and (ruolo in ('admin','settore') or (ruolo='maestro' and corso is not null) or (ruolo='ambito' and ambito is not null))))
);
--> statement-breakpoint
CREATE TABLE "prove_po" (
	"specialita" text NOT NULL,
	"n" integer NOT NULL,
	"testo" text NOT NULL,
	CONSTRAINT "prove_po_specialita_n_pk" PRIMARY KEY("specialita","n")
);
--> statement-breakpoint
CREATE TABLE "corso_quadro" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"corso" text NOT NULL,
	"piano_b_situazioni" text[] DEFAULT '{}' NOT NULL,
	"piano_b_note" text,
	"piano_b_referente" text,
	"sicurezza_rischi" text,
	"sicurezza_referente" text,
	"benessere_note" text,
	"benessere_referente" text,
	"aggiornato_il" timestamp with time zone DEFAULT now() NOT NULL,
	"piano_b" jsonb DEFAULT '[]'::jsonb NOT NULL,
	CONSTRAINT "corso_quadro_corso_unique" UNIQUE("corso")
);
--> statement-breakpoint
CREATE TABLE "riunioni" (
	"id" serial PRIMARY KEY NOT NULL,
	"titolo" text NOT NULL,
	"data" date,
	"luogo" text,
	"note" text,
	"ordine" integer DEFAULT 0 NOT NULL,
	"obiettivo" text,
	"attesi" text,
	"se_non_succede" text,
	"entro" date,
	"durata_min" integer DEFAULT 120,
	"verso" text
);
--> statement-breakpoint
CREATE TABLE "schede" (
	"corso" text PRIMARY KEY NOT NULL,
	"dati" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"stato" text DEFAULT 'da_iniziare' NOT NULL,
	"aggiornata_il" timestamp with time zone DEFAULT now() NOT NULL,
	"aggiornata_da" text
);
--> statement-breakpoint
CREATE TABLE "sessions" (
	"hash" text PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"expires" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "specialita" (
	"nome" text PRIMARY KEY NOT NULL,
	"area" text NOT NULL,
	"tipo" text NOT NULL,
	"jolly" boolean DEFAULT false NOT NULL,
	"ordine" integer DEFAULT 0 NOT NULL,
	"obiettivo" text
);
--> statement-breakpoint
CREATE TABLE "spese" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"corso" text NOT NULL,
	"voce" text NOT NULL,
	"importo" numeric NOT NULL,
	"stato" text DEFAULT 'prevista' NOT NULL,
	"creato_da" uuid,
	"creato_il" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "schede_versioni" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"corso" text NOT NULL,
	"dati" jsonb NOT NULL,
	"creata_il" timestamp with time zone DEFAULT now() NOT NULL,
	"autore" text
);
--> statement-breakpoint
ALTER TABLE "riunione_attivita" ADD CONSTRAINT "riunione_attivita_riunione_id_riunioni_id_fk" FOREIGN KEY ("riunione_id") REFERENCES "public"."riunioni"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "budget_corso" ADD CONSTRAINT "budget_corso_corso_corsi_codice_fk" FOREIGN KEY ("corso") REFERENCES "public"."corsi"("codice") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "capi_corso" ADD CONSTRAINT "capi_corso_corso_corsi_codice_fk" FOREIGN KEY ("corso") REFERENCES "public"."corsi"("codice") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "consegne" ADD CONSTRAINT "consegne_corso_corsi_codice_fk" FOREIGN KEY ("corso") REFERENCES "public"."corsi"("codice") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "consegne" ADD CONSTRAINT "consegne_consegnata_da_profili_user_id_fk" FOREIGN KEY ("consegnata_da") REFERENCES "public"."profili"("user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "consegne" ADD CONSTRAINT "consegne_esito_da_profili_user_id_fk" FOREIGN KEY ("esito_da") REFERENCES "public"."profili"("user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "domande" ADD CONSTRAINT "domande_corso_corsi_codice_fk" FOREIGN KEY ("corso") REFERENCES "public"."corsi"("codice") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "domande" ADD CONSTRAINT "domande_autore_profili_user_id_fk" FOREIGN KEY ("autore") REFERENCES "public"."profili"("user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "domande" ADD CONSTRAINT "domande_risposta_da_profili_user_id_fk" FOREIGN KEY ("risposta_da") REFERENCES "public"."profili"("user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "equipaggio_profilo" ADD CONSTRAINT "equipaggio_profilo_user_id_profili_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profili"("user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mail_queue" ADD CONSTRAINT "mail_queue_recipient_profili_user_id_fk" FOREIGN KEY ("recipient") REFERENCES "public"."profili"("user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "materiali" ADD CONSTRAINT "materiali_momento_id_momenti_id_fk" FOREIGN KEY ("momento_id") REFERENCES "public"."momenti"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "materiali" ADD CONSTRAINT "materiali_corso_corsi_codice_fk" FOREIGN KEY ("corso") REFERENCES "public"."corsi"("codice") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "milestones" ADD CONSTRAINT "milestones_riunione_id_riunioni_id_fk" FOREIGN KEY ("riunione_id") REFERENCES "public"."riunioni"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "momenti" ADD CONSTRAINT "momenti_corso_corsi_codice_fk" FOREIGN KEY ("corso") REFERENCES "public"."corsi"("codice") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "profili" ADD CONSTRAINT "profili_corso_corsi_codice_fk" FOREIGN KEY ("corso") REFERENCES "public"."corsi"("codice") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "prove_po" ADD CONSTRAINT "prove_po_specialita_specialita_nome_fk" FOREIGN KEY ("specialita") REFERENCES "public"."specialita"("nome") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "corso_quadro" ADD CONSTRAINT "corso_quadro_corso_corsi_codice_fk" FOREIGN KEY ("corso") REFERENCES "public"."corsi"("codice") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "schede" ADD CONSTRAINT "schede_corso_corsi_codice_fk" FOREIGN KEY ("corso") REFERENCES "public"."corsi"("codice") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_profili_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profili"("user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "spese" ADD CONSTRAINT "spese_corso_corsi_codice_fk" FOREIGN KEY ("corso") REFERENCES "public"."corsi"("codice") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "spese" ADD CONSTRAINT "spese_creato_da_profili_user_id_fk" FOREIGN KEY ("creato_da") REFERENCES "public"."profili"("user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "schede_versioni" ADD CONSTRAINT "schede_versioni_corso_corsi_codice_fk" FOREIGN KEY ("corso") REFERENCES "public"."corsi"("codice") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "profile_email" ON "profili" USING btree (lower(trim("email")));--> statement-breakpoint
CREATE UNIQUE INDEX "one_maestro" ON "profili" USING btree ("corso") WHERE approvato and ruolo='maestro';