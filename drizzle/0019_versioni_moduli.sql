CREATE TABLE "versioni_moduli" (
	"corso" text NOT NULL,
	"modulo" text NOT NULL,
	"versione" text NOT NULL,
	CONSTRAINT "versioni_moduli_corso_modulo_pk" PRIMARY KEY("corso","modulo"),
	CONSTRAINT "versioni_moduli_corso_corsi_codice_fk" FOREIGN KEY ("corso") REFERENCES "corsi"("codice")
);
