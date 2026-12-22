CREATE TABLE "versioni_moduli" (
	"corso" text NOT NULL,
	"modulo" text NOT NULL,
	"versione" text NOT NULL,
	CONSTRAINT "versioni_moduli_corso_modulo_pk" PRIMARY KEY("corso","modulo"),
	CONSTRAINT "versioni_moduli_corso_corsi_codice_fk" FOREIGN KEY ("corso") REFERENCES "corsi"("codice")
);
--> statement-breakpoint
CREATE TABLE "invii" (
	"user_id" uuid NOT NULL,
	"codice" uuid NOT NULL,
	"impronta" text NOT NULL,
	"quando" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "invii_user_id_codice_pk" PRIMARY KEY("user_id","codice")
);
